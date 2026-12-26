import type { ScreenClipReference } from "../screenClipFiles";
import { decode as msgpackDecode, encode as msgpackEncode } from "@msgpack/msgpack";
import { Unzlib, zlibSync } from "fflate";
import type {
  CaptionTrack,
  RecordingAudioSource,
  RecordingCameraSource,
  RecordingClusterMeta,
  RecordingTrackMeta,
} from "../../core/src/types";
import type { Slide } from "../../core/src/slides";
import type { RecordingTrackName } from "../../core/src/machine/recordingAssembly";
import type { RuntimeRecordingSnapshot } from "../../core/src/runtime";
import {
  isWorkspaceAssetDescriptor,
  MAX_WORKSPACE_ASSET_BYTES,
  type WorkspaceRecordingAsset,
  type WorkspaceRecordingSnapshot,
} from "../../types/workspace";
import { recordPerformanceMetric, startPerformanceSpan } from "../../utils/performanceMetrics";
import type { MediaSpan } from "../../core/src/utils/mediaSpans";
import type { RecordingChapter } from "../../core/src/types";
import { RECORDING_SCHEMA_VERSION } from "../../core/src/utils/deltaTypes";
import { measureMsgpackDecodedCost, MSGPACK_MAX_DEPTH } from "./msgpackBounds";

// ============================================================================
// SCR3 — append-only, seekable, range-loadable recording stream container.
//
// This module is the single source of truth for the on-wire byte layout: every
// constant, struct size, flag, and field-level read/write helper lives here.
// `encode.ts` and `decode.ts` build the higher-level writer/reader on top of
// these primitives, so a change to the byte layout only needs to touch one file.
//
// A single recording serializes to one self-describing stream. The same byte
// layout is produced whether the stream is built live (segment-by-segment) or
// exported in one shot, so a still-recording prefix is replayable. A finalized
// file ends in a footer indexing every segment; readers use it to confirm the
// stream is complete, and nothing seeks with the index yet.
//
// Three independent "version" numbers exist; do not conflate them:
//   * the magic "SCR3"          — container family marker (STREAM_MAGIC_BYTES).
//   * STREAM_FORMAT_VERSION (5) — on-wire record capabilities. Version 3 added
//                                 exact Monaco content-edit deltas; version 4 added
//                                 raw workspace-asset segments; version 5 records
//                                 runtime terminal output as deltas between
//                                 checkpoints (runtimeTrack.ts), and seeds the
//                                 workspace dedup from the header snapshot and
//                                 splices changed files (workspaceEventDedup.ts).
//                                 Versions 2–4 remain readable for existing files.
//   * meta.version (4)          — the Recording *schema* version carried inside
//                                 the metadata (RECORDING_SCHEMA_VERSION),
//                                 unrelated to the byte layout.
//
// Layout:
//   Header:  "SCR3" | formatVersion u16 | flags u16 | metaLen u32 | meta bytes
//            (meta bytes = deflate(msgpack(RecordingStreamMeta)))
//   Segment: kind u8 | byteLength u32 | startTimeMs u32 | endTimeMs u32 |
//            firstFrameIndex i32 | clusterIndex u32 | flags u8 | payload
//            (payload = deflate(msgpack(records[])); workspace assets are raw bytes;
//            flags bit 0 = contains a keyframe, bit 1 = the retired inline-media
//            init flag, never written now and ignored on read)
//   Footer:  segmentCount u32 | index[count] | footerLen u32 | "SCR3"
//            (index entry = kind u8 | byteOffset u32 | firstTs u32 | firstIdx i32)
//
// Every segment is self-delimiting (carries its own byteLength), so a reader can
// skip an unknown future segment kind instead of aborting, and a stateful reader
// (`createStreamingRecordingReader`) can decode only newly-arrived segments for
// O(n) progressive playback rather than re-decoding the whole prefix each tick.
// ============================================================================

