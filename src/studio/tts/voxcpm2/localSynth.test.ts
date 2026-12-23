import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { SavedCustomVoice } from "../customVoices";
import { localVoxCpm2ProfileOf } from "../profiles";
import { encodeWavPcm16 } from "../wav";
import {
  clearLocalVoxCpm2VoiceCache,
  localVoxCpm2SynthProvider,
  synthesizeLocalVoxCpm2Wav,
} from "./localSynth";
import { DEFAULT_VOXCPM2_OPTIONS } from "./options";

const voiceStore = vi.hoisted(() => ({
  getCustomVoice: vi.fn<(id: string) => Promise<SavedCustomVoice | null>>(),
}));

vi.mock("../customVoices", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../customVoices")>();
  return { ...actual, getCustomVoice: voiceStore.getCustomVoice };
});

const SAVED_VOICE: SavedCustomVoice = {
  id: "voice-local",
  name: "Local Narrator",
  createdAtIso: "2026-12-20T00:00:00.000Z",
  sampleRate: 24_000,
  samples: new Float32Array(24_000 * 6),
  sampleSha256: "b".repeat(64),
  transcript: "မင်္ဂလာပါ။",
};

const PROFILE = localVoxCpm2ProfileOf(SAVED_VOICE, "VoxCPM2-mps", {
  ...DEFAULT_VOXCPM2_OPTIONS,
  mode: "ultimate",
});

type FetchMock = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

function wavResponse(): Response {
  const wav = encodeWavPcm16(new Int16Array(4800), 48_000);
  return new Response(wav.slice().buffer, {
    status: 200,
    headers: { "Content-Type": "audio/wav" },
  });
}

beforeEach(() => {
  clearLocalVoxCpm2VoiceCache();
  localStorage.clear();
  voiceStore.getCustomVoice.mockReset().mockResolvedValue(SAVED_VOICE);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("localVoxCpm2SynthProvider", () => {
  it("verifies server model on preload, registers once, and supports deterministic seed retries", async () => {
    const fetchSpy = vi.fn<FetchMock>(async (url) => {
      const target = String(url);
      if (target.endsWith("/v1/models")) {
        return new Response(JSON.stringify({ data: [{ id: "VoxCPM2-mps" }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (target.endsWith("/v1/voices")) {
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return wavResponse();
    });
    vi.stubGlobal("fetch", fetchSpy);

    const provider = localVoxCpm2SynthProvider(PROFILE, 100);
    expect(provider.retryCachedOnVerificationMismatch).toBe(true);

    await provider.preload();
    await provider.synthesize("ပထမ");
    await provider.synthesizeAttempt!("ပထမ", 2);

    const ttsCalls = fetchSpy.mock.calls.filter(([url]) => String(url).endsWith("/v1/tts"));
    expect(ttsCalls).toHaveLength(2);
    expect(JSON.parse(String(ttsCalls[0][1]?.body)).seed).toBe(100);
    expect(JSON.parse(String(ttsCalls[1][1]?.body)).seed).toBe(102);
    const voiceCalls = fetchSpy.mock.calls.filter(([url]) => String(url).endsWith("/v1/voices"));
    expect(voiceCalls).toHaveLength(1);
  });

  it("re-registers voice automatically after a 409 server restart", async () => {
    let ttsAttempts = 0;
    const fetchSpy = vi.fn<FetchMock>(async (url) => {
      const target = String(url);
      if (target.endsWith("/v1/voices")) {
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      ttsAttempts += 1;
      if (ttsAttempts === 1) {
        return new Response(JSON.stringify({ detail: "voice not cached" }), {
          status: 409,
          headers: { "Content-Type": "application/json" },
        });
      }
      return wavResponse();
    });
    vi.stubGlobal("fetch", fetchSpy);

    await synthesizeLocalVoxCpm2Wav(PROFILE, "စမ်းသပ်", 7);

    const voiceCalls = fetchSpy.mock.calls.filter(([url]) => String(url).endsWith("/v1/voices"));
    expect(voiceCalls).toHaveLength(2);
    expect(ttsAttempts).toBe(2);
  });
});
