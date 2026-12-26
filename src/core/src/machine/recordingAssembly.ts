import type { PreviewDomPatchBatch, PreviewEvent, PreviewInitialDocument } from "../preview";
import type { PdfRecordingEvent } from "../pdf";
import type { Slide, SlideEvent } from "../slides";
import type {
  CursorRecordingEvent,
  Recording,
  RecordingChapter,
  RecordingAudioSource,
  RecordingCameraSource,
  RecordingTrackKind,
  RecordingTrackMeta,
} from "../types";
import type { WhiteboardEvent } from "../whiteboard";
import type { RuntimeRecordingEvent, RuntimeRecordingSnapshot } from "../runtime";
import type { WorkspaceRecordingEvent, WorkspaceRecordingSnapshot } from "../workspace";
import type { ChatRecordingEvent } from "../chat";
import { DELTA_CONFIG, type DeltaFrame } from "../utils/deltaTypes";
import { buildRecordingClusters } from "../utils/recordingClusters";
import { editScreenClips, screenTrackMetadata, type ScreenClip } from "../screenClips";
import type { MediaSpan } from "../utils/mediaSpans";

// ============================================================================
// Turning a take's tracks into a Recording.
//
// Stopping a take does this with the live session; recovering a take a closed
// tab left behind does it with the tracks its draft journal kept. Both go
// through `assembleRecording`, so a recovered take is the recording the take
// would have become.
// ============================================================================

/**
 * A take's capture tracks: the session's append-only arrays. RecordingSession declares
 * its tracks only through this interface, so a retake's cut and the draft journal,
 * which both go by it, cover every track.
 */
export interface RecordingTracks {
  /**
   * Already-compressed frames built incrementally during capture. Append-only, except
   * that a retake replaces it (and every other track) with a copy cut back to the
   * safe point.
   */
  frames: DeltaFrame[];
  /** Collected slide events during recording */
  slideEvents: SlideEvent[];
  pdfEvents: PdfRecordingEvent[];
  /** Collected preview events during recording */
  previewEvents: PreviewEvent[];
  /** Collected initial preview documents during recording */
  previewInitialDocuments: PreviewInitialDocument[];
  /** Collected preview DOM patch batches during recording */
  previewPatchBatches: PreviewDomPatchBatch[];
  /** Collected workspace events during recording */
  workspaceEvents: WorkspaceRecordingEvent[];
  /** Collected runtime events during recording (checkpoints + terminal-output deltas) */
  runtimeEvents: RuntimeRecordingEvent[];
  /** High-cadence fake cursor samples during recording */
  cursorEvents: CursorRecordingEvent[];
  /** Collected whiteboard change events during recording */
  whiteboardEvents: WhiteboardEvent[];
  /** Collected coding-agent chat deltas + sparse checkpoints during recording */
  chatEvents: ChatRecordingEvent[];
}

export type RecordingTrackName = keyof RecordingTracks;

export const createEmptyRecordingTracks = (): RecordingTracks => ({
  frames: [],
  slideEvents: [],
  pdfEvents: [],
  previewEvents: [],
  previewInitialDocuments: [],
  previewPatchBatches: [],
  workspaceEvents: [],
  runtimeEvents: [],
  cursorEvents: [],
  whiteboardEvents: [],
  chatEvents: [],
});

/**
 * Every track, in the order the draft journal writes them.
 *
 * Read off the empty tracks rather than kept by hand: the typecheck holds that
 * literal to name every track, while a hand-kept list with a track left out
 * still compiles, and the journal then drops that track with no error.
 */
export const RECORDING_TRACK_NAMES = Object.keys(
  createEmptyRecordingTracks(),
) as readonly RecordingTrackName[];

const byTimestamp = (entry: { timestamp: number }) => entry.timestamp;
const byTime = (entry: { time: number }) => entry.time;

/**
 * Each track's recording time: most entries carry `timestamp`, the preview's
 * documents and patch batches carry `time`. A track left out fails the typecheck,
 * so ordering, cutting and measuring a take cannot skip a new track.
 */
