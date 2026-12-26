import type { PdfRecordingEvent } from "../../core/src/pdf";
import { readScreenClipReferences } from "../screenClipFiles";
import type { Recording, RecordingStreamDelta } from "../../core/src";
import type { CursorRecordingEvent, RecordingClusterMeta } from "../../core/src/types";
import type {
  PreviewDomPatchBatch,
  PreviewEvent,
  PreviewInitialDocument,
} from "../../core/src/preview";
import type { SlideEvent } from "../../core/src/slides";
import type { DeltaFrame } from "../../core/src/utils/deltaTypes";
import { markFramesNormalized, normalizeDeltaFrame } from "../../core/src/utils/editorState";
import type { RuntimeRecordingEvent } from "../../core/src/runtime";
import type { WorkspaceRecordingAsset, WorkspaceRecordingEvent } from "../../types/workspace";
import type { WhiteboardEvent } from "../../core/src/whiteboard";
import type { ChatRecordingEvent } from "../../core/src/chat";
import {
  createEmptyRecordingTracks,
  RECORDING_TRACK_NAMES,
  sortRecordingTracksByTime,
  type RecordingTrackName,
  type RecordingTracks,
} from "../../core/src/machine/recordingAssembly";
import {
  decodeRecords,
  chargeInflationBudget,
  createInflationBudget,
  type InflationBudget,
  decodeWorkspaceAssetPayload,
  findFooterStart,
  hasMagicAt,
  HEADER_PREFIX_SIZE,
  isKnownSegmentKind,
  isSegmentKind,
  parseHeader,
  readFooterSegmentOffset,
  readSegmentHeader,
  SEEDED_WORKSPACE_DEDUP_FORMAT_VERSION,
  SEGMENT_HEADER_SIZE,
  SEGMENT_KIND,
  WORKSPACE_ASSET_FORMAT_VERSION,
  MAX_COMPRESSED_META_BYTES,
  MAX_DECODED_RECORDS,
  MAX_STREAM_BYTES,
  type RecordingStreamMeta,
  type SegmentHeaderFields,
} from "./format";
import { deriveRecordingClusters, deriveRecordingTracks, mergeClusterSummary } from "./clusters";
import { hydrateFramePreviewContent } from "./framePreviewContentDedup";
import { createPreviewAddNodeHydrator } from "./previewPatchDedup";
import { createWorkspaceEventContentHydrator } from "./workspaceEventDedup";
import { recordPerformanceMetric, startPerformanceSpan } from "../../utils/performanceMetrics";
import { normalizeMediaSpans } from "../../core/src/utils/mediaSpans";
import { normalizeChapters } from "../../core/src/utils/chapters";

// ============================================================================
// Decoding: turn SCR3 bytes into a `Recording`.
//
// `decodeRecordingStream` decodes a whole buffer in one shot.
// `createStreamingRecordingReader` decodes incrementally as bytes arrive, decoding
// only newly-completed segments per push. Both walk their bytes with
// `ingestSegmentRegion` and build the result with `buildDecodedRecording`, so a
// progressively-decoded prefix and a one-shot decode of the same bytes match.
// ============================================================================

/**
 * A {@link Recording} as the codec hands it over, which may still carry the raw asset
 * segments decoded from SCR3. Storage moves them into asset storage and strips them
 * (recordingWorkspaceAssets.ts) before the recording reaches the machine, so core's
 * `Recording` does not declare them. The encoder takes the same shape and writes any
 * supplied assets as they are rather than reading them back from asset storage.
 */
export type DecodedRecording = Recording & {
  /** Raw asset segments decoded from SCR3, before they move into asset storage. */
  workspaceAssets?: WorkspaceRecordingAsset[];
};

function assertFrameFormatCompatibility(
  frames: ReadonlyArray<DeltaFrame>,
  formatVersion: number,
): void {
  if (formatVersion >= 3) return;
  if (frames.some((frame) => !frame.isKeyframe && frame.contentEditDelta !== undefined)) {
    throw new Error("Invalid SCR3 v2 stream: content edit deltas require format version 3");
  }
}