const STREAM_MAGIC_BYTES = new Uint8Array([0x53, 0x43, 0x52, 0x33]);
export const STREAM_FORMAT_VERSION = 5;
/** First version whose workspace dedup is seeded from the header snapshot. */
export const SEEDED_WORKSPACE_DEDUP_FORMAT_VERSION = 5;
export const WORKSPACE_ASSET_FORMAT_VERSION = 4;
export const PREVIOUS_STREAM_FORMAT_VERSION = 3;
export const LEGACY_STREAM_FORMAT_VERSION = 2;

function isSupportedStreamFormatVersion(version: number): boolean {
  return (
    version === STREAM_FORMAT_VERSION ||
    version === WORKSPACE_ASSET_FORMAT_VERSION ||
    version === PREVIOUS_STREAM_FORMAT_VERSION ||
    version === LEGACY_STREAM_FORMAT_VERSION
  );
}

export const FLAG_HAS_AUDIO = 1 << 0;
export const FLAG_HAS_CAMERA = 1 << 1;
const SEGMENT_FLAG_CONTAINS_KEYFRAME = 1 << 0;

export const HEADER_PREFIX_SIZE = 12;
export const SEGMENT_HEADER_SIZE = 22;
const INDEX_ENTRY_SIZE = 13;
const FOOTER_TRAILER_SIZE = 8;
const U32_MAX = 0xffffffff;
export const MAX_STREAM_BYTES = 256 * 1024 * 1024;
export const MAX_COMPRESSED_META_BYTES = 4 * 1024 * 1024;
const MAX_INFLATED_META_BYTES = 8 * 1024 * 1024;
const MAX_COMPRESSED_SEGMENT_BYTES = 32 * 1024 * 1024;
const MAX_INFLATED_SEGMENT_BYTES = 64 * 1024 * 1024;
// fflate emits one output chunk per push, so slicing the input bounds the largest
// allocation made before a decoded-size limit is checked (~1000x a slice).
const BOUNDED_INFLATE_SLICE_BYTES = 4096;
// The asset bytes plus a fixed allowance for the payload header (lengths, id, MIME).
const MAX_WORKSPACE_ASSET_PAYLOAD_BYTES = MAX_WORKSPACE_ASSET_BYTES + 64 * 1024;
export const MAX_DECODED_RECORDS = 1_000_000;

export const SEGMENT_KIND = {
  frames: 0,
  slide: 1,
  preview: 2,
  previewDoc: 3,
  previewPatch: 4,
  workspace: 5,
  runtime: 6,
  cursor: 7,
  whiteboard: 8,
  chat: 9,
  // 10 is retired (RETIRED_SEGMENT_KIND): it named a final-metadata segment that only the
  // never-enabled live recording sink wrote, so no file carries one. Readers skip it; do
  // not reuse it. A kind added here needs a case in decode.ts's decodeSegment, which the
  // typecheck demands.
  /** Raw content-addressed workspace asset; project snapshots carry only its descriptor. */
  workspaceAsset: 11,
  pdf: 12,
  // Audio/camera are never inline — they remain sibling files. 13+ are free for future kinds.
} as const;

export type SegmentKind = (typeof SEGMENT_KIND)[keyof typeof SEGMENT_KIND];

/**
 * The segment kind of each event track. Frames are not an event track: the
 * exporter writes them per cluster.
 *
 * A `Record` keyed by the track union rather than a hand-kept array: a track
 * with no segment kind fails the typecheck. A hand-kept array with a track left
 * out still compiles, and the exporter then never writes that track. The key
 * order is the order the exporter writes the tracks in.
 */
const EVENT_TRACK_SEGMENT_KINDS: Record<Exclude<RecordingTrackName, "frames">, SegmentKind> = {
  slideEvents: SEGMENT_KIND.slide,
  pdfEvents: SEGMENT_KIND.pdf,
  previewEvents: SEGMENT_KIND.preview,
  previewInitialDocuments: SEGMENT_KIND.previewDoc,
  previewPatchBatches: SEGMENT_KIND.previewPatch,
  workspaceEvents: SEGMENT_KIND.workspace,
  runtimeEvents: SEGMENT_KIND.runtime,
  cursorEvents: SEGMENT_KIND.cursor,
  whiteboardEvents: SEGMENT_KIND.whiteboard,
  chatEvents: SEGMENT_KIND.chat,
};