export const RECORDING_TRACK_TIME: {
  readonly [K in RecordingTrackName]: (entry: RecordingTracks[K][number]) => number;
} = {
  frames: byTimestamp,
  slideEvents: byTimestamp,
  pdfEvents: byTimestamp,
  previewEvents: byTimestamp,
  previewInitialDocuments: byTime,
  previewPatchBatches: byTime,
  workspaceEvents: byTimestamp,
  runtimeEvents: byTimestamp,
  cursorEvents: byTimestamp,
  whiteboardEvents: byTimestamp,
  chatEvents: byTimestamp,
};

/** One track's time accessor, widened so a loop over every track can call it. */
const trackTimeOf = (name: RecordingTrackName) =>
  RECORDING_TRACK_TIME[name] as (entry: unknown) => number;

/**
 * Orders every track by its recording time, in place. Array sort is stable, so
 * entries already in timeline order keep their order.
 */
export function sortRecordingTracksByTime(tracks: RecordingTracks): void {
  for (const name of RECORDING_TRACK_NAMES) {
    const timeOf = trackTimeOf(name);
    (tracks[name] as unknown[]).sort((left, right) => timeOf(left) - timeOf(right));
  }
}

/** The latest time any track's last entry reached; an empty track counts as 0. */
export function lastRecordedTrackTime(tracks: RecordingTracks): number {
  return Math.max(
    ...RECORDING_TRACK_NAMES.map((name) => {
      const entries: readonly unknown[] = tracks[name];
      return entries.length > 0 ? trackTimeOf(name)(entries[entries.length - 1]) : 0;
    }),
  );
}

interface RecordingMediaInput<Source> {
  blob?: Blob;
  source?: Source;
  mimeType?: string;
  startOffsetMs: number;
}

export interface AssembleRecordingInput {
  tracks: RecordingTracks;
  duration: number;
  slides?: Slide[];
  workspaceSnapshot?: WorkspaceRecordingSnapshot;
  runtimeSnapshot?: RuntimeRecordingSnapshot;
  audio: RecordingMediaInput<RecordingAudioSource> & {
    /**
     * The narration is still on its way: a microphone blob can land after the take is
     * finalized (attachLateAudioBlob splices it in), so the tracks list audio already.
     */
    pending?: boolean;
  };
  camera: RecordingMediaInput<RecordingCameraSource>;
  /** Completed captures on the uncut media clock. */
  screenClips?: readonly ScreenClip[];
  /**
   * What retakes discarded from the recorders' files (media time). Cut from recorded
   * narration when the take loads, and mapped around in the camera video.
   */
  mediaCuts?: readonly MediaSpan[];
  chapters?: readonly RecordingChapter[];
}

/**
 * The event tracks, in the order the track list names them, each with the arrays
 * that hold its events. A track is listed when any of its arrays has entries.
 */
const EVENT_TRACKS: ReadonlyArray<readonly [RecordingTrackKind, readonly RecordingTrackName[]]> = [
  ["slide", ["slideEvents"]],
  ["pdf", ["pdfEvents"]],
  ["preview", ["previewEvents", "previewInitialDocuments", "previewPatchBatches"]],
  ["workspace", ["workspaceEvents"]],
  ["runtime", ["runtimeEvents"]],
  ["cursor", ["cursorEvents"]],
  ["whiteboard", ["whiteboardEvents"]],
  ["chat", ["chatEvents"]],
];

/**
 * The track list up to the media tracks: the editor track, then each event track that
 * has events. Capture builds it here, and so does the codec for a recording that carries
 * no track list, so a new event track is one row of EVENT_TRACKS for both.
 */
export function buildEventTrackMetadata(
  tracks: Partial<Record<RecordingTrackName, readonly unknown[]>>,
  durationMs: number,
): RecordingTrackMeta[] {
  const metadata: RecordingTrackMeta[] = [{ id: "editor", kind: "editor", durationMs }];
  for (const [kind, names] of EVENT_TRACKS) {
    if (names.some((name) => tracks[name]?.length)) {
      metadata.push({ id: kind, kind, durationMs });
    }
  }
  return metadata;
}

