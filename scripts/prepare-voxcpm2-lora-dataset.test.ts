// @vitest-environment node
import { describe, expect, it } from "vite-plus/test";
import { encodeWavPcm16 } from "../src/studio/tts/wav";
import {
  formatJsonlManifest,
  inspectWavHeader,
  prepareLoraDatasetEntries,
} from "./prepare-voxcpm2-lora-dataset";

function wavBytes(seconds: number, sampleRate = 24_000): Uint8Array {
  return encodeWavPcm16(new Int16Array(Math.round(seconds * sampleRate)), sampleRate);
}

describe("prepare-voxcpm2-lora-dataset", () => {
  it("inspects PCM16 WAV headers and computes duration", () => {
    const info = inspectWavHeader(wavBytes(4, 48_000));
    expect(info).toEqual({
      channels: 1,
      sampleRate: 48_000,
      bitsPerSample: 16,
      durationSeconds: 4,
    });
  });

  it("emits valid VoxCPM2 JSONL and catches bad duration, sample rate, and Burmese lint errors", () => {
    const report = prepareLoraDatasetEntries(
      [
        {
          audioPath: "01.wav",
          wavBytes: wavBytes(5, 24_000),
          transcript: "မင်္ဂလာပါ။ ဒီနေ့ function အကြောင်း ပြောပါမယ်။",
        },
        {
          audioPath: "02-too-short.wav",
          wavBytes: wavBytes(0.5, 24_000),
          transcript: "တိုလွန်းတယ်။",
        },
        {
          audioPath: "03-low-rate.wav",
          wavBytes: wavBytes(4, 8_000),
          transcript: "အသံနိမ့်တယ်။",
        },
        {
          audioPath: "04-bad-burmese.wav",
          wavBytes: wavBytes(4, 24_000),
          transcript: "(tag) dev server ကို စနေပါပြီ။",
        },
      ],
      { locale: "my-MM", refAudio: "ref.wav" },
    );

    expect(report.entries).toHaveLength(2);
    expect(report.errors.some((msg) => msg.includes("02-too-short.wav"))).toBe(true);
    expect(report.errors.some((msg) => msg.includes("03-low-rate.wav"))).toBe(true);
    expect(report.errors.some((msg) => msg.includes("voice-control instruction"))).toBe(true);
    expect(report.errors.some((msg) => msg.includes('write "စ နေ"'))).toBe(true);
    expect(report.warnings.some((msg) => msg.includes("5–15 min"))).toBe(true);

    const jsonl = formatJsonlManifest([report.entries[0]]);
    expect(JSON.parse(jsonl.trim())).toEqual({
      audio: "01.wav",
      text: "မင်္ဂလာပါ။ ဒီနေ့ function အကြောင်း ပြောပါမယ်။",
      ref_audio: "ref.wav",
    });
  });
});