/**
 * The table above as a list: the exporter writes one segment track per entry,
 * in this order.
 */
export const RECORDING_EVENT_SEGMENTS: ReadonlyArray<{
  kind: SegmentKind;
  key: keyof typeof EVENT_TRACK_SEGMENT_KINDS;
}> = (Object.keys(EVENT_TRACK_SEGMENT_KINDS) as (keyof typeof EVENT_TRACK_SEGMENT_KINDS)[]).map(
  (key) => ({ kind: EVENT_TRACK_SEGMENT_KINDS[key], key }),
);

export interface RecordingStreamMeta {
  version: typeof RECORDING_SCHEMA_VERSION;
  id: string;
  name: string;
  keyframeInterval: number;
  createdAt: number;
  duration: number;
  tracks?: RecordingTrackMeta[];
  clusters?: RecordingClusterMeta[];
  audioType?: string;
  audioSource?: RecordingAudioSource;
  audioStartOffsetMs?: number;
  /** Sibling audio filename when audio bytes live outside the stream (see {@link Recording.audioFile}). */
  audioFile?: string;
  /** Resolved/absolute URL for external audio, when known at encode time. */
  audioUrl?: string;
  screenClips?: ScreenClipReference[];
  cameraType?: string;
  cameraSource?: RecordingCameraSource;
  cameraStartOffsetMs?: number;
  /** Camera footage a retake discarded (see {@link Recording.cameraCuts}). */
  cameraCuts?: MediaSpan[];
  /** Sibling video filename when camera bytes live outside the stream (see {@link Recording.cameraFile}). */
  cameraFile?: string;
  /** Resolved/absolute URL for an external camera video, when known at encode time. */
  cameraUrl?: string;
  captions?: CaptionTrack[];
  captionFiles?: string[];
  chapters?: RecordingChapter[];
  slides?: Slide[];
  workspaceSnapshot?: WorkspaceRecordingSnapshot;
  runtimeSnapshot?: RuntimeRecordingSnapshot;
}

export interface SegmentIndexEntry {
  kind: number;
  byteOffset: number;
  firstTimestampMs: number;
  firstFrameIndex: number;
}

export interface SegmentHeaderFields {
  kind: number;
  byteLength: number;
  startTimeMs: number;
  endTimeMs: number;
  firstFrameIndex: number;
  clusterIndex: number;
  containsKeyframe: boolean;
}

// ----------------------------------------------------------------------------
// Generic byte / record helpers
// ----------------------------------------------------------------------------

export function clampU32(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value > U32_MAX ? U32_MAX : Math.floor(value);
}

