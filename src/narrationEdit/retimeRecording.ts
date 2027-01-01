import type {
  CaptionCue,
  CaptionTrack,
  PreviewDomPatchBatch,
  PreviewInitialDocument,
  Recording,
} from "../core/src";
import { editScreenClips, withScreenTrack } from "../core/src/screenClips";
import {
  buildMediaTrackMetadata,
  type RecordingTrackName,
} from "../core/src/machine/recordingAssembly";
import { getRrwebReplayLead } from "../core/src/utils/previewReplayLead";
import { buildRecordingClusters } from "../core/src/utils/recordingClusters";

/**
 * Multi-track timeline retiming for variable-length segment replacements.
 *
 * When a narration segment `[oldStart, oldEnd]` is replaced with a regenerated
 * or manually recorded clip of length `newDurationMs`, timestamps inside
 * `[oldStart, oldEnd]` scale smoothly to `[mappedStart, mappedStart + newDurationMs]`
 * and every timestamp after `oldEnd` shifts by `newDurationMs - (oldEnd - oldStart)`.
 *
 * The mapping is strictly monotonic, so every track (Monaco frames, rrweb DOM
 * mutations, workspace/runtime/slide/whiteboard/chat/cursor events, chapters,
 * and captions) preserves exact ordering without dropping or colliding events.
 */

export interface TimelineSpanEdit {
  /** Original segment start on the baseline recording clock (ms). */
  oldStart: number;
  /** Original segment end on the baseline recording clock (ms). */
  oldEnd: number;
  /** Natural duration of the replacement audio clip (ms). */
  newDurationMs: number;
}

function normalizeSpanEdits(edits: readonly TimelineSpanEdit[]): TimelineSpanEdit[] {
  return edits
    .filter((edit) => edit.oldEnd > edit.oldStart && edit.newDurationMs > 0)
    .sort((a, b) => a.oldStart - b.oldStart);
}

/**
 * Map a timestamp from the baseline recording timeline to the retimed timeline
 * after variable-length segment replacements are applied.
 */
export function mapTimeThroughSpanEdits(time: number, edits: readonly TimelineSpanEdit[]): number {
  const sorted = normalizeSpanEdits(edits);
  let offset = 0;
  for (const edit of sorted) {
    if (time <= edit.oldStart) {
      return time + offset;
    }
    const oldLength = edit.oldEnd - edit.oldStart;
    if (time < edit.oldEnd) {
      const ratio = (time - edit.oldStart) / oldLength;
      return edit.oldStart + offset + ratio * edit.newDurationMs;
    }
    offset += edit.newDurationMs - oldLength;
  }
  return time + offset;
}

/**
 * Inverse of `mapTimeThroughSpanEdits`: map a timestamp from the retimed
 * timeline back onto the baseline timeline (used when selecting a new manual
 * range on the updated waveform).
 */
export function unmapTimeFromSpanEdits(
  newTime: number,
  edits: readonly TimelineSpanEdit[],
): number {
  const sorted = normalizeSpanEdits(edits);
  let offset = 0;
  for (const edit of sorted) {
    const mappedStart = edit.oldStart + offset;
    const mappedEnd = mappedStart + edit.newDurationMs;
    if (newTime <= mappedStart) {
      return newTime - offset;
    }
    const oldLength = edit.oldEnd - edit.oldStart;
    if (newTime < mappedEnd) {
      const ratio = (newTime - mappedStart) / edit.newDurationMs;
      return edit.oldStart + ratio * oldLength;
    }
    offset += edit.newDurationMs - oldLength;
  }
  return newTime - offset;
}

function retimeByTimestamp<T extends { timestamp: number }>(
  events: readonly T[] | undefined,
  edits: readonly TimelineSpanEdit[],
): T[] | undefined {
  return events?.map((event) => ({
    ...event,
    timestamp: mapTimeThroughSpanEdits(event.timestamp, edits),
  }));
}

function retimePreviewSegments(
  initialDocuments: readonly PreviewInitialDocument[] | undefined,
  patchBatches: readonly PreviewDomPatchBatch[] | undefined,
  edits: readonly TimelineSpanEdit[],
): {
  initialDocuments?: PreviewInitialDocument[];
  patchBatches?: PreviewDomPatchBatch[];
} {
  const lead = getRrwebReplayLead(initialDocuments ?? [], patchBatches ?? []);

  const retime = <T extends PreviewInitialDocument | PreviewDomPatchBatch>(segment: T): T => {
    const time = mapTimeThroughSpanEdits(segment.time, edits);
    if (!segment.events?.length || lead === -Infinity) {
      return { ...segment, time };
    }
    const events = segment.events.map((event) => ({
      ...event,
      timestamp: mapTimeThroughSpanEdits(event.timestamp - lead, edits),
    }));
    return { ...segment, time: Math.max(time, events[0].timestamp), events };
  };

  return {
    initialDocuments: initialDocuments?.map(retime),
    patchBatches: patchBatches?.map(retime),
  };
}

function retimeCaptionCues(
  cues: readonly CaptionCue[],
  edits: readonly TimelineSpanEdit[],
): CaptionCue[] {
  return cues.map((cue) => ({
    ...cue,
    start: mapTimeThroughSpanEdits(cue.start, edits),
    end: mapTimeThroughSpanEdits(cue.end, edits),
    ...(cue.words
      ? {
          words: cue.words.map((word) => ({
            ...word,
            start: mapTimeThroughSpanEdits(word.start, edits),
            end: mapTimeThroughSpanEdits(word.end, edits),
          })),
        }
      : {}),
  }));
}