function assertWorkspaceAssetFormatCompatibility(formatVersion: number): void {
  if (formatVersion >= WORKSPACE_ASSET_FORMAT_VERSION) return;
  throw new Error("Invalid SCR3 stream: workspace assets require format version 4");
}

/** Fresh arrays holding the same record objects, so consumers keyed on reference see growth. */
function copyDecodedRecords(records: RecordingTracks): RecordingTracks {
  const copy = createEmptyRecordingTracks();
  const target: Record<RecordingTrackName, readonly unknown[]> = copy;
  for (const name of RECORDING_TRACK_NAMES) target[name] = records[name].slice();
  return copy;
}

/**
 * Everything decoded from one SCR3 stream so far. The one-shot decoder and the
 * streaming reader both advance it through {@link ingestSegment}, so a progressively
 * decoded prefix and a one-shot decode of the same bytes cannot drift apart.
 */
interface DecodedStream {
  /** The header's metadata. */
  readonly meta: RecordingStreamMeta;
  readonly formatVersion: number;
  /** MAX_INFLATED_SEGMENT_BYTES bounds each segment; this bounds what the stream decodes to. */
  readonly budget: InflationBudget;
  /** Decoded records per track, each in stream (timeline) order. */
  readonly records: RecordingTracks;
  /**
   * Raw assets not yet handed off. Their bytes are not part of the long-lived decoded
   * recording, so the streaming reader drains this queue on every `readDelta`.
   */
  readonly workspaceAssets: WorkspaceRecordingAsset[];
  /** Every asset id ever decoded, drained or not, so a repeated asset segment is caught. */
  readonly workspaceAssetIds: Set<string>;
  readonly clusterSummaries: Map<number, RecordingClusterMeta>;
  /**
   * Stream-order carries that mirror the writer's strippers: segments arrive in encode
   * order, so one carry per stream resolves every dedup marker (see
   * workspaceEventDedup.ts and previewPatchDedup.ts). Each call stages its result and
   * moves the carry only when the segment commits.
   */
  readonly hydrateWorkspaceEvents: ReturnType<typeof createWorkspaceEventContentHydrator>;
  readonly hydratePreviewPatchBatches: ReturnType<typeof createPreviewAddNodeHydrator>;
  /** Segments accepted so far, including skipped unknown kinds; the footer must agree. */
  segmentCount: number;
  recordCount: number;
  maxSegmentTimeMs: number;
}

function createDecodedStream(
  meta: RecordingStreamMeta,
  formatVersion: number,
  headerDecodedCost: number,
): DecodedStream {
  // The header's metadata is decoded like any segment's records, so it spends the same budget.
  const budget = createInflationBudget();
  chargeInflationBudget(budget, headerDecodedCost);
  return {
    meta,
    formatVersion,
    budget,
    records: createEmptyRecordingTracks(),
    workspaceAssets: [],
    workspaceAssetIds: new Set(),
    clusterSummaries: new Map(),
    hydrateWorkspaceEvents: createWorkspaceEventContentHydrator(
      formatVersion >= SEEDED_WORKSPACE_DEDUP_FORMAT_VERSION ? meta.workspaceSnapshot : undefined,
    ),
    hydratePreviewPatchBatches: createPreviewAddNodeHydrator(),
    segmentCount: 0,
    recordCount: 0,
    maxSegmentTimeMs: 0,
  };
}

/**
 * A decoded segment waiting to be applied: `commit` only appends and moves the dedup
 * carries on, so it cannot throw.
 */
interface PendingSegment {
  recordCount: number;
  commit(): void;
}

const EMPTY_SEGMENT: PendingSegment = { recordCount: 0, commit: () => {} };

/**
 * Whether a file's slide event is kept when it is read. `slide_interaction` events are
 * dropped: nothing reads the interaction they carry. Older lessons hold thousands of
 * them, the code preview's hovers, scrolls and mousemoves recorded a second time as
 * slide events, and on replay each one only re-rendered the slides store and lengthened
 * every seek's backward scan.
 */
export function isSlideEventKeptOnDecode(event: SlideEvent): boolean {
  return event.type !== "slide_interaction";
}