export function concatChunks(parts: Uint8Array[], totalLength?: number): Uint8Array {
  const total = totalLength ?? parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/**
 * rrweb stores a page as nested `childNodes`, two MessagePack levels per DOM level, so
 * msgpack's default maxDepth of 100 rejected any preview more than ~45 elements deep and
 * the take could not be saved. Browsers' HTML parsers stop nesting at 512 levels; this
 * covers that plus the record wrapper, and stays well below the few thousand levels at
 * which the recursive encoder would exhaust the call stack. Readers refuse anything deeper
 * (msgpackBounds.ts), so the two share one limit.
 */
const MSGPACK_ENCODE_OPTIONS = { ignoreUndefined: true, maxDepth: MSGPACK_MAX_DEPTH } as const;

const UNREADABLE_RECORDING_ERROR = "UnreadableRecordingError";

/**
 * A writer's refusal to produce a file readers would reject. Deterministic: encoding the
 * same recording again fails the same way.
 */
export class UnreadableRecordingError extends Error {
  constructor(reason: string) {
    super(`Recording is too large to save: ${reason}`);
    this.name = UNREADABLE_RECORDING_ERROR;
  }
}

/**
 * Whether an error is a writer's refusal, including one rethrown across the codec
 * worker's boundary: comlink rethrows a plain Error that keeps the thrown one's `name`,
 * so `instanceof` fails there.
 */
export function isUnreadableRecordingError(error: unknown): boolean {
  return error instanceof Error && error.name === UNREADABLE_RECORDING_ERROR;
}

/**
 * The MAX_* limits in this file protect readers from hostile files, so a writer must never
 * cross one: the take would save without complaint and then never open again. Writers
 * refuse with this error instead, while the recording still exists in memory.
 */
export function refuseUnreadableRecording(reason: string): never {
  throw new UnreadableRecordingError(reason);
}

export function formatMiB(bytes: number): string {
  return `${bytes / (1024 * 1024)} MiB`;
}

interface EncodedRecords {
  /** deflate(msgpack(records)), the segment payload. */
  payload: Uint8Array;
  /** What decoding the payload costs a reader, which charges it to the stream's budget. */
  decodedCost: number;
}

export function encodeRecords(records: ReadonlyArray<unknown>): EncodedRecords {
  const endEncodeSpan = startPerformanceSpan("recording.segment_encode");
  try {
    const packed = msgpackEncode(records, MSGPACK_ENCODE_OPTIONS);
    if (packed.byteLength > MAX_INFLATED_SEGMENT_BYTES) {
      refuseUnreadableRecording(
        `one segment's records exceed ${formatMiB(MAX_INFLATED_SEGMENT_BYTES)}`,
      );
    }
    const payload = zlibSync(packed);
    if (payload.byteLength > MAX_COMPRESSED_SEGMENT_BYTES) {
      refuseUnreadableRecording(
        `one segment exceeds ${formatMiB(MAX_COMPRESSED_SEGMENT_BYTES)} compressed`,
      );
    }
    recordPerformanceMetric("recording.segment_compressed", payload.byteLength, "bytes");
    return { payload, decodedCost: measureMsgpackDecodedCost(packed) };
  } finally {
    endEncodeSpan();
  }
}

const WORKSPACE_ASSET_PAYLOAD_PREFIX_SIZE = 8;
const MAX_ASSET_ID_BYTES = 1_024;
const MAX_ASSET_MIME_BYTES = 4_096;
const textEncoder = new TextEncoder();
const fatalTextDecoder = new TextDecoder("utf-8", { fatal: true });

/** Encode one raw asset without base64 or deflate copies inside MessagePack. */
export function encodeWorkspaceAssetPayload(asset: WorkspaceRecordingAsset): Uint8Array {
  const { descriptor, bytes } = asset;
  if (
    !isWorkspaceAssetDescriptor(descriptor) ||
    !(bytes instanceof Uint8Array) ||
    bytes.byteLength !== descriptor.size
  ) {
    throw new Error("Cannot encode an invalid workspace asset payload");
  }

  const assetId = textEncoder.encode(descriptor.assetId);
  const mimeType = textEncoder.encode(descriptor.mimeType);
  if (assetId.byteLength > MAX_ASSET_ID_BYTES || mimeType.byteLength > MAX_ASSET_MIME_BYTES) {
    throw new Error("Cannot encode workspace asset metadata that exceeds the size limit");
  }

  const payloadLength =
    WORKSPACE_ASSET_PAYLOAD_PREFIX_SIZE +
    assetId.byteLength +
    mimeType.byteLength +
    bytes.byteLength;
  if (payloadLength > MAX_WORKSPACE_ASSET_PAYLOAD_BYTES) {
    throw new Error("Cannot encode a workspace asset that exceeds the size limit");
  }

  const payload = new Uint8Array(payloadLength);
  const view = new DataView(payload.buffer);
  view.setUint16(0, assetId.byteLength, true);
  view.setUint16(2, mimeType.byteLength, true);
  view.setUint32(4, bytes.byteLength, true);
  let offset = WORKSPACE_ASSET_PAYLOAD_PREFIX_SIZE;
  payload.set(assetId, offset);
  offset += assetId.byteLength;
  payload.set(mimeType, offset);
  offset += mimeType.byteLength;
  payload.set(bytes, offset);
  return payload;
}

/** Decode and copy one asset before the streaming reader reuses its input buffer. */
export function decodeWorkspaceAssetPayload(payload: Uint8Array): WorkspaceRecordingAsset {
  if (
    payload.byteLength < WORKSPACE_ASSET_PAYLOAD_PREFIX_SIZE ||
    payload.byteLength > MAX_WORKSPACE_ASSET_PAYLOAD_BYTES
  ) {
    throw new Error("Invalid SCR3 stream: workspace asset exceeds the size limit");
  }

  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  const assetIdLength = view.getUint16(0, true);
  const mimeTypeLength = view.getUint16(2, true);
  const assetSize = view.getUint32(4, true);
  if (
    assetIdLength === 0 ||
    assetIdLength > MAX_ASSET_ID_BYTES ||
    mimeTypeLength === 0 ||
    mimeTypeLength > MAX_ASSET_MIME_BYTES
  ) {
    throw new Error("Invalid SCR3 stream: malformed workspace asset metadata");
  }

  const assetIdStart = WORKSPACE_ASSET_PAYLOAD_PREFIX_SIZE;
  const mimeTypeStart = assetIdStart + assetIdLength;
  const bytesStart = mimeTypeStart + mimeTypeLength;
  if (bytesStart + assetSize !== payload.byteLength) {
    throw new Error("Invalid SCR3 stream: malformed workspace asset length");
  }

  let assetId: string;
  let mimeType: string;
  try {
    assetId = fatalTextDecoder.decode(payload.subarray(assetIdStart, mimeTypeStart));
    mimeType = fatalTextDecoder.decode(payload.subarray(mimeTypeStart, bytesStart));
  } catch {
    throw new Error("Invalid SCR3 stream: malformed workspace asset text");
  }

  const descriptor = { kind: "asset" as const, assetId, mimeType, size: assetSize };
  if (!isWorkspaceAssetDescriptor(descriptor)) {
    throw new Error("Invalid SCR3 stream: malformed workspace asset descriptor");
  }
  return { descriptor, bytes: payload.slice(bytesStart) };
}

/**
 * Running total of decoded bytes for ONE stream.
 *
 * MAX_INFLATED_SEGMENT_BYTES bounds a single segment, but nothing bounded the
 * sum: a stream may hold many segments, and the only stream-level limits are on
 * *compressed* bytes and on record count. DEFLATE reaches ~1000:1, so ~30
 * segments of ~65 KiB each — about 2 MB on the wire, far under MAX_STREAM_BYTES
 * — inflated to roughly 1.9 GB of retained records, and the record cap never
 * tripped because each segment held a single huge record. Decoding starts
 * automatically from a `?url=` link, so that was a tab kill with no interaction.
 *
 * Inflated bytes alone still let a small stream decode to a huge heap, because
 * what a record costs in memory is not what it costs on the wire. A one-byte
 * empty array or map decodes to a whole JavaScript object, and a dedup marker a
 * few bytes long is rebuilt into a full copy of earlier content. So the budget is
 * charged with decoded cost: the inflated bytes plus a fixed cost per decoded
 * value (msgpackBounds.ts), the header's metadata included, plus whatever the
 * dedup markers expand to (workspaceEventDedup.ts, previewPatchDedup.ts).
 *
 * The ceiling is deliberately far above any real recording (8× a single
 * segment's cap) so this only ever fires on a stream engineered to blow memory.
 */
export const MAX_INFLATED_STREAM_BYTES = 512 * 1024 * 1024;

export interface InflationBudget {
  remaining: number;
}

export function createInflationBudget(
  maxBytes: number = MAX_INFLATED_STREAM_BYTES,
): InflationBudget {
  return { remaining: maxBytes };
}

/** Debits `bytes` of decoded cost, refusing the stream that has none left to spend. */
export function chargeInflationBudget(budget: InflationBudget, bytes: number): void {
  if (bytes > budget.remaining) {
    throw new Error("Invalid SCR3 stream: stream exceeds the decoded size limit");
  }
  budget.remaining -= bytes;
}

function boundedUnzlib(payload: Uint8Array, maxBytes: number, label: string): Uint8Array {
  const chunks: Uint8Array[] = [];
  let total = 0;
  const inflater = new Unzlib((chunk) => {
    total += chunk.byteLength;
    if (total > maxBytes) {
      throw new Error(`Invalid SCR3 stream: ${label} exceeds the decoded size limit`);
    }
    chunks.push(chunk);
  });
  if (payload.byteLength === 0) {
    inflater.push(payload, true);
  }
  for (let offset = 0; offset < payload.byteLength; offset += BOUNDED_INFLATE_SLICE_BYTES) {
    inflater.push(
      payload.subarray(offset, offset + BOUNDED_INFLATE_SLICE_BYTES),
      offset + BOUNDED_INFLATE_SLICE_BYTES >= payload.byteLength,
    );
  }
  return concatChunks(chunks, total);
}

export function decodeRecords<T>(payload: Uint8Array, budget?: InflationBudget): T[] {
  if (payload.byteLength > MAX_COMPRESSED_SEGMENT_BYTES) {
    throw new Error("Invalid SCR3 stream: segment exceeds the compressed size limit");
  }
  // Whichever is tighter: this segment's own cap, or what the stream has left.
  const limit = budget
    ? Math.min(MAX_INFLATED_SEGMENT_BYTES, budget.remaining)
    : MAX_INFLATED_SEGMENT_BYTES;
  const inflated = boundedUnzlib(payload, limit, budget ? "stream" : "segment");
  // Measured, and charged, before the decoder allocates anything for the records.
  const decodedCost = measureMsgpackDecodedCost(inflated);
  if (budget) {
    chargeInflationBudget(budget, decodedCost);
  }
  const decoded = msgpackDecode(inflated);
  if (!Array.isArray(decoded)) return [];
  if (decoded.length > MAX_DECODED_RECORDS) {
    throw new Error("Invalid SCR3 stream: segment contains too many records");
  }
  return decoded as T[];
}

export function readRecordTimestamp(record: unknown): number {
  if (record && typeof record === "object") {
    const value = record as { timestamp?: unknown; time?: unknown };
    if (typeof value.timestamp === "number") return value.timestamp;
    if (typeof value.time === "number") return value.time;
  }
  return 0;
}

export function readLastRecordTimestamp(records: ReadonlyArray<unknown>): number {
  return records.length > 0 ? readRecordTimestamp(records[records.length - 1]) : 0;
}

// ----------------------------------------------------------------------------
// Header / segment / footer primitives (the byte layout itself)
// ----------------------------------------------------------------------------

interface EncodedHeader {
  chunk: Uint8Array;
  /** What decoding the metadata costs a reader, which charges it to the stream's budget. */
  decodedCost: number;
}

export function buildHeaderChunk(meta: RecordingStreamMeta, flags: number): Uint8Array {
  return encodeHeader(meta, flags).chunk;
}

export function encodeHeader(meta: RecordingStreamMeta, flags: number): EncodedHeader {
  const packedMeta = msgpackEncode(meta, MSGPACK_ENCODE_OPTIONS);
  const metaBytes = zlibSync(packedMeta);
  if (
    packedMeta.byteLength > MAX_INFLATED_META_BYTES ||
    metaBytes.byteLength > MAX_COMPRESSED_META_BYTES
  ) {
    refuseUnreadableRecording(
      `its metadata (workspace snapshot, slides, captions) exceeds the ${formatMiB(MAX_INFLATED_META_BYTES)} (${formatMiB(MAX_COMPRESSED_META_BYTES)} compressed) a header may hold`,
    );
  }
  const chunk = new Uint8Array(HEADER_PREFIX_SIZE + metaBytes.length);
  const view = new DataView(chunk.buffer);
  chunk.set(STREAM_MAGIC_BYTES, 0);
  view.setUint16(4, STREAM_FORMAT_VERSION, true);
  view.setUint16(6, flags, true);
  view.setUint32(8, metaBytes.length, true);
  chunk.set(metaBytes, HEADER_PREFIX_SIZE);
  return { chunk, decodedCost: measureMsgpackDecodedCost(packedMeta) };
}

export function buildSegmentChunk(
  kind: number,
  payload: Uint8Array,
  startTimeMs: number,
  endTimeMs: number,
  firstFrameIndex: number,
  clusterIndex: number,
  containsKeyframe: boolean,
): Uint8Array {
  const chunk = new Uint8Array(SEGMENT_HEADER_SIZE + payload.length);
  const view = new DataView(chunk.buffer);
  view.setUint8(0, kind);
  view.setUint32(1, payload.length, true);
  view.setUint32(5, clampU32(startTimeMs), true);
  view.setUint32(9, clampU32(Math.max(startTimeMs, endTimeMs)), true);
  view.setInt32(13, firstFrameIndex, true);
  view.setUint32(17, clampU32(clusterIndex), true);
  view.setUint8(21, containsKeyframe ? SEGMENT_FLAG_CONTAINS_KEYFRAME : 0);
  chunk.set(payload, SEGMENT_HEADER_SIZE);
  return chunk;
}

export function buildFooterChunk(index: SegmentIndexEntry[]): Uint8Array {
  const footerBodySize = 4 + index.length * INDEX_ENTRY_SIZE;
  const chunk = new Uint8Array(footerBodySize + FOOTER_TRAILER_SIZE);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, index.length, true);
  let offset = 4;
  for (const entry of index) {
    // Byte offsets are stored as u32, so the footer index cannot address past 4 GiB.
    // Clamping would silently corrupt seeks, so fail loudly instead.
    if (entry.byteOffset > U32_MAX) {
      throw new Error(
        `SCR3 stream exceeds the 4 GiB addressable limit (segment offset ${entry.byteOffset})`,
      );
    }
    view.setUint8(offset, entry.kind);
    view.setUint32(offset + 1, entry.byteOffset, true);
    view.setUint32(offset + 5, clampU32(entry.firstTimestampMs), true);
    view.setInt32(offset + 9, entry.firstFrameIndex, true);
    offset += INDEX_ENTRY_SIZE;
  }
  view.setUint32(offset, footerBodySize, true);
  offset += 4;
  chunk.set(STREAM_MAGIC_BYTES, offset);
  return chunk;
}