/** Retime an entire caption track list (e.g. non-active language tracks) through span edits. */
export function retimeCaptionTracks(
  tracks: readonly CaptionTrack[] | undefined,
  edits: readonly TimelineSpanEdit[],
): CaptionTrack[] | undefined {
  if (!tracks) return undefined;
  const sorted = normalizeSpanEdits(edits);
  if (sorted.length === 0) return [...tracks];
  return tracks.map((track) => ({
    ...track,
    cues: retimeCaptionCues(track.cues, sorted),
  }));
}

export interface RetimeRecordingOptions {
  /** Spliced narration Blob matching the new timeline duration. */
  audioBlob?: Blob;
  /** Pre-built caption tracks (already on the retimed clock). */
  captions?: CaptionTrack[];
  /** Clear sibling `.vtt` references when embedding authoritative edited captions. */
  clearCaptionFiles?: boolean;
}

/**
 * Retime a baseline `Recording` through variable-length narration replacements.
 * Preserves `recording.id`, `name`, `createdAt`, and any hosted `cameraFile`
 * while moving every recording track, chapter, cluster, and duration onto the
 * new narration clock.
 */
export function retimeRecordingForSpanEdits(
  recording: Recording,
  edits: readonly TimelineSpanEdit[],
  options: RetimeRecordingOptions = {},
): Recording {
  const sorted = normalizeSpanEdits(edits);
  const hasEdits = sorted.length > 0;
  const duration = hasEdits
    ? Math.max(1, mapTimeThroughSpanEdits(recording.duration, sorted))
    : recording.duration;

  const preview = hasEdits
    ? retimePreviewSegments(
        recording.previewInitialDocuments,
        recording.previewPatchBatches,
        sorted,
      )
    : {
        initialDocuments: recording.previewInitialDocuments,
        patchBatches: recording.previewPatchBatches,
      };

  const frames = hasEdits
    ? recording.frames.map((frame) => ({
        ...frame,
        timestamp: mapTimeThroughSpanEdits(frame.timestamp, sorted),
      }))
    : recording.frames;

  // Compile-time guarantee that every RecordingTrackName is retimed (mirrors recordingEdit.ts).
  const trackFields = {
    frames,
    pdfEvents: hasEdits ? retimeByTimestamp(recording.pdfEvents, sorted) : recording.pdfEvents,
    slideEvents: hasEdits
      ? retimeByTimestamp(recording.slideEvents, sorted)
      : recording.slideEvents,
    previewEvents: hasEdits
      ? retimeByTimestamp(recording.previewEvents, sorted)
      : recording.previewEvents,
    previewInitialDocuments: preview.initialDocuments,
    previewPatchBatches: preview.patchBatches,
    workspaceEvents: hasEdits
      ? retimeByTimestamp(recording.workspaceEvents, sorted)
      : recording.workspaceEvents,
    runtimeEvents: hasEdits
      ? retimeByTimestamp(recording.runtimeEvents, sorted)
      : recording.runtimeEvents,
    cursorEvents: hasEdits
      ? retimeByTimestamp(recording.cursorEvents, sorted)
      : recording.cursorEvents,
    whiteboardEvents: hasEdits
      ? retimeByTimestamp(recording.whiteboardEvents, sorted)
      : recording.whiteboardEvents,
    chatEvents: hasEdits ? retimeByTimestamp(recording.chatEvents, sorted) : recording.chatEvents,
  } satisfies Record<RecordingTrackName, unknown>;

  const chapters =
    hasEdits && recording.chapters
      ? recording.chapters.map((chapter) => ({
          ...chapter,
          time: mapTimeThroughSpanEdits(chapter.time, sorted),
        }))
      : recording.chapters;

  const captions =
    options.captions ??
    (hasEdits ? retimeCaptionTracks(recording.captions, sorted) : recording.captions);

  const screenClips = hasEdits
    ? editScreenClips(
        recording.screenClips,
        sorted.map(({ oldStart: start, oldEnd: end }) => ({ start, end })),
        { duration, mapTime: (time) => mapTimeThroughSpanEdits(time, sorted), keepInside: true },
      )
    : recording.screenClips;
  const audioBlob = options.audioBlob ?? recording.audioBlob;
  const tracks: Recording["tracks"] = recording.tracks?.map((track) => ({
    ...track,
    durationMs: duration,
    ...(track.kind === "audio" && options.audioBlob ? { mimeType: options.audioBlob.type } : {}),
  }));
  // A silent rehearsal can already have an explicit track list. The codec
  // derives missing tracks only when that list is absent or empty.
  if (
    options.audioBlob?.size &&
    tracks?.length &&
    !tracks.some((track) => track.kind === "audio")
  ) {
    tracks.push(
      buildMediaTrackMetadata("audio", duration, {
        mimeType: options.audioBlob.type,
        startOffsetMs: recording.audioStartOffsetMs ?? 0,
        source: recording.audioSource,
      }),
    );
  }

  return {
    ...recording,
    ...trackFields,
    captions,
    chapters,
    duration,
    clusters: hasEdits
      ? frames.length > 0
        ? buildRecordingClusters(frames, duration)
        : undefined
      : recording.clusters,
    tracks: withScreenTrack(tracks, screenClips),
    screenClips,
    audioBlob,
    ...(options.audioBlob ? { audioUrl: undefined } : {}),
    ...(options.clearCaptionFiles ? { captionFiles: undefined } : {}),
  };
}
