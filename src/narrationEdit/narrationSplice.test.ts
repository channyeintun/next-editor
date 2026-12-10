// @vitest-environment node
import { describe, expect, it } from "vite-plus/test";
import {
  createSilentSamples,
  matchClipLoudness,
  NARRATION_EDIT_SAMPLE_RATE,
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
  it("splices a shorter clip at its natural length and shrinks total audio duration", () => {
    const sr = NARRATION_EDIT_SAMPLE_RATE;
    const base = makeSine(4000, sr, 0.2, 220);
    const shorter = makeSine(600, sr, 0.2, 660);

    const { samples: spliced, durationMs } = spliceReplacementsIntoSamples(base, sr, [
      { startMs: 1000, endMs: 2000, samples: shorter },
    ]);

    // 4000ms - 1000ms + 600ms = 3600ms.
    expect(durationMs).toBeCloseTo(3600, 1);
    expect(spliced.length).toBe(Math.round(3.6 * sr));

    // Prefix well before splice is untouched.
    expect(spliced[1000]).toBeCloseTo(base[1000], 6);
    // Tail after splice moved earlier by 400ms (2.6s in spliced == 3.0s in base).
    expect(spliced[Math.round(2.6 * sr)]).toBeCloseTo(base[Math.round(3.0 * sr)], 6);
  });

  it("splices a longer clip at its natural length and expands total audio duration", () => {
    const sr = NARRATION_EDIT_SAMPLE_RATE;
    const base = makeSine(4000, sr, 0.2, 220);
    const longer = makeSine(1600, sr, 0.2, 660);

    const { samples: spliced, durationMs } = spliceReplacementsIntoSamples(base, sr, [
      { startMs: 1000, endMs: 2000, samples: longer },
    ]);

    // 4000ms - 1000ms + 1600ms = 4600ms.
    expect(durationMs).toBeCloseTo(4600, 1);
    expect(spliced.length).toBe(Math.round(4.6 * sr));

    // Middle of the longer replacement clip has audible energy.
    let clipPeak = 0;
    for (let i = Math.round(1.2 * sr); i < Math.round(2.4 * sr); i++) {
      clipPeak = Math.max(clipPeak, Math.abs(spliced[i]));
    }
    expect(clipPeak).toBeGreaterThan(0.05);

    // Tail after splice moved later by 600ms (3.6s in spliced == 3.0s in base).
    expect(spliced[Math.round(3.6 * sr)]).toBeCloseTo(base[Math.round(3.0 * sr)], 6);
  });

  it("splices multiple variable-length clips in one pass", () => {
    const sr = NARRATION_EDIT_SAMPLE_RATE;
    const base = makeSine(5000, sr, 0.2, 220);
    const clipA = makeSine(1500, sr, 0.2, 500); // +500ms on [500, 1500]
    const clipB = makeSine(400, sr, 0.2, 700); // -600ms on [3000, 4000]

    const { durationMs } = spliceReplacementsIntoSamples(base, sr, [
      { startMs: 3000, endMs: 4000, samples: clipB },
      { startMs: 500, endMs: 1500, samples: clipA },
    ]);

    // 5000 + 500 - 600 = 4900ms.
    expect(durationMs).toBeCloseTo(4900, 1);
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