export function hasMagicAt(bytes: Uint8Array, offset: number): boolean {
  return (
    bytes[offset] === STREAM_MAGIC_BYTES[0] &&
    bytes[offset + 1] === STREAM_MAGIC_BYTES[1] &&
    bytes[offset + 2] === STREAM_MAGIC_BYTES[2] &&
    bytes[offset + 3] === STREAM_MAGIC_BYTES[3]
  );
}

export function isStreamingRecording(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && hasMagicAt(bytes, 0);
}

/**
 * Accepts decoded header metadata only when it carries the fields every decoded recording
 * relies on. A hosted `.ne` is untrusted: unchecked, `{}` decoded to a recording with no
 * id and a NaN duration, and a non-array `clusters` or `tracks` crashed assembly with a
 * TypeError.
 */
function readRecordingStreamMeta(value: unknown, label: string): RecordingStreamMeta {
  const meta = value as Partial<Record<keyof RecordingStreamMeta, unknown>> | null;
  if (
    typeof meta !== "object" ||
    meta === null ||
    meta.version !== RECORDING_SCHEMA_VERSION ||
    typeof meta.id !== "string" ||
    typeof meta.name !== "string" ||
    typeof meta.createdAt !== "number" ||
    !Number.isFinite(meta.createdAt) ||
    typeof meta.duration !== "number" ||
    !Number.isFinite(meta.duration) ||
    meta.duration < 0 ||
    (meta.clusters != null && !Array.isArray(meta.clusters)) ||
    (meta.tracks != null && !Array.isArray(meta.tracks))
  ) {
    throw new Error(`Invalid SCR3 stream: malformed ${label}`);
  }
  return meta as RecordingStreamMeta;
}

