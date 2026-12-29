import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { Recording } from "../core/src/types";
import { generateCaptions } from "./generateCaptions";

const mocks = vi.hoisted(() => ({
  tiny: vi.fn<typeof import("../speech/tinyasr/client").transcribeWithTinyAsr>(async () => ({
    language: "en",
    words: [{ start: 0, end: 1, text: "Hello" }],
  })),
  whisper: vi.fn<typeof import("./whisper/client").transcribeWithWhisperWorker>(async () => ({
    language: "fr",
    segments: [{ start: 1, end: 2, text: "Bonjour" }],
  })),
  raj: vi.fn<typeof import("../studio/tts/raj/server").transcribeRajSegments>(async () => ({
    language: "my",
    segments: [{ start: 1, end: 5, text: "မင်္ဂလာပါ။" }],
  })),
}));
vi.mock("../speech/tinyasr/client", () => ({ transcribeWithTinyAsr: mocks.tiny }));
vi.mock("./whisper/client", () => ({ transcribeWithWhisperWorker: mocks.whisper }));
vi.mock("../studio/tts/raj/server", () => ({ transcribeRajSegments: mocks.raj }));
vi.mock("../core/src/utils/audioDecode", () => ({
  decodeAudioBlob: async () => ({
    numberOfChannels: 1,
    length: 32000,
    getChannelData: () => new Float32Array(32000).fill(0.25),
  }),
}));

const recording = { duration: 4000, audioStartOffsetMs: 100 } as Recording;

beforeEach(() => vi.clearAllMocks());

describe("caption recognition", () => {
  it("defaults to TinyASR with automatic language detection and timed words", async () => {
    const result = await generateCaptions(recording, new Blob());
    expect(mocks.tiny).toHaveBeenCalledWith(
      expect.any(Float32Array),
      expect.objectContaining({ language: undefined }),
    );
    expect(mocks.whisper).not.toHaveBeenCalled();
    expect(mocks.raj).not.toHaveBeenCalled();
    expect(result.cues[0].words).toEqual([{ start: 100, end: 1100, text: "Hello" }]);
  });

  it("honors an explicit TinyASR language", async () => {
    await generateCaptions(recording, new Blob(), { recognizer: "my" });
    expect(mocks.tiny).toHaveBeenCalledWith(
      expect.any(Float32Array),
      expect.objectContaining({ language: "my" }),
    );
  });

  it("pads TinyASR with silence without extending captions past the narration", async () => {
    mocks.tiny.mockResolvedValueOnce({
      language: "en",
      words: [{ start: 1, end: 2.4, text: "Last" }],
    });
    const result = await generateCaptions(recording, new Blob());
    const samples = mocks.tiny.mock.calls[0][0];
    expect(samples.length).toBe(48000);
    expect(samples[31999]).toBe(0.25);
    expect(samples[32000]).toBe(0);
    expect(result.cues[0]).toMatchObject({ start: 1100, end: 2100 });
  });

  it("only starts Whisper when selected", async () => {
    const result = await generateCaptions(recording, new Blob(), { recognizer: "whisper" });
    expect(mocks.tiny).not.toHaveBeenCalled();
    expect(result.cues).toEqual([{ start: 1100, end: 2100, text: "Bonjour" }]);
  });

  it("puts Raj segments on the recording clock and clips them at the lesson end", async () => {
    const { signal } = new AbortController();
    const result = await generateCaptions(recording, new Blob(), { recognizer: "raj", signal });
    expect(mocks.tiny).not.toHaveBeenCalled();
    expect(mocks.whisper).not.toHaveBeenCalled();
    expect(mocks.raj).toHaveBeenCalledWith(
      expect.any(Float32Array),
      expect.objectContaining({ signal }),
    );
    expect(result).toEqual({
      language: "my",
      cues: [{ start: 1100, end: 4000, text: "မင်္ဂလာပါ။" }],
    });
  });
});
