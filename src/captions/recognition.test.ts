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
}));
vi.mock("../speech/tinyasr/client", () => ({ transcribeWithTinyAsr: mocks.tiny }));
vi.mock("./whisper/client", () => ({ transcribeWithWhisperWorker: mocks.whisper }));
vi.mock("../core/src/utils/audioDecode", () => ({
  decodeAudioBlob: async () => ({
    numberOfChannels: 1,
    getChannelData: () => new Float32Array(32000),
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
    expect(result.cues[0].words).toEqual([{ start: 100, end: 1100, text: "Hello" }]);
  });

  it("honors an explicit TinyASR language", async () => {
    await generateCaptions(recording, new Blob(), { recognizer: "my" });
    expect(mocks.tiny).toHaveBeenCalledWith(
      expect.any(Float32Array),
      expect.objectContaining({ language: "my" }),
    );
  });

  it("only starts Whisper when selected", async () => {
    const result = await generateCaptions(recording, new Blob(), { recognizer: "whisper" });
    expect(mocks.tiny).not.toHaveBeenCalled();
    expect(result.cues).toEqual([{ start: 1100, end: 2100, text: "Bonjour" }]);
  });
});