export function parseHeader(bytes: Uint8Array): {
  meta: RecordingStreamMeta;
  headerEnd: number;
  formatVersion: number;
  /** What decoding the metadata cost; the stream's budget starts this much lower. */
  decodedCost: number;
} {
  if (!isStreamingRecording(bytes)) {
    throw new Error("Invalid SCR3 stream: bad magic number");
  }
  if (bytes.length < HEADER_PREFIX_SIZE) {
    throw new Error("Invalid SCR3 stream: truncated header");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const formatVersion = view.getUint16(4, true);
  if (!isSupportedStreamFormatVersion(formatVersion)) {
    throw new Error(`Unsupported SCR3 format version: ${formatVersion}`);
  }
  const metaLength = view.getUint32(8, true);
  const metaStart = HEADER_PREFIX_SIZE;
  const metaEnd = metaStart + metaLength;
  if (metaLength === 0 || metaLength > MAX_COMPRESSED_META_BYTES || metaEnd > bytes.length) {
    throw new Error("Invalid SCR3 stream: bad header length");
  }
  const inflated = boundedUnzlib(
    bytes.subarray(metaStart, metaEnd),
    MAX_INFLATED_META_BYTES,
    "header",
  );
  // Measured before the decoder allocates anything for the metadata.
  const decodedCost = measureMsgpackDecodedCost(inflated);
  const meta = readRecordingStreamMeta(msgpackDecode(inflated), "header metadata");
  return { meta, headerEnd: metaEnd, formatVersion, decodedCost };
}

export function findFooterStart(bytes: Uint8Array, headerEnd: number): number | null {
  if (bytes.length < FOOTER_TRAILER_SIZE || !hasMagicAt(bytes, bytes.length - 4)) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const footerLength = view.getUint32(bytes.length - FOOTER_TRAILER_SIZE, true);
  const footerStart = bytes.length - FOOTER_TRAILER_SIZE - footerLength;
  if (footerStart < headerEnd) {
    return null;
  }

  // A still-downloading prefix can coincidentally end in the magic bytes. Confirm the
  // candidate footer is internally consistent (the body is exactly the segment-count
  // word plus a whole number of index entries) before trusting it; otherwise treat the
  // bytes as ordinary stream content and keep waiting for the real footer.
  const segmentCount = view.getUint32(footerStart, true);
  if (4 + segmentCount * INDEX_ENTRY_SIZE !== footerLength) {
    return null;
  }

  return footerStart;
}

/** The absolute byte offset the footer at `footerStart` records for segment `index`, if any. */
export function readFooterSegmentOffset(
  bytes: Uint8Array,
  footerStart: number,
  index: number,
): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (index >= view.getUint32(footerStart, true)) return null;
  return view.getUint32(footerStart + 4 + index * INDEX_ENTRY_SIZE + 1, true);
}

