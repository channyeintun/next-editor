import type { CaptionCue, CaptionTrack, CaptionWord } from "../core/src";
import { createCaptionTrack } from "../captions/captionTracks";
import {
  mapTimeThroughSpanEdits,
  retimeCaptionTracks,
  type TimelineSpanEdit,
} from "./retimeRecording";

/** Minimum selectable segment duration (ms) so a segment is usable for audio/subtitles. */
export const MIN_SEGMENT_DURATION_MS = 200;

export interface ReplacementAudio {
  /** Mono 24 kHz samples (silence-trimmed). */
  samples: Float32Array<ArrayBuffer>;
  sampleRate: number;
  durationMs: number;
  /** Playable WAV blob for instant A/B take preview. */
  previewBlob: Blob;
  source: "tts" | "mic";
  seed?: number;
  providerLabel?: string;
  /** Script text used when synthesizing a TTS take. */
  synthesizedText?: string;
  /** Optional audio-verification warning when a verifier flagged a mismatch. */
  verificationWarning?: string;
}

export interface EditableSegment {
  id: string;
  /** Segment start on the baseline (pre-audio-splice) recording timeline (ms). */
  start: number;
  /** Segment end on the baseline (pre-audio-splice) recording timeline (ms). */
  end: number;
  text: string;
  originalStart: number;
  originalEnd: number;
  originalText: string;
  /** Word-level timings kept only while the segment's text, span, and audio are unchanged. */
  words?: CaptionWord[];
  /** True for segments added by the author (e.g. on a lesson without existing captions). */
  isNew?: boolean;
  /** Pending replacement audio clip for this segment (applied at its natural length). */
  replacement: ReplacementAudio | null;
}

export interface ProjectedSegmentSpan {
  start: number;
  end: number;
  durationMs: number;
  deltaMs: number;
}

/** Build the editable segment list from an existing caption track. */
export function segmentsFromTrack(track: CaptionTrack | undefined): EditableSegment[] {
  if (!track) return [];
  return [...track.cues]
    .sort((a, b) => a.start - b.start)
    .map((cue, index) => ({
      id: `cue-${index}-${Math.round(cue.start)}`,
      start: cue.start,
      end: cue.end,
      text: cue.text,
      originalStart: cue.start,
      originalEnd: cue.end,
      originalText: cue.text,
      words: cue.words,
      replacement: null,
    }));
}

/** Collect variable-length timeline edits for all segments that have replacement audio. */
export function spanEditsFromSegments(segments: readonly EditableSegment[]): TimelineSpanEdit[] {
  return segments
    .filter((segment) => segment.replacement !== null && segment.end > segment.start)
    .map((segment) => ({
      oldStart: segment.start,
      oldEnd: segment.end,
      newDurationMs: Math.max(1, segment.replacement!.durationMs),
    }))
    .sort((a, b) => a.oldStart - b.oldStart);
}

/** Compute where a segment sits on the current (retimed) lesson timeline. */
export function projectSegmentSpan(
  segment: EditableSegment,
  spanEdits: readonly TimelineSpanEdit[],
): ProjectedSegmentSpan {
  const start = mapTimeThroughSpanEdits(segment.start, spanEdits);
  const end = mapTimeThroughSpanEdits(segment.end, spanEdits);
  const oldDurationMs = Math.max(0, segment.end - segment.start);
  const durationMs = Math.max(0, end - start);
  return {
    start,
    end,
    durationMs,
    deltaMs: durationMs - oldDurationMs,
  };
}

/**
 * Allowed `[minStart, maxEnd]` range on the baseline timeline for adjusting a
 * segment without overlapping neighboring segments or exceeding `[0, durationMs]`.
 */
export function segmentBoundsLimits(
  segments: readonly EditableSegment[],
  segmentId: string,
  durationMs: number,
): { minStart: number; maxEnd: number } {
  const sorted = [...segments].sort((a, b) => a.start - b.start);
  const index = sorted.findIndex((segment) => segment.id === segmentId);
  if (index === -1) {
    return { minStart: 0, maxEnd: durationMs };
  }
  const prev = sorted[index - 1];
  const next = sorted[index + 1];
  return {
    minStart: prev ? prev.end : 0,
    maxEnd: next ? next.start : durationMs,
  };
}

/**
 * Create a new non-overlapping manual segment inside `[0, durationMs]` on the
 * baseline timeline (used for lessons without captions or to add a part in a gap).
 */