/**
 * Decodes one segment's payload without touching the stream. Every step that can
 * throw runs here, and what the segment decodes to (its records, and whatever its
 * dedup markers are rebuilt into) is charged to `budget`, a copy of the stream's, so
 * a throw (a partial footer misread as a segment, or genuine corruption) leaves the
 * records, the dedup carries, the counters and the stream's budget as they were.
 */
function decodeSegment(
  stream: DecodedStream,
  budget: InflationBudget,
  kind: number,
  payload: Uint8Array,
): PendingSegment {
  // The retired kind is the only other kind that reaches here (see isKnownSegmentKind): no
  // file carries one, so it decodes to nothing.
  if (!isSegmentKind(kind)) return EMPTY_SEGMENT;
  const { records } = stream;
  switch (kind) {
    case SEGMENT_KIND.frames: {
      // Resolve the segment's previewState-content markers (self-contained, no carry —
      // see framePreviewContentDedup.ts), then normalize each frame once, as it arrives,
      // so a growing stream never re-normalizes the frames it already holds.
      const frames = hydrateFramePreviewContent(decodeRecords<DeltaFrame>(payload, budget)).map(
        (frame) => normalizeDeltaFrame(ownFrameDeltaBytes(frame)),
      );
      assertFrameFormatCompatibility(frames, stream.formatVersion);
      return { recordCount: frames.length, commit: () => appendAll(records.frames, frames) };
    }
    case SEGMENT_KIND.pdf:
      return appendTo(records.pdfEvents, decodeRecords<PdfRecordingEvent>(payload, budget));
    case SEGMENT_KIND.slide: {
      const events = decodeRecords<SlideEvent>(payload, budget);
      const kept = events.filter(isSlideEventKeptOnDecode);
      return { recordCount: events.length, commit: () => appendAll(records.slideEvents, kept) };
    }
    case SEGMENT_KIND.preview:
      return appendTo(records.previewEvents, decodeRecords<PreviewEvent>(payload, budget));
    case SEGMENT_KIND.previewDoc:
      return appendTo(
        records.previewInitialDocuments,
        decodeRecords<PreviewInitialDocument>(payload, budget),
      );
    case SEGMENT_KIND.previewPatch: {
      const batches = decodeRecords<PreviewDomPatchBatch>(payload, budget);
      // A marker is rebuilt into a clone far larger than itself, so each is charged here.
      const hydrated = stream.hydratePreviewPatchBatches(batches, (bytes) =>
        chargeInflationBudget(budget, bytes),
      );
      return {
        recordCount: batches.length,
        commit: () => {
          hydrated.commit();
          appendAll(records.previewPatchBatches, hydrated.records);
        },
      };
    }
    case SEGMENT_KIND.workspace: {
      const events = decodeRecords<WorkspaceRecordingEvent>(payload, budget);
      // A splice is rebuilt into the whole file it edits, so each is charged here.
      const hydrated = stream.hydrateWorkspaceEvents(events, (bytes) =>
        chargeInflationBudget(budget, bytes),
      );
      return {
        recordCount: events.length,
        commit: () => {
          hydrated.commit();
          appendAll(records.workspaceEvents, hydrated.records);
        },
      };
    }
    case SEGMENT_KIND.workspaceAsset: {
      assertWorkspaceAssetFormatCompatibility(stream.formatVersion);
      const asset = decodeWorkspaceAssetPayload(payload);
      if (stream.workspaceAssetIds.has(asset.descriptor.assetId)) {
        throw new Error("Invalid SCR3 stream: duplicate workspace asset segment");
      }
      return {
        recordCount: 1,
        commit: () => {
          stream.workspaceAssetIds.add(asset.descriptor.assetId);
          stream.workspaceAssets.push(asset);
        },
      };
    }
    case SEGMENT_KIND.runtime:
      return appendTo(records.runtimeEvents, decodeRecords<RuntimeRecordingEvent>(payload, budget));
    case SEGMENT_KIND.cursor:
      return appendTo(records.cursorEvents, decodeRecords<CursorRecordingEvent>(payload, budget));
    case SEGMENT_KIND.whiteboard:
      return appendTo(records.whiteboardEvents, decodeRecords<WhiteboardEvent>(payload, budget));
    case SEGMENT_KIND.chat:
      return appendTo(
        records.chatEvents,
        decodeRecords<ChatRecordingEvent>(payload, budget).map(ownChatDeltaBytes),
      );
    default: {
      // A kind in SEGMENT_KIND without a case here fails this assignment, so a new
      // track cannot be dropped from every file without a word.
      const unhandled: never = kind;
      void unhandled;
      return EMPTY_SEGMENT;
    }
  }
}

