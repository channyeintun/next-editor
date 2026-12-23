import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { SavedCustomVoice } from "./customVoices";
import { modalVoxCpm2BurmeseProfileOf, MODAL_VOXCPM2_BURMESE_PROFILE } from "./profiles";
import {
  synthesizeModalVoxCpm2BatchWavs,
  synthesizeModalVoxCpm2Wav,
  voxCpm2SynthProvider,
} from "./modalVoxCpm2Synth";
import { DEFAULT_VOXCPM2_OPTIONS } from "./voxcpm2/options";
import { decodeWavPcm16, encodeWavPcm16 } from "./wav";

const voiceStore = vi.hoisted(() => ({
  getCustomVoice: vi.fn<(id: string) => Promise<SavedCustomVoice | null>>(),
}));

vi.mock("./customVoices", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./customVoices")>();
  return { ...actual, getCustomVoice: voiceStore.getCustomVoice };
});

const SAVED_VOICE: SavedCustomVoice = {
  id: "voice-1",
  name: "Narrator",
  createdAtIso: "2026-07-27T00:00:00.000Z",
  sampleRate: 24_000,
  samples: new Float32Array(24_000 * 5),
  sampleSha256: "a".repeat(64),
};
const PROFILE = modalVoxCpm2BurmeseProfileOf(SAVED_VOICE);

type FetchMock = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