/**
 * The track list's entry for the narration or the camera video, which starts
 * `startOffsetMs` into the take. Whether the recording has one is the caller's rule.
 */
export function buildMediaTrackMetadata(
  kind: "audio" | "camera",
  durationMs: number,
  media: {
    mimeType?: string;
    source?: RecordingAudioSource | RecordingCameraSource;
    startOffsetMs: number;
  },
): RecordingTrackMeta {
  return {
    id: kind,
    kind,
    mimeType: media.mimeType || undefined,
    source: media.source,
    startOffsetMs: media.startOffsetMs,
    durationMs: Math.max(0, durationMs - media.startOffsetMs),
  };
}

export function assembleRecording({
  tracks,
  duration,
  slides,
  workspaceSnapshot,
  runtimeSnapshot,
  audio,
  camera,
  screenClips: capturedClips,
  mediaCuts = [],
  chapters = [],
}: AssembleRecordingInput): Recording {
  // Frames were compressed incrementally during capture.
  const clusters = buildRecordingClusters(tracks.frames, duration);
  const trackMetadata = buildEventTrackMetadata(tracks, duration);
  if (audio.blob || audio.pending) {
    trackMetadata.push(
      buildMediaTrackMetadata("audio", duration, {
        mimeType: audio.mimeType || audio.blob?.type,
        source: audio.source,
        startOffsetMs: audio.startOffsetMs,
      }),
    );
  }
  if (camera.blob) {
    trackMetadata.push(
      buildMediaTrackMetadata("camera", duration, {
        mimeType: camera.mimeType || camera.blob.type,
        source: camera.source,
        startOffsetMs: camera.startOffsetMs,
      }),
    );
  }
  const screenClips = editScreenClips(capturedClips, mediaCuts, { duration });
  if (screenClips) trackMetadata.push(screenTrackMetadata(screenClips));
  // One clock read, so the id, the name and createdAt name the same instant.
  const createdAt = Date.now();
  // Every track but frames is optional on Recording, so a track left out of a plain
  // literal would still compile and be dropped from the saved take; `satisfies` makes
  // leaving one out a type error.
  const trackFields = {
    frames: tracks.frames,
    slideEvents: tracks.slideEvents,
    pdfEvents: tracks.pdfEvents,
    previewEvents: tracks.previewEvents,
    previewInitialDocuments: tracks.previewInitialDocuments,
    previewPatchBatches: tracks.previewPatchBatches,
    workspaceEvents: tracks.workspaceEvents,
    runtimeEvents: tracks.runtimeEvents,
    cursorEvents: tracks.cursorEvents,
    whiteboardEvents: tracks.whiteboardEvents,
    chatEvents: tracks.chatEvents,
  } satisfies Record<RecordingTrackName, unknown>;

  return {
    version: DELTA_CONFIG.VERSION,
    id: String(createdAt),
    name: `Recording ${createdAt}`,
    createdAt,
    ...trackFields,
    keyframeInterval: DELTA_CONFIG.KEYFRAME_INTERVAL,
    slides,
    chapters: chapters.length > 0 ? [...chapters] : undefined,
    tracks: trackMetadata,
    clusters: clusters.length > 0 ? clusters : undefined,
    duration,
    audioBlob: audio.blob,
    audioSource: audio.source,
    audioStartOffsetMs: audio.blob ? audio.startOffsetMs : undefined,
    ...(screenClips ? { screenClips } : {}),
    cameraBlob: camera.blob,
    cameraSource: camera.source,
    cameraStartOffsetMs: camera.blob ? camera.startOffsetMs : undefined,
    // A selected narration file is an input played in step with the take, so a retake
    // rewinds it instead of recording over it: only a microphone take is cut.
    pendingAudioEdit:
      mediaCuts.length > 0 && audio.source === "microphone" ? { cuts: [...mediaCuts] } : undefined,
    cameraCuts: mediaCuts.length > 0 && camera.blob ? [...mediaCuts] : undefined,
    streamFinalized: true,
    workspaceSnapshot,
    runtimeSnapshot,
  };
}