/**
 * msgpack decodes a binary field as a view into the segment's inflated buffer, so a single
 * delta that survives keeps every byte of its segment alive for as long as the recording
 * is open, and a worker's structured clone ships all of them. The recorded binary fields
 * are the dmp deltas below; each gets a copy that owns only its own bytes. The records
 * were just decoded, so replacing the field in place touches nothing anyone else holds.
 */
function ownDeltaBytes(holder: unknown): void {
  if (typeof holder !== "object" || holder === null) return;
  const delta = holder as { delta?: unknown };
  if (delta.delta instanceof Uint8Array) delta.delta = delta.delta.slice();
}

function ownFrameDeltaBytes(frame: DeltaFrame): DeltaFrame {
  if (!frame.isKeyframe) {
    ownDeltaBytes(frame.contentDelta);
    ownDeltaBytes((frame.previewState as { contentDelta?: unknown } | undefined)?.contentDelta);
  }
  return frame;
}

function ownChatDeltaBytes(record: ChatRecordingEvent): ChatRecordingEvent {
  if (record.event?.k === "content") ownDeltaBytes(record.event.delta);
  return record;
}

function appendTo<T>(target: T[], decoded: T[]): PendingSegment {
  return { recordCount: decoded.length, commit: () => appendAll(target, decoded) };
}

/**
 * Appends item by item. `target.push(...items)` passes every record as a call
 * argument, and V8 overflows the stack somewhere past 125k of them, while one
 * segment may legitimately hold more: a long stretch without editor changes is a
 * single cluster, and its cursor samples all land in one segment.
 */
function appendAll<T>(target: T[], items: readonly T[]): void {
  for (const item of items) target.push(item);
}

/** Decodes one segment and, only if that succeeds, folds it into the stream. */
function ingestSegment(
  stream: DecodedStream,
  header: SegmentHeaderFields,
  payload: Uint8Array,
): void {
  const budget = { remaining: stream.budget.remaining };
  const segment = decodeSegment(stream, budget, header.kind, payload);
  if (stream.recordCount + segment.recordCount > MAX_DECODED_RECORDS) {
    throw new Error("Invalid SCR3 stream: recording contains too many records");
  }
  stream.budget.remaining = budget.remaining;
  stream.segmentCount += 1;
  stream.recordCount += segment.recordCount;
  stream.maxSegmentTimeMs = Math.max(stream.maxSegmentTimeMs, header.startTimeMs, header.endTimeMs);
  mergeClusterSummary(
    stream.clusterSummaries,
    header.clusterIndex,
    header.startTimeMs,
    header.endTimeMs,
    header.containsKeyframe,
  );
  segment.commit();
}

/** How far {@link ingestSegmentRegion} got. */
interface RegionProgress {
  /** Offset of the first byte not consumed. */
  consumed: number;
  /** The walk stopped at a complete segment that failed to decode (only without a footer). */
  stoppedAtUndecodable: boolean;
  /** The footer candidate held up, and every segment before it was ingested. */
  finalized: boolean;
}

/**
 * Ingests the segments in `bytes` from `start` and reports how far it got. `footerStart`
 * is where a footer candidate begins, or null while none has arrived, and `baseOffset` is
 * the absolute stream offset of `bytes[0]`; both decoders call this, so they draw the
 * same line between a prefix and a damaged file.
 *
 * With a footer the segment region is final: a segment of an unknown (future) kind is
 * skipped and counted, a segment that fails to decode is corruption and throws, and the
 * walk must end exactly at the footer, whose segment count must match. Without one, the
 * bytes after the last segment may be the start of the footer, whose segment count and
 * first index entry read as a segment header of a known kind, so the walk stops, without
 * throwing, at the first unknown kind or undecodable segment and waits for more bytes.
 */