export function createManualSegment(
  rawStart: number,
  rawEnd: number,
  existing: readonly EditableSegment[],
  durationMs: number,
): { ok: true; segment: EditableSegment } | { ok: false; error: string } {
  const start = Math.max(0, Math.min(durationMs, Math.round(Math.min(rawStart, rawEnd))));
  const end = Math.max(0, Math.min(durationMs, Math.round(Math.max(rawStart, rawEnd))));
  if (end - start < MIN_SEGMENT_DURATION_MS) {
    return {
      ok: false,
      error: `Select at least ${(MIN_SEGMENT_DURATION_MS / 1000).toFixed(1)}s on the waveform.`,
    };
  }
  const overlaps = existing.some((segment) => start < segment.end && end > segment.start);
  if (overlaps) {
    return {
      ok: false,
      error: "That range overlaps an existing segment. Select an open stretch on the waveform.",
    };
  }
  return {
    ok: true,
    segment: {
      id: `manual-${Date.now()}-${Math.round(start)}`,
      start,
      end,
      text: "",
      originalStart: start,
      originalEnd: end,
      originalText: "",
      isNew: true,
      replacement: null,
    },
  };
}

/** Whether the segment has any script, timing, or audio edit compared to the loaded lesson. */
export function segmentHasChanges(segment: EditableSegment): boolean {
  if (segment.isNew) return true;
  if (segment.replacement !== null) return true;
  if (segment.text !== segment.originalText) return true;
  if (segment.start !== segment.originalStart || segment.end !== segment.originalEnd) return true;
  return false;
}

/** Whether the segment's script text changed since it was last synthesized with TTS. */
export function segmentNeedsResynth(segment: EditableSegment): boolean {
  if (!segment.replacement || segment.replacement.source !== "tts") return false;
  if (segment.replacement.synthesizedText === undefined) return false;
  return segment.text.trim() !== segment.replacement.synthesizedText.trim();
}

/** Find the segment active at playback `timeMs` on the retimed timeline, or null if in a gap. */
export function findSegmentAtTime(
  segments: readonly EditableSegment[],
  timeMs: number,
  spanEdits: readonly TimelineSpanEdit[] = [],
): EditableSegment | null {
  for (const segment of segments) {
    const projected = projectSegmentSpan(segment, spanEdits);
    if (timeMs >= projected.start && timeMs <= projected.end) {
      return segment;
    }
  }
  return null;
}

/**
 * Convert edited segments into a CaptionTrack on the retimed clock, shifting
 * untouched word timings alongside any variable-length audio replacements and
 * dropping stale word timings on edited or replaced cues.
 */
export function buildUpdatedCaptionTrack(
  baseTrack: CaptionTrack | undefined,
  segments: readonly EditableSegment[],
  fallbackLanguage: string,
  spanEdits: readonly TimelineSpanEdit[] = [],
): CaptionTrack {
  const cues: CaptionCue[] = [...segments]
    .sort((a, b) => a.start - b.start)
    .filter((segment) => segment.text.trim().length > 0)
    .map((segment) => {
      const unchanged =
        !segment.isNew &&
        segment.replacement === null &&
        segment.text === segment.originalText &&
        segment.start === segment.originalStart &&
        segment.end === segment.originalEnd;
      const start = mapTimeThroughSpanEdits(segment.start, spanEdits);
      const end = mapTimeThroughSpanEdits(segment.end, spanEdits);
      const words =
        unchanged && segment.words
          ? segment.words.map((word) => ({
              ...word,
              start: mapTimeThroughSpanEdits(word.start, spanEdits),
              end: mapTimeThroughSpanEdits(word.end, spanEdits),
            }))
          : undefined;
      return {
        start,
        end,
        text: segment.text.trim(),
        ...(words ? { words } : {}),
      };
    });

  if (baseTrack) {
    return {
      ...baseTrack,
      cues,
    };
  }

  return createCaptionTrack({
    id: `edited-${fallbackLanguage}-${Date.now()}`,
    language: fallbackLanguage,
    cues,
    isDefault: true,
  });
}

/**
 * Replace the edited track inside `existingTracks` in-place (retiming any other
 * tracks through `spanEdits` so multi-language subtitles stay in sync), or
 * append if newly created.
 */
export function mergeUpdatedCaptionTracks(
  existingTracks: readonly CaptionTrack[] | undefined,
  updatedTrack: CaptionTrack,
  spanEdits: readonly TimelineSpanEdit[] = [],
): CaptionTrack[] {
  const retimedOthers = retimeCaptionTracks(existingTracks, spanEdits) ?? [];
  const index = retimedOthers.findIndex((track) => track.id === updatedTrack.id);
  if (index === -1) {
    return [...retimedOthers, updatedTrack];
  }
  return retimedOthers.map((track, at) => (at === index ? updatedTrack : track));
}
