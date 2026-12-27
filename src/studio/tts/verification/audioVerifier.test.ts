import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { DialogSynthProvider } from "../synthProvider";
import { encodeWavPcm16 } from "../wav";
import {
  audioVerifierOf,
  createRajAudioVerifier,
  wrapProviderWithVerifier,
  type DialogAudioVerifier,
} from "./audioVerifier";
import { RAJ_DEFAULT_SERVER_URL } from "../raj/protocol";
import { RAJ_SERVER_NOT_REPORTED } from "../raj/server";
import { formatMismatchWarning, verifyTranscript } from "./verify";

const batch = vi.hoisted(() => ({
  preload: vi.fn<() => Promise<void>>(),
  transcribe: vi.fn<(samples: Float32Array) => Promise<string>>(),
}));
vi.mock("../../../speech/tinyasr/client", () => ({ tinyAsrBatch: () => batch }));

const RAJ_MODEL_ID = "Raj-0.6B-Q8_0.gguf";

function toneWav(seconds: number, sampleRate = 24_000): Uint8Array {
  const pcm = new Int16Array(Math.round(seconds * sampleRate));
  for (let i = 0; i < pcm.length; i += 1) {
    pcm[i] = Math.round(9_000 * Math.sin((2 * Math.PI * 260 * i) / sampleRate));
  }
  return encodeWavPcm16(pcm, sampleRate);
}

function fakeVerifier(transcripts: string[]): {
  verifier: DialogAudioVerifier;
  preload: ReturnType<typeof vi.fn<() => Promise<void>>>;
  verifyCalls: { expectedText: string; displayText?: string; sampleRate: number }[];
} {
  let index = 0;
  const preload = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  const verifyCalls: { expectedText: string; displayText?: string; sampleRate: number }[] = [];
  const verifier: DialogAudioVerifier = {
    verifierKey: `aungzaythant/Raj-0.6B@${RAJ_MODEL_ID}@v1`,
    preload,
    async verifyPcm(_pcm, sampleRate, expectedText, displayText) {
      verifyCalls.push({ expectedText, displayText, sampleRate });
      const heard = transcripts[index] ?? transcripts.at(-1) ?? "";
      index += 1;
      return verifyTranscript(expectedText, heard, displayText);
    },
    formatWarning: (result) => formatMismatchWarning(result, "Raj 0.6B"),
  };
  return { verifier, preload, verifyCalls };
}

describe("audioVerifierOf", () => {
  it("checks resampled takes in the lesson language and stamps the chosen engine", async () => {
    const settings = { engine: "tinyasr", enabled: true } as const;
    const verifier = audioVerifierOf(settings, "my-MM")!;
    expect(verifier.verifierKey).toContain("TinyASR");
    expect(verifier.verifierKey).not.toBe(audioVerifierOf(settings, "en")!.verifierKey);
    batch.transcribe.mockResolvedValueOnce("မင်္ဂလာပါ").mockResolvedValueOnce("");
    await verifier.preload();
    expect(batch.preload).toHaveBeenCalledOnce();
    const pcm = new Int16Array(24000);
    const result = await verifier.verifyPcm(pcm, 24000, "မင်္ဂလာပါ။");
    expect(batch.transcribe.mock.calls[0][0]).toHaveLength(16000);
    expect(result.passed).toBe(true);
    const mismatch = await verifier.verifyPcm(pcm, 24000, "မင်္ဂလာပါ။");
    expect(mismatch.passed).toBe(false);
    expect(verifier.formatWarning(mismatch)).toMatch(/^TinyASR transcript check/);
  });

  it("returns undefined while disabled and throws when enabled without a known Raj model", () => {
    expect(audioVerifierOf(undefined, "en")).toBeUndefined();
    expect(audioVerifierOf({ engine: "tinyasr", enabled: false }, "en")).toBeUndefined();
    expect(() =>
      audioVerifierOf({ engine: "raj", enabled: true, server: RAJ_SERVER_NOT_REPORTED }, "en"),
    ).toThrow(/Checking the Raj 0\.6B server/);

    const verifier = audioVerifierOf(
      {
        engine: "raj",
        enabled: true,
        server: { modelId: RAJ_MODEL_ID, reachable: true, reason: null },
      },
      "en",
    );
    expect(verifier?.verifierKey).toContain(RAJ_MODEL_ID);
  });
});