function ingestSegmentRegion(
  stream: DecodedStream,
  bytes: Uint8Array,
  start: number,
  candidateFooterStart: number | null,
  baseOffset: number,
): RegionProgress {
  let footerStart = candidateFooterStart;
  let end = footerStart ?? bytes.length;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let cursor = start;

  while (cursor + SEGMENT_HEADER_SIZE <= end) {
    const header = readSegmentHeader(view, cursor);
    const payloadStart = cursor + SEGMENT_HEADER_SIZE;
    const payloadEnd = payloadStart + header.byteLength;
    if (payloadEnd > end) {
      // Asset segments carry raw file bytes, so a complete one holding a `.ne` file ends in
      // bytes that pass every footer check. This stream's own footer indexes the segment
      // at its absolute offset; a candidate inside the payload that does not is part of
      // it, so walk on as though no footer had arrived.
      if (
        footerStart !== null &&
        payloadEnd <= bytes.length &&
        readFooterSegmentOffset(bytes, footerStart, stream.segmentCount) !== baseOffset + cursor
      ) {
        footerStart = null;
        end = bytes.length;
        continue;
      }
      break; // a truncated tail, or a corrupt length that overruns the footer
    }

    if (!isKnownSegmentKind(header.kind)) {
      if (footerStart === null) break;
      stream.segmentCount += 1;
    } else {
      try {
        ingestSegment(stream, header, bytes.subarray(payloadStart, payloadEnd));
      } catch (error) {
        if (footerStart !== null) throw error;
        return { consumed: cursor, stoppedAtUndecodable: true, finalized: false };
      }
    }
    cursor = payloadEnd;
  }

  if (footerStart !== null) {
    if (cursor !== footerStart) {
      throw new Error("Invalid SCR3 stream: malformed segment tail before footer");
    }
    if (view.getUint32(footerStart, true) !== stream.segmentCount) {
      throw new Error("Invalid SCR3 stream: footer segment count does not match the stream");
    }
  }
  return { consumed: cursor, stoppedAtUndecodable: false, finalized: footerStart !== null };
}

/**
 * Header fields the recording takes from the header as it is built. Every header field
 * is optional, so one missing from that literal would still compile and be dropped from
 * every file read; naming them all here makes it a type error. Left out: the media types,
 * which only the header keeps (the track list carries each medium's type to playback),
 * and the track and cluster lists, which are resolved from the header afterwards.
 */
type HeaderFieldCopiedOnDecode = Exclude<
  keyof RecordingStreamMeta,
  "audioType" | "cameraType" | "tracks" | "clusters"
>;

/**
 * Builds a {@link DecodedRecording} from a decoded stream. `records` are passed separately
 * so the streaming reader can hand in a copy and keep its own arrays private.
 */
