import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { FakeIndexedDB } from "../../test/fakeIndexedDB";
import {
  clampVoiceSamples,
  deleteCustomVoice,
  isVoxCpm2ReferenceReady,
  listCustomVoices,
  MAX_SAMPLE_SECONDS,
  MIN_SAMPLE_SECONDS,
  normalizeVoiceTranscript,
  saveCustomVoice,
  updateCustomVoiceTranscript,
  VOICE_SAMPLE_RATE,
} from "./customVoices";
import { VOXCPM2_MAX_PROMPT_TEXT_CHARS } from "./voxcpm2Protocol";

describe("clampVoiceSamples", () => {
  it("rejects samples shorter than the minimum", () => {
    const tooShort = new Float32Array(VOICE_SAMPLE_RATE * MIN_SAMPLE_SECONDS - 1);
    expect(() => clampVoiceSamples(tooShort, VOICE_SAMPLE_RATE)).toThrow(/too short/);
  });

  it("passes in-range samples through untouched", () => {
    const fiveSeconds = new Float32Array(VOICE_SAMPLE_RATE * 5);
    expect(clampVoiceSamples(fiveSeconds, VOICE_SAMPLE_RATE)).toBe(fiveSeconds);
  });

  it("trims anything past the maximum to the cap", () => {
    const long = new Float32Array(VOICE_SAMPLE_RATE * (MAX_SAMPLE_SECONDS + 30));
    expect(clampVoiceSamples(long, VOICE_SAMPLE_RATE)).toHaveLength(
      VOICE_SAMPLE_RATE * MAX_SAMPLE_SECONDS,
    );
  });
});

describe("VoxCPM2 reference length", () => {
  const seconds = (duration: number) => new Float32Array(Math.round(VOICE_SAMPLE_RATE * duration));
  const reference = (duration: number) => ({
    samples: seconds(duration),
    sampleRate: VOICE_SAMPLE_RATE,
  });

  it("accepts 5–20 s of reference speech, inclusive", () => {
    expect(isVoxCpm2ReferenceReady(reference(4.9))).toBe(false);
    expect(isVoxCpm2ReferenceReady(reference(5))).toBe(true);
    expect(isVoxCpm2ReferenceReady(reference(20))).toBe(true);
    expect(isVoxCpm2ReferenceReady(reference(20.1))).toBe(false);
  });
});

describe("custom voice store", () => {
  let fake: FakeIndexedDB;
  const samples = () => new Float32Array(VOICE_SAMPLE_RATE * MIN_SAMPLE_SECONDS);

  beforeEach(() => {
    fake = new FakeIndexedDB();
    vi.stubGlobal("indexedDB", fake.indexedDB);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("saves, lists and deletes a voice", async () => {
    const voice = await saveCustomVoice("  Narrator  ", samples());
    expect(voice.name).toBe("Narrator");
    await expect(listCustomVoices()).resolves.toEqual([
      expect.objectContaining({ id: voice.id, name: "Narrator" }),
    ]);

    await deleteCustomVoice(voice.id);
    await expect(listCustomVoices()).resolves.toEqual([]);
  });

  // A commit that runs over quota fires only `abort`, never `error`: waiting for
  // `error` left the save pending forever.
  it("rejects when the save aborts at commit", async () => {
    const quota = new DOMException("The quota has been exceeded", "QuotaExceededError");
    fake.failNextCommit(quota);

    await expect(saveCustomVoice("Narrator", samples())).rejects.toBe(quota);
  });

  it("rejects when the delete aborts at commit", async () => {
    const voice = await saveCustomVoice("Narrator", samples());
    const quota = new DOMException("The quota has been exceeded", "QuotaExceededError");
    fake.failNextCommit(quota);

    await expect(deleteCustomVoice(voice.id)).rejects.toBe(quota);
  });

  it("saves, updates, and clears optional transcripts with SHA-256 hashes", async () => {
    const saved = await saveCustomVoice("Narrator", samples(), "  မင်္ဂလာပါ။   စမ်းသပ်ပါတယ်။ ");
    expect(saved.transcript).toBe("မင်္ဂလာပါ။ စမ်းသပ်ပါတယ်။");
    expect(saved.transcriptSha256).toMatch(/^[0-9a-f]{64}$/);

    const updated = await updateCustomVoiceTranscript(saved.id, "New transcript.");
    expect(updated.transcript).toBe("New transcript.");
    expect(updated.transcriptSha256).not.toBe(saved.transcriptSha256);

    const cleared = await updateCustomVoiceTranscript(saved.id, "   ");
    expect("transcript" in cleared).toBe(false);
    expect("transcriptSha256" in cleared).toBe(false);
  });

  it("rejects transcripts over the VoxCPM2 prompt text limit", () => {
    expect(() => normalizeVoiceTranscript("a".repeat(VOXCPM2_MAX_PROMPT_TEXT_CHARS + 1))).toThrow(
      /500 characters or fewer/,
    );
  });
});
