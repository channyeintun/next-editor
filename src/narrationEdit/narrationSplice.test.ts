// @vitest-environment node
import { describe, expect, it } from "vite-plus/test";
import {
  checkClipFit,
  createSilentSamples,
  matchClipLoudness,
  NARRATION_EDIT_SAMPLE_RATE,
  SegmentOverflowError,
  spliceReplacementsIntoSamples,
} from "./narrationSplice";
import { measureIntegratedLoudness } from "../studio/tts/loudness";

function makeSine(
  durationMs: number,
  sampleRate: number,
  amplitude = 0.25,
  hz = 440,
): Float32Array<ArrayBuffer> {
  const length = Math.round((durationMs / 1000) * sampleRate);
  const samples = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    samples[i] = amplitude * Math.sin((2 * Math.PI * hz * i) / sampleRate);
  }
  return samples;
}

describe("narrationSplice", () => {
  it("reports fits with silence padding when clip is shorter than or equal to slot", () => {
    const exact = checkClipFit(24_000, 1000, 24_000);
    expect(exact).toEqual({
      fits: true,
      clipDurationMs: 1000,
      slotDurationMs: 1000,
      padMs: 0,
    });

    const shorter = checkClipFit(18_000, 1000, 24_000);
    expect(shorter).toEqual({
      fits: true,
      clipDurationMs: 750,
      slotDurationMs: 1000,
      padMs: 250,
    });
  });

  it("reports overflow when clip is longer than slot", () => {
    const longer = checkClipFit(28_800, 1000, 24_000);
    expect(longer).toEqual({
      fits: false,
      clipDurationMs: 1200,
      slotDurationMs: 1000,
      overflowMs: 200,
    });
  });

  it("splices a shorter clip into its slot while keeping exact total length and padding tail silence", () => {
    const sr = NARRATION_EDIT_SAMPLE_RATE;
    const base = makeSine(4000, sr, 0.2, 220);
    const clip = makeSine(600, sr, 0.2, 660);

    const spliced = spliceReplacementsIntoSamples(base, sr, [
      { startMs: 1000, endMs: 2000, samples: clip },
    ]);

    // Total length is strictly identical to original.
    expect(spliced.length).toBe(base.length);

    // Region before the splice (well before the 8 ms fade) is untouched.
    expect(spliced[1000]).toBeCloseTo(base[1000], 6);

    // Region after the splice (well past the 8 ms fade) is untouched.
    expect(spliced[sr * 3]).toBeCloseTo(base[sr * 3], 6);

    // Middle of the replacement clip has audible energy.
    let clipPeak = 0;
    for (let i = Math.round(sr * 1.1); i < Math.round(sr * 1.5); i++) {
      clipPeak = Math.max(clipPeak, Math.abs(spliced[i]));
    }
    expect(clipPeak).toBeGreaterThan(0.05);

    // Trailing padded region inside [1600ms, 2000ms) is pure silence.
    let padPeak = 0;
    for (let i = Math.round(sr * 1.65); i < Math.round(sr * 1.98); i++) {
      padPeak = Math.max(padPeak, Math.abs(spliced[i]));
    }
    expect(padPeak).toBe(0);
  });

  it("rejects clips longer than their slot with SegmentOverflowError", () => {
    const sr = NARRATION_EDIT_SAMPLE_RATE;
    const base = makeSine(4000, sr, 0.2, 220);
    const tooLong = makeSine(1200, sr, 0.2, 660);

    expect(() =>
      spliceReplacementsIntoSamples(base, sr, [{ startMs: 1000, endMs: 2000, samples: tooLong }]),
    ).toThrow(SegmentOverflowError);
  });

  it("matches clip loudness toward the surrounding narration without clipping", () => {
    const sr = NARRATION_EDIT_SAMPLE_RATE;
    const target = makeSine(1000, sr, 0.25, 440);
    const quiet = makeSine(1000, sr, 0.08, 440);

    const targetLufs = measureIntegratedLoudness(target, sr);
    expect(targetLufs).not.toBeNull();

    const leveled = matchClipLoudness(quiet, targetLufs, sr);
    const leveledLufs = measureIntegratedLoudness(leveled, sr);
    expect(leveledLufs).not.toBeNull();
    expect(Math.abs(leveledLufs! - targetLufs!)).toBeLessThan(0.5);

    let maxPeak = 0;
    for (let i = 0; i < leveled.length; i++) {
      maxPeak = Math.max(maxPeak, Math.abs(leveled[i]));
    }
    expect(maxPeak).toBeLessThanOrEqual(1);
  });

  it("creates silent buffers of exact requested duration", () => {
    const silent = createSilentSamples(2500, 24_000);
    expect(silent.length).toBe(60_000);
    expect(silent.every((sample) => sample === 0)).toBe(true);
  });
});