function buildDecodedRecording(
  stream: DecodedStream,
  records: RecordingTracks,
  streamFinalized: boolean,
): DecodedRecording {
  const { meta } = stream;
  // decodeSegment normalized every frame as it arrived, so loading these needs no second pass.
  markFramesNormalized(records.frames);

  const provisionalRecording: DecodedRecording = {
    version: meta.version,
    id: meta.id,
    name: meta.name,
    keyframeInterval: meta.keyframeInterval,
    createdAt: meta.createdAt,
    duration: Math.max(meta.duration, stream.maxSegmentTimeMs),
    frames: records.frames,
    pdfEvents: nonEmpty(records.pdfEvents),
    slideEvents: nonEmpty(records.slideEvents),
    previewEvents: nonEmpty(records.previewEvents),
    previewInitialDocuments: nonEmpty(records.previewInitialDocuments),
    previewPatchBatches: nonEmpty(records.previewPatchBatches),
    workspaceEvents: nonEmpty(records.workspaceEvents),
    workspaceAssets: nonEmpty(stream.workspaceAssets.slice()),
    runtimeEvents: nonEmpty(records.runtimeEvents),
    cursorEvents: nonEmpty(records.cursorEvents),
    whiteboardEvents: nonEmpty(records.whiteboardEvents),
    chatEvents: nonEmpty(records.chatEvents),
    captions: meta.captions,
    captionFiles: meta.captionFiles,
    chapters: Array.isArray(meta.chapters) ? normalizeChapters(meta.chapters) : undefined,
    slides: meta.slides,
    // Media bytes never live in the stream: audio and camera are sibling files, so the
    // header carries only their references and timeline offsets.
    audioSource: meta.audioSource,
    audioStartOffsetMs: meta.audioStartOffsetMs,
    audioFile: meta.audioFile,
    audioUrl: meta.audioUrl,
    cameraSource: meta.cameraSource,
    cameraStartOffsetMs: meta.cameraStartOffsetMs,
    // Header fields are the file's word, so the spans are checked before playback maps by them.
    cameraCuts: Array.isArray(meta.cameraCuts) ? normalizeMediaSpans(meta.cameraCuts) : undefined,
    screenClips: readScreenClipReferences(meta.screenClips),
    cameraFile: meta.cameraFile,
    cameraUrl: meta.cameraUrl,
    streamFinalized,
    workspaceSnapshot: meta.workspaceSnapshot,
    runtimeSnapshot: meta.runtimeSnapshot,
  } satisfies DecodedRecording & Record<HeaderFieldCopiedOnDecode, unknown>;

  // Copies, never the summaries themselves: later segments keep widening those in
  // place, and a recording already handed out must not change underneath its owner.
  const clusters =
    meta.clusters && meta.clusters.length > 0
      ? sortClusters(meta.clusters.map((cluster) => ({ ...cluster })))
      : stream.segmentCount > 0
        ? sortClusters(Array.from(stream.clusterSummaries.values(), (cluster) => ({ ...cluster })))
        : deriveRecordingClusters(provisionalRecording);

  const tracks =
    meta.tracks && meta.tracks.length > 0
      ? meta.tracks.map((track) => ({ ...track }))
      : deriveRecordingTracks(provisionalRecording);

  return {
    ...provisionalRecording,
    tracks: nonEmpty(tracks),
    clusters: nonEmpty(clusters),
  };
}

function nonEmpty<T>(items: T[]): T[] | undefined {
  return items.length > 0 ? items : undefined;
}

function sortClusters(clusters: RecordingClusterMeta[]): RecordingClusterMeta[] {
  return clusters.sort((left, right) => left.index - right.index);
}

/**
 * Decodes a whole SCR3 buffer — or any prefix of one — into a `DecodedRecording`. A prefix
 * (in-progress footer, truncated trailing segment) decodes tolerantly with
 * `streamFinalized: false`, so callers can progressively decode a growing download.
 */
export function decodeRecordingStream(bytes: Uint8Array): DecodedRecording {
  if (bytes.byteLength > MAX_STREAM_BYTES) {
    throw new Error("Invalid SCR3 stream: recording exceeds the size limit");
  }
  const { meta, headerEnd, formatVersion, decodedCost } = parseHeader(bytes);
  const stream = createDecodedStream(meta, formatVersion, decodedCost);
  const progress = ingestSegmentRegion(
    stream,
    bytes,
    headerEnd,
    findFooterStart(bytes, headerEnd),
    0,
  );

  // A whole buffer may come from any writer, so order each track by time here. Array
  // sort is stable, so records already in timeline order keep their stream order.
  const { records } = stream;
  sortRecordingTracksByTime(records);

  return buildDecodedRecording(stream, records, progress.finalized);
}

// ============================================================================
// Incremental streaming reader
//
// Feed network chunks with `push()`, append newly decoded records from `readDelta()`,
// and construct a complete `Recording` with `getRecording()` only when explicitly
// needed. Completed compressed input is discarded after each push, the header is
// parsed once, and segment payloads are inflated once. Frames are normalized once at
// ingest. Audio/camera remain external; workspace asset payloads are delivered once
// and released after `readDelta()` hands them to durable asset storage.
//
// Stream bytes are written in timeline (cluster/time) order, so accumulators stay
// sorted by arrival and need no re-sort. Output matches a one-shot
// `decodeRecordingStream` of the same bytes.
// ============================================================================

