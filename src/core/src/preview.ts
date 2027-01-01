import type { PreviewPatchReplayInput, Recording } from "./types";

/**
 * Preview panel state (for code preview iframe)
 */
export type PreviewSize = "small" | "medium" | "large" | { width: number; height: number };
export type PreviewPanelMode = "floating" | "docked";

/**
 * Iframe interaction event types. New recordings store click, input and
 * scroll; focus, blur, hover_* and key* are present only in recordings made
 * before 2026-10 and are never read.
 */
export type IframeInteractionType =
  | "click"
  | "focus"
  | "blur"
  | "hover_start"
  | "hover_end"
  | "keydown"
  | "keyup"
  | "scroll"
  | "input";

/**
 * Target element info for precise element targeting during playback
 */
export interface IframeInteractionTarget {
  tagName: string;
  id?: string;
  testId?: string;
  className?: string;
  xpath?: string; // Present only in recordings made before 2026-10; never read.
}

/**
 * Data payload for different interaction types
 */
export interface IframeInteractionData {
  // Click/mouse data
  clientX?: number;
  clientY?: number;
  button?: number;
  buttons?: number;
  windowWidth?: number;
  windowHeight?: number;
  // Key data: present only in recordings made before 2026-10; never read.
  key?: string;
  code?: string;
  // Scroll data
  scrollTop?: number;
  scrollLeft?: number;
  // How far the scroller could scroll when this event was posted
  // (scrollHeight − clientHeight, and the width equivalent). Absent in earlier
  // recordings. It lets the QA gate tell a scroll that stopped at the end of
  // the page from one that fell short, since the end depends on the preview's
  // size.
  maxScrollTop?: number;
  maxScrollLeft?: number;
  // Input data
  value?: string;
  // Flag for document-level scroll
  isDocument?: boolean;
}

/**
 * Iframe interaction event
 */
export interface IframeInteractionEvent {
  type: IframeInteractionType;
  timestamp: number;
  target: IframeInteractionTarget;
  data?: IframeInteractionData;
}

export type PreviewDomPatchSource = "runtime-preview" | "static-preview";

/**
 * A single recorded rrweb event, carried verbatim through the recording engine.
 * Structurally compatible with rrweb's `eventWithTime` so it can be cast in the
 * preview area without the engine ever depending on rrweb. The engine treats it
 * as opaque JSON and only ever reads the envelope `time`/`documentId`.
 */
export interface PreviewRecordedEvent {
  type: number;
  data: unknown;
  timestamp: number;
  delay?: number;
}

/**
 * The rrweb EventType and IncrementalSource values the app branches on, mirrored
 * from rrweb's enums so nothing here (or in storage) imports rrweb. The recorder
 * script inlines them into the code it injects into the preview frame.
 */
export const RRWEB_EVENT_TYPE = { FullSnapshot: 2, IncrementalSnapshot: 3, Meta: 4 } as const;
export const RRWEB_INCREMENTAL_SOURCE = { Mutation: 0, MouseMove: 1, MouseInteraction: 2 } as const;
export const RRWEB_MOUSE_INTERACTION = { Focus: 5, Blur: 6 } as const;

export interface PreviewInitialDocument {
  version: number;
  time: number;
  documentId: string;
  route?: string;
  // rrweb Meta + FullSnapshot events that seed replay.
  events?: PreviewRecordedEvent[];
}

/**
 * True when a recording's preview can be replayed by rrweb: it has a seed (an
 * initial document carrying Meta + FullSnapshot events). A seed alone is a
 * complete stream; patch batches without one are not replayable. Legacy
 * custom-op records have no `events`. The machine's replay call checks only that
 * initial documents exist; the preview decides with this whether to replay.
 */
export function hasRrwebPreviewSeed(
  initialDocuments: readonly PreviewInitialDocument[] | undefined,
): boolean {
  return Boolean(initialDocuments?.some((document) => document.events?.length));
}