export function readSegmentHeader(view: DataView, offset: number): SegmentHeaderFields {
  const kind = view.getUint8(offset);
  const byteLength = view.getUint32(offset + 1, true);
  const startTimeMs = view.getUint32(offset + 5, true);
  const endTimeMs = view.getUint32(offset + 9, true);
  const firstFrameIndex = view.getInt32(offset + 13, true);
  const clusterIndex = view.getUint32(offset + 17, true);
  const flags = view.getUint8(offset + 21);
  return {
    kind,
    byteLength,
    startTimeMs,
    endTimeMs,
    firstFrameIndex,
    clusterIndex,
    containsKeyframe: Boolean(flags & SEGMENT_FLAG_CONTAINS_KEYFRAME),
  };
}

/** The retired final-metadata segment kind (see {@link SEGMENT_KIND}). Never reuse it. */
export const RETIRED_SEGMENT_KIND = 10;

const SEGMENT_KINDS: ReadonlySet<number> = new Set(Object.values(SEGMENT_KIND));

/**
 * Whether `kind` is one this reader decodes: exactly the entries of {@link SEGMENT_KIND}.
 * Read from the table, not kept as a range, so a kind added there is decoded at once
 * instead of being stepped over as a newer writer's.
 */
export function isSegmentKind(kind: number): kind is SegmentKind {
  return SEGMENT_KINDS.has(kind);
}

/**
 * Whether a segment is taken into the stream (counted, its times and cluster read)
 * rather than stepped over as an unknown kind from a newer writer. The retired kind
 * is taken in as an empty segment, so a stream carrying one still reads on before its
 * footer arrives.
 */
export function isKnownSegmentKind(kind: number): boolean {
  return isSegmentKind(kind) || kind === RETIRED_SEGMENT_KIND;
}