export interface StreamingRecordingReader {
  /** Appends freshly-downloaded bytes and decodes any whole segments now available. */
  push(bytes: Uint8Array): void;
  /**
   * Returns only records decoded since the previous call. The cursor is monotonic
   * and lets downstream consumers ignore a duplicate delivery without comparing
   * the accumulated recording arrays.
   */
  readDelta(): StreamingRecordingDelta | null;
  /** Current decoded recording, or `null` until the header has fully arrived. */
  getRecording(): DecodedRecording | null;
  /** True once the footer has been parsed (the stream is complete). */
  isFinalized(): boolean;
  /** Total number of bytes fed so far. */
  byteLength(): number;
  /** Compressed bytes still needed to finish the current header/segment/footer. */
  retainedByteLength(): number;
  /** Current backing-buffer capacity, exposed for bounded-memory regression tests. */
  retainedCapacity(): number;
}

/** A {@link RecordingStreamDelta} plus the raw asset segments decoded since the last one. */
export type StreamingRecordingDelta = RecordingStreamDelta & {
  /** Persisted to asset storage, then dropped, before the delta reaches the machine. */
  newWorkspaceAssets?: WorkspaceRecordingAsset[];
};

const STREAMING_READER_INITIAL_CAPACITY = 64 * 1024;

