import type { CaptionCue, CaptionTrack, CaptionWord } from "../core/src";
import { createCaptionTrack } from "../captions/captionTracks";
import { checkClipFit, type ClipFitResult } from "./narrationSplice";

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
}

export interface EditableSegment {
  id: string;
  start: number;
  end: number;
  text: string;
  originalStart: number;
  originalEnd: number;
  originalText: string;
  /** Word-level timings kept only while the segment's text, span, and audio are unchanged. */
  words?: CaptionWord[];
  /** True for segments added by the author (e.g. on a lesson without existing captions). */
  isNew?: boolean;
  /** Pending replacement audio clip for this segment. */
  replacement: ReplacementAudio | null;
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

/**
 * Allowed `[minStart, maxEnd]` range for adjusting a segment without overlapping
 * neighboring segments or exceeding `[0, durationMs]`.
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
 * Create a new non-overlapping manual segment inside `[0, durationMs]` (used
 * for lessons without captions or to add a narration part in a gap).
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

/** Check whether a segment's staged replacement audio fits its exact `[start, end]` slot. */
export function segmentClipFit(segment: EditableSegment): ClipFitResult | null {
  if (!segment.replacement) return null;
  return checkClipFit(
    segment.replacement.samples.length,
    segment.end - segment.start,
    segment.replacement.sampleRate,
  );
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

/** Find the segment active at playback `timeMs`, or null if in a gap. */
export function findSegmentAtTime(
  segments: readonly EditableSegment[],
  timeMs: number,
): EditableSegment | null {
  for (const segment of segments) {
    if (timeMs >= segment.start && timeMs <= segment.end) {
      return segment;
    }
  }
  return null;
}

/** Convert edited segments into a CaptionTrack, dropping stale word timings on changed cues. */
export function buildUpdatedCaptionTrack(
  baseTrack: CaptionTrack | undefined,
  segments: readonly EditableSegment[],
  fallbackLanguage: string,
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
      return {
        start: segment.start,
        end: segment.end,
        text: segment.text.trim(),
        ...(unchanged && segment.words ? { words: segment.words } : {}),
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

/** Replace the edited track inside `existingTracks` in-place, or append if newly created. */
export function mergeUpdatedCaptionTracks(
  existingTracks: readonly CaptionTrack[] | undefined,
  updatedTrack: CaptionTrack,
): CaptionTrack[] {
  const tracks = existingTracks ?? [];
  const index = tracks.findIndex((track) => track.id === updatedTrack.id);
  if (index === -1) {
    return [...tracks, updatedTrack];
  }
  return tracks.map((track, at) => (at === index ? updatedTrack : track));
}
