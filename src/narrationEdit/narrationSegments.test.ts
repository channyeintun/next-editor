// @vitest-environment node
import { describe, expect, it } from "vite-plus/test";
import type { CaptionTrack } from "../core/src";
import {
  buildUpdatedCaptionTrack,
  createManualSegment,
  mergeUpdatedCaptionTracks,
  projectSegmentSpan,
  segmentBoundsLimits,
  segmentHasChanges,
  segmentNeedsResynth,
  segmentsFromTrack,
  spanEditsFromSegments,
  type ReplacementAudio,
} from "./narrationSegments";

function makeReplacement(
  durationMs: number,
  source: "tts" | "mic" = "tts",
  synthesizedText?: string,
): ReplacementAudio {
  const sampleRate = 24_000;
  const samples = new Float32Array(Math.round((durationMs / 1000) * sampleRate));
  return {
    samples,
    sampleRate,
    durationMs,
    previewBlob: new Blob([new Uint8Array(44)], { type: "audio/wav" }),
    source,
    synthesizedText,
  };
}

describe("narrationSegments", () => {
  const sampleTrack: CaptionTrack = {
    id: "en-main",
    language: "en",
    label: "English",
    default: true,
    cues: [
      {
        start: 1000,
        end: 3000,
        text: "Hello world",
        words: [
          { start: 1000, end: 1800, text: "Hello" },
          { start: 1900, end: 3000, text: "world" },
        ],
      },
      {
        start: 4000,
        end: 6000,
        text: "Second line",
        words: [
          { start: 4000, end: 5000, text: "Second" },
          { start: 5100, end: 6000, text: "line" },
        ],
      },
    ],
  };

  it("loads sorted editable segments and computes non-overlapping neighbor bounds", () => {
    const segments = segmentsFromTrack(sampleTrack);
    expect(segments).toHaveLength(2);
    expect(segments[0].text).toBe("Hello world");
    expect(segmentHasChanges(segments[0])).toBe(false);

    expect(segmentBoundsLimits(segments, segments[0].id, 10_000)).toEqual({
      minStart: 0,
      maxEnd: 4000,
    });
    expect(segmentBoundsLimits(segments, segments[1].id, 10_000)).toEqual({
      minStart: 3000,
      maxEnd: 10_000,
    });
  });

  it("creates manual segments in open gaps and rejects overlaps or too-short ranges", () => {
    const existing = segmentsFromTrack(sampleTrack);

    const tooShort = createManualSegment(3100, 3200, existing, 10_000);
    expect(tooShort.ok).toBe(false);

    const overlapping = createManualSegment(2500, 3500, existing, 10_000);
    expect(overlapping.ok).toBe(false);

    const valid = createManualSegment(3100, 3900, existing, 10_000);
    expect(valid.ok).toBe(true);
    if (!valid.ok) throw new Error("expected valid manual segment");
    expect(valid.segment.isNew).toBe(true);
    expect(valid.segment.start).toBe(3100);
    expect(valid.segment.end).toBe(3900);
    expect(segmentHasChanges(valid.segment)).toBe(true);
  });

  it("projects segment spans and shifts later cues and words when audio length changes", () => {
    const segments = segmentsFromTrack(sampleTrack);
    segments[0] = {
      ...segments[0],
      text: "Hello longer updated world",
      replacement: makeReplacement(2800, "tts", "Hello longer updated world"),
    };

    const edits = spanEditsFromSegments(segments);
    expect(edits).toEqual([{ oldStart: 1000, oldEnd: 3000, newDurationMs: 2800 }]);

    expect(projectSegmentSpan(segments[0], edits)).toEqual({
      start: 1000,
      end: 3800,
      durationMs: 2800,
      deltaMs: 800,
    });
    expect(projectSegmentSpan(segments[1], edits)).toEqual({
      start: 4800,
      end: 6800,
      durationMs: 2000,
      deltaMs: 0,
    });

    const updated = buildUpdatedCaptionTrack(sampleTrack, segments, "en", edits);
    expect(updated.cues[0]).toEqual({
      start: 1000,
      end: 3800,
      text: "Hello longer updated world",
    });
    // Untouched later cue keeps its words, shifted by +800ms.
    expect(updated.cues[1]).toEqual({
      start: 4800,
      end: 6800,
      text: "Second line",
      words: [
        { start: 4800, end: 5800, text: "Second" },
        { start: 5900, end: 6800, text: "line" },
      ],
    });
  });

  it("flags when script text changes after TTS synthesis", () => {
    const segments = segmentsFromTrack(sampleTrack);
    const edited = {
      ...segments[0],
      text: "Hello updated world",
      replacement: makeReplacement(2500, "tts", "Hello world"),
    };
    expect(segmentNeedsResynth(edited)).toBe(true);

    const mic = {
      ...segments[0],
      replacement: makeReplacement(2500, "mic"),
    };
    expect(segmentNeedsResynth(mic)).toBe(false);
  });

  it("creates a new default caption track for lessons without existing captions and merges tracks", () => {
    const manual = createManualSegment(500, 2500, [], 10_000);
    expect(manual.ok).toBe(true);
    if (!manual.ok) return;

    const updated = buildUpdatedCaptionTrack(
      undefined,
      [{ ...manual.segment, text: "First manual cue" }],
      "my",
    );
    expect(updated.language).toBe("my");
    expect(updated.default).toBe(true);
    expect(updated.cues).toEqual([{ start: 500, end: 2500, text: "First manual cue" }]);

    const merged = mergeUpdatedCaptionTracks([sampleTrack], updated);
    expect(merged).toHaveLength(2);
  });
});
