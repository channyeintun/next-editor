// @vitest-environment node
import { describe, expect, it } from "vite-plus/test";
import type { CaptionTrack } from "../core/src";
import {
  buildUpdatedCaptionTrack,
  createManualSegment,
  mergeUpdatedCaptionTracks,
  segmentBoundsLimits,
  segmentClipFit,
  segmentHasChanges,
  segmentNeedsResynth,
  segmentsFromTrack,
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
      { start: 4000, end: 6000, text: "Second line" },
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

  it("checks exact slot fit and flags when script changes after TTS synthesis", () => {
    const segments = segmentsFromTrack(sampleTrack);
    const seg = {
      ...segments[0],
      text: "Hello updated world",
      replacement: makeReplacement(1800, "tts", "Hello world"),
    };

    expect(segmentClipFit(seg)?.fits).toBe(true);
    expect(segmentNeedsResynth(seg)).toBe(true);

    const tooLong = {
      ...segments[0],
      replacement: makeReplacement(2500, "mic"),
    };
    expect(segmentClipFit(tooLong)?.fits).toBe(false);
    expect(segmentNeedsResynth(tooLong)).toBe(false);
  });

  it("preserves word timings on untouched cues and clears stale words on edited cues", () => {
    const segments = segmentsFromTrack(sampleTrack);
    segments[0] = { ...segments[0], text: "Hello updated world" };

    const updated = buildUpdatedCaptionTrack(sampleTrack, segments, "en");
    expect(updated.id).toBe("en-main");
    expect(updated.cues).toHaveLength(2);
    expect(updated.cues[0].text).toBe("Hello updated world");
    expect(updated.cues[0].words).toBeUndefined();
    expect(updated.cues[1].text).toBe("Second line");

    const merged = mergeUpdatedCaptionTracks([sampleTrack], updated);
    expect(merged).toHaveLength(1);
    expect(merged[0].cues[0].text).toBe("Hello updated world");
  });

  it("creates a new default caption track for lessons without existing captions", () => {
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
  });
});