/** A static page may have a seed with no subsequent mutations. */
export function previewReplayAt(
  recording: Pick<Recording, "id" | "previewInitialDocuments" | "previewPatchBatches">,
  currentTime: number,
): PreviewPatchReplayInput | null {
  if (!recording.previewInitialDocuments?.length) return null;
  return {
    recordingId: recording.id,
    currentTime,
    initialDocuments: recording.previewInitialDocuments,
    patchBatches: recording.previewPatchBatches ?? [],
  };
}

export interface PreviewDomPatchBatch {
  version: number;
  time: number;
  source: PreviewDomPatchSource;
  documentId: string;
  route?: string;
  // rrweb incremental events for this frame.
  events?: PreviewRecordedEvent[];
}

export interface ApiClientRecordedRequest {
  method: string;
  path: string;
  headers: Record<string, string>;
  body: string | undefined;
}

export interface ApiClientRecordedResponse {
  ok: true;
  status: number;
  statusText: string;
  headers: [string, string][];
  body: string;
  durationMs: number;
  truncated?: boolean;
  bodyBytes?: number;
}

export interface ApiClientRecordedError {
  ok: false;
  error: string;
  durationMs: number;
}

export type ApiClientRecordedResult = ApiClientRecordedResponse | ApiClientRecordedError;

export type PreviewActiveMode = "browser" | "api";
export type ApiClientRequestTab = "headers" | "body";

export interface ApiClientReplayHistoryEntry {
  id: string;
  request?: ApiClientRecordedRequest;
  result: ApiClientRecordedResult;
}

export interface ApiClientReplayState {
  request?: ApiClientRecordedRequest;
  result?: ApiClientRecordedResult;
  sending?: boolean;
  history?: ApiClientReplayHistoryEntry[];
}

/** Newest-first API-client history length, shared by the live store and replay. */
export const API_CLIENT_HISTORY_LIMIT = 25;

export interface PreviewState {
  size: PreviewSize;
  isOpen?: boolean;
  mode?: PreviewPanelMode;
  content?: string;
  route?: string;
  scrollTop?: number;
  scrollLeft?: number;
  refreshKey?: number;
  currentInteraction?: IframeInteractionEvent;
  activeMode?: PreviewActiveMode;
  requestTab?: ApiClientRequestTab;
  apiClientState?: ApiClientReplayState;
}

export interface PreviewCheckpointTarget {
  attributes: Record<string, string>;
  tagName: string;
  testId: string;
  text: string;
  value: string | null;
}

/** Artifact-resident observation produced by one authored expect.preview action. */
export interface PreviewCheckpoint {
  actionId: string;
  route: string;
  target?: PreviewCheckpointTarget;
}

export interface PreviewEvent {
  type:
    | "preview_open"
    | "preview_close"
    | "preview_float"
    | "preview_unfloat"
    | "preview_minimize"
    | "preview_maximize"
    | "preview_scroll"
    | "preview_interaction"
    | "preview_route_change"
    | "preview_refresh"
    | "preview_resize"
    | "preview_checkpoint"
    | "api_client_mode"
    | "api_client_request"
    | "api_client_response"
    | "api_client_request_tab"
    | "api_client_inspect_history";
  timestamp: number;
  size?: PreviewSize;
  isOpen?: boolean;
  mode?: PreviewPanelMode;
  content?: string;
  route?: string;
  scrollTop?: number;
  scrollLeft?: number;
  /** For `preview_scroll`: how far the page could scroll (see IframeInteractionData). */
  maxScrollTop?: number;
  maxScrollLeft?: number;
  interaction?: IframeInteractionEvent;
  activeMode?: PreviewActiveMode;
  requestTab?: ApiClientRequestTab;
  apiClientRequest?: ApiClientRecordedRequest;
  apiClientResult?: ApiClientRecordedResult;
  checkpoint?: PreviewCheckpoint;
}
