import type { RecordingTrackMeta } from "./types";
import type { MediaSpan } from "./utils/mediaSpans";

/**
 * A half-open interval on the lesson clock, in milliseconds. Cuts and narration
 * edits can leave multiple intervals pointing at different parts of one video.
 * Only timing and the sibling filename cross the .ne boundary.
 */
export interface ScreenClip extends MediaSpan {
  file?: string;
  blob?: Blob;
  url?: string;
  /** Where this interval starts within the source video. */
  offsetMs?: number;
  /** Source milliseconds per lesson millisecond after a narration edit. */
  rate?: number;
}

export function screenClipAt(clips: readonly ScreenClip[] | undefined, time: number) {
  if (!clips?.length) return undefined;
  let low = 0;
  let high = clips.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (clips[mid].start <= time) low = mid + 1;
    else high = mid;
  }
  const clip = clips[low - 1];
  return clip && time < clip.end ? clip : undefined;
}

export function screenTrackMetadata(clips: readonly ScreenClip[]): RecordingTrackMeta {
  return {
    id: "screen",
    kind: "screen",
    startOffsetMs: clips[0].start,
    durationMs: clips.reduce((sum, clip) => sum + clip.end - clip.start, 0),
  };
}

/** Keep the screen track's duration equal to time on screen, excluding the gaps. */
export function withScreenTrack(
  tracks: RecordingTrackMeta[] | undefined,
  clips: readonly ScreenClip[] | undefined,
): RecordingTrackMeta[] | undefined {
  if (!tracks) return undefined;
  const others = tracks.filter((track) => track.kind !== "screen");
  return clips?.length ? [...others, screenTrackMetadata(clips)] : others;
}

/**
 * Split at each edit boundary so a seek always lands on the original frame.
 * Retakes remove the span entirely. A finished lesson's cuts leave a tiny
 * window on the editor clock, and narration replacements scale the span.
 */
export function editScreenClips(
  clips: readonly ScreenClip[] | undefined,
  spans: readonly MediaSpan[],
  {
    duration,
    mapTime,
    keepInside = false,
  }: {
    duration: number;
    mapTime?: (time: number) => number;
    /** Narration edits change the speed within a span. Cuts discard it. */
    keepInside?: boolean;
  },
): ScreenClip[] | undefined {
  if (!clips?.length) return undefined;
  const output: ScreenClip[] = [];
  for (const clip of clips) {
    let cursor = clip.start;
    let removed = 0;
    const keep = (until: number) => {
      if (until <= cursor) return;
      const start = mapTime ? mapTime(cursor) : cursor - removed;
      const end = mapTime ? mapTime(until) : until - removed;
      if (end > start && start < duration) {
        const offsetMs = (clip.offsetMs ?? 0) + (cursor - clip.start) * (clip.rate ?? 1);
        const rate = ((until - cursor) * (clip.rate ?? 1)) / (end - start);
        output.push({
          ...clip,
          start,
          // The external narration's end event may arrive after the actual end.
          end: Math.min(end, duration),
          ...(offsetMs ? { offsetMs } : {}),
          ...(rate !== 1 || clip.rate ? { rate } : {}),
        });
      }
      cursor = until;
    };
    for (const span of spans) {
      if (span.start >= clip.end) break;
      keep(span.start);
      if (keepInside) keep(Math.min(clip.end, span.end));
      else cursor = Math.max(cursor, span.end);
      removed += span.end - span.start;
      if (cursor >= clip.end) break;
    }
    keep(clip.end);
  }
  return output.length ? output : undefined;
}