beforeEach(() => {
  voiceStore.getCustomVoice.mockReset().mockResolvedValue(SAVED_VOICE);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function wavResponse(): Response {
  return new Response(new Uint8Array([82, 73, 70, 70]).buffer, {
    status: 200,
    headers: { "Content-Type": "audio/wav" },
  });
}

describe("synthesizeModalVoxCpm2Wav", () => {
  it("calls only the same-origin Worker route and returns WAV bytes", async () => {
    const wav = new Uint8Array([82, 73, 70, 70]);
    const fetchSpy = vi.fn<
      (input: string | URL | Request, init?: RequestInit) => Promise<Response>
    >(async () => {
      return new Response(wav.slice().buffer, {
        status: 200,
        headers: { "Content-Type": "audio/wav" },
      });
    });
    vi.stubGlobal("fetch", fetchSpy);

    const result = await synthesizeModalVoxCpm2Wav(PROFILE, "မင်္ဂလာပါ။", 42);

    expect(result).toEqual(wav);
    expect(fetchSpy).toHaveBeenCalledOnce();
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe("/api/studio/tts/voxcpm2");
    expect(init).toMatchObject({ method: "POST", credentials: "same-origin" });
    const payload = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(payload.text).toBe("မင်္ဂလာပါ။");
    expect(payload.seed).toBe(42);
    expect(typeof payload.referenceAudioBase64).toBe("string");
    expect(atob(String(payload.referenceAudioBase64)).slice(0, 4)).toBe("RIFF");
  });

  it("requires a browser-local reference voice", async () => {
    await expect(
      synthesizeModalVoxCpm2Wav(MODAL_VOXCPM2_BURMESE_PROFILE, "စာသား", 1),
    ).rejects.toThrow("requires a recorded reference voice");
  });

  it("surfaces the Worker's safe error message without retrying", async () => {
    const fetchSpy = vi.fn<FetchMock>(async () => {
      return new Response(JSON.stringify({ error: "not enabled" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchSpy);

    await expect(synthesizeModalVoxCpm2Wav(PROFILE, "စာသား", 1)).rejects.toThrow(
      "VoxCPM2 narration: not enabled",
    );
    expect(fetchSpy).toHaveBeenCalledOnce();
  });

  it("retries a dropped connection with the same request", async () => {
    vi.useFakeTimers();
    const fetchSpy = vi
      .fn<FetchMock>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(wavResponse());
    vi.stubGlobal("fetch", fetchSpy);

    const result = synthesizeModalVoxCpm2Wav(PROFILE, "စာသား", 1);
    await vi.runAllTimersAsync();

    await expect(result).resolves.toEqual(new Uint8Array([82, 73, 70, 70]));
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(fetchSpy.mock.calls[1][1]?.body).toBe(fetchSpy.mock.calls[0][1]?.body);
  });

  it("gives up after three dropped connections", async () => {
    vi.useFakeTimers();
    const fetchSpy = vi.fn<FetchMock>(async () => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", fetchSpy);

    // Settle into a value first: a bare rejection would go unhandled while the
    // fake timers run the retry delays.
    const failure = synthesizeModalVoxCpm2Wav(PROFILE, "စာသား", 1).catch((error: unknown) => error);
    await vi.runAllTimersAsync();

    expect(((await failure) as Error).message).toBe(
      "VoxCPM2 narration: the connection failed 3 times (Failed to fetch)",
    );
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it("rejects a successful non-WAV response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response("not audio", {
          status: 200,
          headers: { "Content-Type": "text/plain" },
        });
      }),
    );

    await expect(synthesizeModalVoxCpm2Wav(PROFILE, "စာသား", 1)).rejects.toThrow("non-WAV");
  });

  // The Worker refuses longer text, so the page says how to fix it instead of
  // uploading the reference voice for a request that cannot succeed.
  it("refuses a dialog over the text limit without posting it", async () => {
    const fetchSpy = vi.fn<FetchMock>(async () => wavResponse());
    vi.stubGlobal("fetch", fetchSpy);

    await expect(synthesizeModalVoxCpm2Wav(PROFILE, "x".repeat(2001), 1)).rejects.toThrow(
      "VoxCPM2 narration: this dialog is 2001 characters long, and VoxCPM2 speaks at most 2000 per request — split it with a [[mark:…]]",
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("counts the limit after trimming, as the Worker does", async () => {
    const fetchSpy = vi.fn<FetchMock>(async () => wavResponse());
    vi.stubGlobal("fetch", fetchSpy);

    await synthesizeModalVoxCpm2Wav(PROFILE, `  ${"x".repeat(2000)}\n`, 1);

    expect(fetchSpy).toHaveBeenCalledOnce();
  });
});

describe("voxCpm2SynthProvider", () => {
  it("sends the script's seed and makes no request to preload", async () => {
    const fetchSpy = vi.fn<FetchMock>(async () => wavResponse());
    vi.stubGlobal("fetch", fetchSpy);

    const provider = voxCpm2SynthProvider(PROFILE, 42);

    expect(provider).toMatchObject({
      sampleRate: PROFILE.sampleRate,
      mimeType: PROFILE.mimeType,
      seed: 42,
    });
    await provider.preload();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect((await provider.synthesize("စာသား")).hitFrameCap).toBe(false);
    expect(fetchSpy).toHaveBeenCalledOnce();
    expect(JSON.parse(String(fetchSpy.mock.calls[0][1]?.body)).seed).toBe(42);
  });
});

describe("voxCpm2SynthProvider.prepareTake", () => {
  const RATE = 48_000;
  const ms = (n: number) => Math.round((n / 1000) * RATE);

  /** 500 ms of digital silence, then 800 ms of a full-scale-ish square wave. */
  function leadInTake(sampleRate = RATE): Uint8Array {
    const pcm = new Int16Array(ms(500) + ms(800));
    for (let i = ms(500); i < pcm.length; i++) {
      pcm[i] = i % 2 ? 12_345 : -12_345;
    }
    return encodeWavPcm16(pcm, sampleRate);
  }

  it("trims the lead-in to the 40 ms head pad and keeps every sample", () => {
    const raw = leadInTake();
    const { prepareTake } = voxCpm2SynthProvider(PROFILE, 1);

    const prepared = decodeWavPcm16(prepareTake(raw));

    expect(prepared.sampleRate).toBe(RATE);
    expect(prepared.pcm.length).toBe(ms(40) + ms(800));
    expect(prepared.pcm.subarray(0, ms(40)).every((sample) => sample === 0)).toBe(true);
    expect(prepared.pcm.subarray(ms(40))).toEqual(decodeWavPcm16(raw).pcm.subarray(ms(500)));
    // Idempotent: the Director prepares every cached take on every build.
    expect(prepareTake(prepareTake(raw))).toEqual(prepareTake(raw));
  });

  it("keeps the take's own rate, so a wrong-rate take still fails validation", () => {
    const { prepareTake } = voxCpm2SynthProvider(PROFILE, 1);
    expect(decodeWavPcm16(prepareTake(leadInTake(24_000))).sampleRate).toBe(24_000);
  });
});

describe("VoxCPM2 modes, leading-parentheses guard, and batching", () => {
  it("unwraps leading parentheses on classic v1 so spoken text is never parsed as a control tag", async () => {
    const fetchSpy = vi.fn<FetchMock>(async () => wavResponse());
    vi.stubGlobal("fetch", fetchSpy);

    await synthesizeModalVoxCpm2Wav(PROFILE, "(HTTP 524) error ဖြစ်ပါတယ်။", 42);
    const payload = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body)) as Record<string, unknown>;
    expect(payload.text).toBe("HTTP 524၊ error ဖြစ်ပါတယ်။");
    expect(Object.keys(payload).sort()).toEqual(["referenceAudioBase64", "seed", "text"]);
  });

  it("sends Ultimate Cloning promptText, hq quality, denoise, and loraId when configured", async () => {
    const voiceWithTranscript: SavedCustomVoice = {
      ...SAVED_VOICE,
      transcript: "မင်္ဂလာပါ။",
    };
    voiceStore.getCustomVoice.mockResolvedValue(voiceWithTranscript);
    const ultimateProfile = modalVoxCpm2BurmeseProfileOf(voiceWithTranscript, {
      ...DEFAULT_VOXCPM2_OPTIONS,
      mode: "ultimate",
      quality: "hq",
      denoiseReference: true,
      loraId: "burmese-dev-v1",
    });
    const fetchSpy = vi.fn<FetchMock>(async () => wavResponse());
    vi.stubGlobal("fetch", fetchSpy);

    await synthesizeModalVoxCpm2Wav(ultimateProfile, "စာသား", 7);

    const payload = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body)) as Record<string, unknown>;
    expect(payload).toMatchObject({
      text: "စာသား။",
      seed: 7,
      mode: "ultimate",
      promptText: "မင်္ဂလာပါ။",
      quality: "hq",
      denoise: true,
      loraId: "burmese-dev-v1",
    });
  });

  it("batches multiple dialogs via /api/studio/tts/voxcpm2/batch", async () => {
    const fetchSpy = vi.fn<FetchMock>(async () => {
      return new Response(JSON.stringify({ wavsBase64: [btoa("RIFF"), btoa("RIFF")] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchSpy);

    const wavs = await synthesizeModalVoxCpm2BatchWavs(PROFILE, ["တစ်။", "နှစ်။"], 42);
    expect(wavs).toHaveLength(2);
    expect(fetchSpy).toHaveBeenCalledOnce();
    expect(fetchSpy.mock.calls[0][0]).toBe("/api/studio/tts/voxcpm2/batch");
    const payload = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body)) as Record<string, unknown>;
    expect(payload.texts).toEqual(["တစ်။", "နှစ်။"]);
  });

  it("falls back to sequential single requests when /batch returns HTTP 404", async () => {
    const fetchSpy = vi
      .fn<FetchMock>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Not found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(wavResponse())
      .mockResolvedValueOnce(wavResponse());
    vi.stubGlobal("fetch", fetchSpy);

    const wavs = await synthesizeModalVoxCpm2BatchWavs(PROFILE, ["တစ်။", "နှစ်။"], 42);
    expect(wavs).toHaveLength(2);
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(fetchSpy.mock.calls[1][0]).toBe("/api/studio/tts/voxcpm2");
    expect(fetchSpy.mock.calls[2][0]).toBe("/api/studio/tts/voxcpm2");
  });
});