describe("createRajAudioVerifier", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("checks the local Raj model once on preload and rejects if the server switched models", async () => {
    const fetchMock = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockImplementation(
        async () =>
          new Response(
            JSON.stringify({
              data: [{ id: RAJ_MODEL_ID }],
              models: [{ capabilities: ["completion", "multimodal"] }],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
      );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const verifier = createRajAudioVerifier(RAJ_MODEL_ID);
    await verifier.preload();
    await verifier.preload();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toBe(`${RAJ_DEFAULT_SERVER_URL}/v1/models`);

    const wrongVerifier = createRajAudioVerifier("Raj-0.6B-Other.gguf");
    await expect(wrongVerifier.preload()).rejects.toThrow(
      `now runs "${RAJ_MODEL_ID}", not "Raj-0.6B-Other.gguf"`,
    );
  });
});

describe("wrapProviderWithVerifier", () => {
  it("retries free local seedable providers up to 3 attempts and accepts a passing retry", async () => {
    const order: string[] = [];
    const base: DialogSynthProvider = {
      sampleRate: 24_000,
      mimeType: "audio/wav",
      seed: 10,
      retryCachedOnVerificationMismatch: true,
      preload: vi.fn<() => Promise<void>>(async () => {
        order.push("provider.preload");
      }),
      synthesize: vi.fn<(speechText: string) => Promise<{ wav: Uint8Array; hitFrameCap: boolean }>>(
        async () => {
          order.push("attempt:0");
          return { wav: toneWav(1.0), hitFrameCap: false };
        },
      ),
      synthesizeAttempt: vi.fn<
        (speechText: string, attempt: number) => Promise<{ wav: Uint8Array; hitFrameCap: boolean }>
      >(async (_text, attempt) => {
        order.push(`attempt:${attempt}`);
        return { wav: toneWav(1.0 + attempt * 0.2), hitFrameCap: false };
      }),
      prepareTake: (wav) => wav,
    };

    const { verifier, preload, verifyCalls } = fakeVerifier([
      "completely unrelated words",
      "A struct holds named fields.",
    ]);
    preload.mockImplementation(async () => {
      order.push("verifier.preload");
    });

    const wrapped = wrapProviderWithVerifier(base, verifier);
    await wrapped.preload();
    const result = await wrapped.synthesize(
      "A struckt holds named fields.",
      "A struct holds named fields.",
    );

    expect(order).toEqual(["verifier.preload", "provider.preload", "attempt:0", "attempt:1"]);
    expect(verifyCalls[1].displayText).toBe("A struct holds named fields.");
    expect(result.verifiedBy).toBe(verifier.verifierKey);
    expect(result.verificationWarning).toBeUndefined();
  });

  it("keeps the lowest-CER take and warns when every retry of a free local provider disagrees", async () => {
    const wav0 = toneWav(1.0);
    const wav1 = toneWav(1.4);
    const wav2 = toneWav(1.8);
    const base: DialogSynthProvider = {
      sampleRate: 24_000,
      mimeType: "audio/wav",
      seed: 10,
      retryCachedOnVerificationMismatch: true,
      preload: async () => undefined,
      synthesize: async () => ({ wav: wav0, hitFrameCap: false }),
      synthesizeAttempt: async (_text, attempt) => ({
        wav: attempt === 1 ? wav1 : wav2,
        hitFrameCap: false,
      }),
      prepareTake: (wav) => wav,
    };

    const { verifier } = fakeVerifier([
      "zzzzzzzzzzzzzzzzzz",
      "Go functions can return", // lowest CER (~45%), still > 35%
      "yyyyyyyyyyyyyyyyyy",
    ]);

    const result = await wrapProviderWithVerifier(base, verifier).synthesize(
      "Go functions can return multiple named values at once.",
    );

    expect(result.wav).toBe(wav1);
    expect(result.verifiedBy).toBe(verifier.verifierKey);
    expect(result.verificationWarning).toContain("Raj 0.6B transcript check flagged a mismatch");
    expect(result.verificationWarning).toContain("Go functions can return");
  });

  it("audits paid providers (no synthesizeAttempt) once without retrying and preserves warnings", async () => {
    const synthesize = vi.fn<() => Promise<{ wav: Uint8Array; hitFrameCap: boolean }>>(
      async () => ({
        wav: toneWav(1.2, 48_000),
        hitFrameCap: false,
      }),
    );
    const base: DialogSynthProvider = {
      sampleRate: 48_000,
      mimeType: "audio/wav",
      seed: 42,
      preload: async () => undefined,
      synthesize,
      prepareTake: (wav) => wav,
    };
    const { verifier } = fakeVerifier(["မိုးရွာနေလို့ အပြင်မထွက်ဖြစ်ဘူး"]);

    const result = await wrapProviderWithVerifier(base, verifier).synthesize(
      "ဒီနေ့ JavaScript async await အကြောင်းကို အသေးစိတ် လေ့လာပါမယ်။",
    );

    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(result.verifiedBy).toBe(verifier.verifierKey);
    expect(result.verificationWarning).toContain("Raj 0.6B transcript check flagged a mismatch");
  });

  it("passes malformed or wrong-rate WAVs through unverified so the caller validator rejects them", async () => {
    const broken = new Uint8Array([82, 73, 70, 70, 0]);
    const base: DialogSynthProvider = {
      sampleRate: 24_000,
      mimeType: "audio/wav",
      seed: 1,
      preload: async () => undefined,
      synthesize: async () => ({ wav: broken, hitFrameCap: false }),
      prepareTake: (wav) => wav,
    };
    const { verifier, verifyCalls } = fakeVerifier(["ignored"]);

    const result = await wrapProviderWithVerifier(base, verifier).synthesize("Hello world.");
    expect(result).toEqual({ wav: broken, hitFrameCap: false });
    expect(verifyCalls).toHaveLength(0);
  });
});