export function createStreamingRecordingReader(): StreamingRecordingReader {
  let buffer = new Uint8Array(0);
  let retainedLength = 0;
  let totalLength = 0;

  // Null until the header has fully arrived.
  let stream: DecodedStream | null = null;
  let finalized = false;
  // The first retained segment is complete but failed to decode, with no footer in
  // sight. Its bytes cannot change, so inflating it again on every push only burns CPU:
  // the footer settles it, as a misread partial footer (the walk then ends before it)
  // or as corruption (decoded once more, it throws).
  let headSegmentUndecodable = false;

  let deltaCursor = 0;
  let deliveredSegmentCount = 0;
  let deliveredDuration = 0;
  let deliveredFinalized = false;
  const deliveredRecordCounts = Object.fromEntries(
    RECORDING_TRACK_NAMES.map((name) => [name, 0]),
  ) as Record<RecordingTrackName, number>;

  const append = (incoming: Uint8Array): void => {
    if (totalLength + incoming.length > MAX_STREAM_BYTES) {
      throw new Error("Invalid SCR3 stream: recording exceeds the size limit");
    }
    if (retainedLength + incoming.length > buffer.length) {
      let capacity = buffer.length || STREAMING_READER_INITIAL_CAPACITY;
      while (capacity < retainedLength + incoming.length) {
        capacity *= 2;
      }
      const next = new Uint8Array(capacity);
      next.set(buffer.subarray(0, retainedLength), 0);
      buffer = next;
    }
    buffer.set(incoming, retainedLength);
    retainedLength += incoming.length;
    totalLength += incoming.length;
  };

  const discardPrefix = (byteLength: number): void => {
    if (byteLength <= 0) return;
    if (byteLength > retainedLength) {
      throw new Error("SCR3 streaming reader consumed past its retained input");
    }

    const remaining = retainedLength - byteLength;
    if (remaining > 0) {
      buffer.copyWithin(0, byteLength, retainedLength);
    }
    retainedLength = remaining;

    // Release a large segment allocation once only a small tail remains. Capacity
    // therefore follows the largest incomplete unit instead of the whole download.
    const minimumCapacity = Math.max(STREAMING_READER_INITIAL_CAPACITY, remaining * 2);
    if (buffer.byteLength > minimumCapacity * 2) {
      let capacity = STREAMING_READER_INITIAL_CAPACITY;
      while (capacity < remaining) capacity *= 2;
      const next = new Uint8Array(capacity);
      next.set(buffer.subarray(0, remaining));
      buffer = next;
    }
  };

  const tryParseHeader = (): void => {
    if (stream || retainedLength < HEADER_PREFIX_SIZE) return;
    if (!hasMagicAt(buffer, 0)) {
      throw new Error("Invalid SCR3 stream: bad magic number");
    }
    const view = new DataView(buffer.buffer, buffer.byteOffset, retainedLength);
    const metaLength = view.getUint32(8, true);
    if (metaLength === 0 || metaLength > MAX_COMPRESSED_META_BYTES) {
      throw new Error("Invalid SCR3 stream: bad header length");
    }
    const metaEnd = HEADER_PREFIX_SIZE + metaLength;
    if (metaEnd > retainedLength) return; // header not fully downloaded yet

    const { meta, formatVersion, decodedCost } = parseHeader(buffer.subarray(0, metaEnd));
    stream = createDecodedStream(meta, formatVersion, decodedCost);
    deliveredDuration = meta.duration;
    discardPrefix(metaEnd);
  };

  const parseSegments = (): void => {
    if (!stream || finalized) return;

    const retained = buffer.subarray(0, retainedLength);
    const footerStart = findFooterStart(retained, 0);
    if (footerStart === null && headSegmentUndecodable) return;
    const retainedOffset = totalLength - retainedLength;
    const progress = ingestSegmentRegion(stream, retained, 0, footerStart, retainedOffset);
    if (progress.finalized) {
      finalized = true;
      discardPrefix(retainedLength);
      return;
    }
    headSegmentUndecodable = progress.stoppedAtUndecodable;
    discardPrefix(progress.consumed);
  };

  return {
    push(bytes) {
      const endPushSpan = startPerformanceSpan("recording.reader_push");
      let outcome = "success";
      try {
        if (bytes.length > 0) {
          if (finalized) {
            throw new Error("Invalid SCR3 stream: bytes found after the footer");
          }
          append(bytes);
        }
        tryParseHeader();
        parseSegments();
      } catch (error) {
        outcome = "failure";
        throw error;
      } finally {
        endPushSpan({ outcome });
        recordPerformanceMetric("recording.reader_retained", retainedLength, "bytes");
        recordPerformanceMetric("recording.reader_capacity", buffer.byteLength, "bytes");
      }
    },
    readDelta() {
      if (!stream) return null;
      const { meta, records } = stream;
      const duration = Math.max(meta.duration, stream.maxSegmentTimeMs);
      const hasChanges =
        deliveredSegmentCount !== stream.segmentCount ||
        deliveredDuration !== duration ||
        deliveredFinalized !== finalized;
      if (!hasChanges) return null;

      const undelivered = <K extends RecordingTrackName>(key: K): RecordingTracks[K] =>
        records[key].slice(deliveredRecordCounts[key]) as RecordingTracks[K];
      const delta: StreamingRecordingDelta = {
        cursor: ++deltaCursor,
        recordingId: meta.id,
        duration,
        streamFinalized: finalized,
        newFrames: undelivered("frames"),
        newPdfEvents: undelivered("pdfEvents"),
        newSlideEvents: undelivered("slideEvents"),
        newPreviewEvents: undelivered("previewEvents"),
        newPreviewInitialDocuments: undelivered("previewInitialDocuments"),
        newPreviewPatchBatches: undelivered("previewPatchBatches"),
        newWorkspaceEvents: undelivered("workspaceEvents"),
        // Asset bytes are a handoff queue, not part of the long-lived decoded
        // recording. Consumers persist them before applying the returned delta.
        newWorkspaceAssets: stream.workspaceAssets.splice(0),
        newRuntimeEvents: undelivered("runtimeEvents"),
        newCursorEvents: undelivered("cursorEvents"),
        newWhiteboardEvents: undelivered("whiteboardEvents"),
        newChatEvents: undelivered("chatEvents"),
      };

      deliveredSegmentCount = stream.segmentCount;
      deliveredDuration = duration;
      deliveredFinalized = finalized;
      for (const key of RECORDING_TRACK_NAMES) {
        deliveredRecordCounts[key] = records[key].length;
      }
      return delta;
    },
    getRecording() {
      if (!stream) return null;
      const endSnapshotSpan = startPerformanceSpan("recording.reader_snapshot");
      try {
        return buildDecodedRecording(stream, copyDecodedRecords(stream.records), finalized);
      } finally {
        endSnapshotSpan();
      }
    },
    isFinalized() {
      return finalized;
    },
    byteLength() {
      return totalLength;
    },
    retainedByteLength() {
      return retainedLength;
    },
    retainedCapacity() {
      return buffer.byteLength;
    },
  };
}
