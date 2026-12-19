import { describe, expect, it } from "vite-plus/test";
import {
  assessHowardChunkAttempt,
  joinHowardChunks,
  pickBetterHowardAttempt,
  processHowardChunkPcm,
} from "./audio";

const RATE = 24_000;
const MS = RATE / 1_000;

function tone(durationMs: number, amplitude = 8_000): Int16Array {
  const pcm = new Int16Array(Math.round(durationMs * MS));
  for (let i = 0; i < pcm.length; i += 1) {
    const sample = Math.round(amplitude * Math.sin((2 * Math.PI * 220 * i) / RATE));
    pcm[i] = Math.max(-32_767, Math.min(32_767, sample));
  }
  return pcm;
}

function concat(...parts: Int16Array[]): Int16Array {
  const out = new Int16Array(parts.reduce((sum, p) => sum + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

describe("processHowardChunkPcm", () => {
  it("returns null for empty or silent audio", () => {
    expect(processHowardChunkPcm(new Int16Array(0), RATE)).toBeNull();
    expect(processHowardChunkPcm(new Int16Array(RATE), RATE)).toBeNull();
  });

  it("trims outer silence while ignoring an isolated single-sample codec click", () => {
    const lead = new Int16Array(1_000 * MS);
    lead[50] = 20_000; // Single-sample pop that would defeat peak-only trimming.
    const body = tone(500);
    const tail = new Int16Array(1_200 * MS);
    const processed = processHowardChunkPcm(concat(lead, body, tail), RATE);

    expect(processed).not.toBeNull();
    // 500 ms speech + 30 ms head pad + 60 ms tail pad = 590 ms.
    expect(processed!.length).toBeGreaterThanOrEqual(570 * MS);
    expect(processed!.length).toBeLessThanOrEqual(610 * MS);
    // Edge fades bring endpoints to zero.
    expect(processed![0]).toBe(0);
    expect(Math.abs(processed![processed!.length - 1])).toBeLessThan(10);
  });

  it("compacts unnatural internal pauses longer than 450 ms down to 260 ms", () => {
    const raw = concat(tone(400), new Int16Array(2_000 * MS), tone(400));
    const processed = processHowardChunkPcm(raw, RATE);

    expect(processed).not.toBeNull();
    // 400 + 260 + 400 = 1,060 ms (plus at most one partial 10 ms frame rounding).
    const durationMs = (processed!.length / RATE) * 1_000;
    expect(durationMs).toBeGreaterThanOrEqual(1_040);
    expect(durationMs).toBeLessThanOrEqual(1_090);
  });

  it("compacts unnatural internal pauses even when an isolated codec pop sits in the middle", () => {
    const silence = new Int16Array(2_000 * MS);
    // 10 ms codec pop dead center inside 2 seconds of silence.
    silence.set(tone(10, 14_000), 1_000 * MS);
    const raw = concat(tone(400), silence, tone(400));
    const processed = processHowardChunkPcm(raw, RATE);

    expect(processed).not.toBeNull();
    const durationMs = (processed!.length / RATE) * 1_000;
    expect(durationMs).toBeGreaterThanOrEqual(1_040);
    expect(durationMs).toBeLessThanOrEqual(1_090);
  });

  it("leaves natural internal pauses up to 450 ms untouched", () => {
    const raw = concat(tone(400), new Int16Array(300 * MS), tone(400));
    const processed = processHowardChunkPcm(raw, RATE);

    expect(processed).not.toBeNull();
    expect(processed!.length).toBe(raw.length);
  });

  it("handles ultra-short bursts safely without attenuating them to silence", () => {
    const processed = processHowardChunkPcm(tone(4, 12_000), RATE);
    expect(processed).not.toBeNull();
    expect(processed!.some((s) => Math.abs(s) > 1_000)).toBe(true);
  });
});

describe("assessHowardChunkAttempt", () => {
  it("classifies healthy, capped, clipped, truncated, and overlong takes", () => {
    expect(assessHowardChunkAttempt(tone(2_500), RATE, false, 15).defect).toBe("ok");
    expect(assessHowardChunkAttempt(tone(2_500), RATE, true, 15).defect).toBe("frame-cap");
    expect(assessHowardChunkAttempt(tone(1_000, 45_000), RATE, false, 15).defect).toBe("clipped");
    expect(assessHowardChunkAttempt(tone(300), RATE, false, 15).defect).toBe("too-short");
    expect(assessHowardChunkAttempt(tone(8_000), RATE, false, 15).defect).toBe("too-long");
  });

  it("does not flag very short utterances below the syllable gate as truncated", () => {
    expect(assessHowardChunkAttempt(tone(150), RATE, false, 3).defect).toBe("ok");
  });
});

describe("pickBetterHowardAttempt", () => {
  it("prefers healthier defect classes and breaks ties by expected duration", () => {
    const capped = assessHowardChunkAttempt(tone(5_000), RATE, true, 15);
    const clipped = assessHowardChunkAttempt(tone(2_500, 45_000), RATE, false, 15);
    const tooShort = assessHowardChunkAttempt(tone(400), RATE, false, 15);
    const tooLongA = assessHowardChunkAttempt(tone(9_500), RATE, false, 15);
    const tooLongB = assessHowardChunkAttempt(tone(7_800), RATE, false, 15);

    expect(pickBetterHowardAttempt(capped, clipped)).toBe(clipped);
    expect(pickBetterHowardAttempt(clipped, tooShort)).toBe(tooShort);
    expect(pickBetterHowardAttempt(tooShort, tooLongA)).toBe(tooLongA);
    expect(pickBetterHowardAttempt(tooLongA, tooLongB)).toBe(tooLongB);

    const mismatchHigh = {
      ...assessHowardChunkAttempt(tone(2_500), RATE, false, 15),
      defect: "transcript-mismatch" as const,
      verification: {
        passed: false,
        cer: 0.72,
        editDistance: 18,
        expectedLength: 25,
        transcript: "wrong",
      },
    };
    const mismatchLow = {
      ...assessHowardChunkAttempt(tone(2_900), RATE, false, 15),
      defect: "transcript-mismatch" as const,
      verification: {
        passed: false,
        cer: 0.41,
        editDistance: 10,
        expectedLength: 25,
        transcript: "closer",
      },
    };
    expect(pickBetterHowardAttempt(clipped, mismatchHigh)).toBe(mismatchHigh);
    expect(pickBetterHowardAttempt(mismatchHigh, tooShort)).toBe(tooShort);
    expect(pickBetterHowardAttempt(mismatchHigh, mismatchLow)).toBe(mismatchLow);
  });
});

describe("joinHowardChunks", () => {
  it("inserts exact silence gaps between chunks and none after the last chunk", () => {
    const a = new Int16Array([100, 200]);
    const b = new Int16Array([300, 400]);
    const joined = joinHowardChunks(
      [
        { pcm: a, gapAfterMs: 150 },
        { pcm: b, gapAfterMs: 500 },
      ],
      RATE,
    );

    expect(joined.length).toBe(2 + 150 * MS + 2);
    expect(Array.from(joined.slice(0, 2))).toEqual([100, 200]);
    expect(joined.slice(2, 2 + 150 * MS).every((s) => s === 0)).toBe(true);
    expect(Array.from(joined.slice(2 + 150 * MS))).toEqual([300, 400]);
  });
});
