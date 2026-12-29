import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { SpeechProgress } from "../../../speech/transcription";
import { decodeWavPcm16 } from "../wav";
import { RAJ_DEFAULT_SERVER_URL, RAJ_SAMPLE_RATE } from "./protocol";
import {
  cleanRajTranscript,
  encodeRajWavSegments,
  equalRajVerificationStates,
  fetchRajServerModel,
  RAJ_SERVER_NOT_REPORTED,
  RajServerError,
  rajModelBlockedReason,
  rajServerBlockedReason,
  rajServerReportOf,
  rajServerUrl,
  rajVerificationKeyOf,
  rememberedRajModel,
  storeRajServerUrl,
  transcribeRajSegments,
  transcribeWithRaj,
} from "./server";

function tone(seconds: number, sampleRate: number, amplitude = 10_000): Int16Array {
  const count = Math.round(seconds * sampleRate);
  const pcm = new Int16Array(count);
  for (let i = 0; i < count; i += 1) {
    pcm[i] = Math.round(Math.sin((2 * Math.PI * 300 * i) / sampleRate) * amplitude);
  }
  return pcm;
}

describe("Raj preferences and report helpers", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("defaults server URL to 127.0.0.1:8081 and falls back if storage is invalid", () => {
    expect(rajServerUrl()).toBe(RAJ_DEFAULT_SERVER_URL);
    storeRajServerUrl("http://localhost:8091");
    expect(rajServerUrl()).toBe("http://localhost:8091");
    storeRajServerUrl(RAJ_DEFAULT_SERVER_URL);
    expect(rajServerUrl()).toBe(RAJ_DEFAULT_SERVER_URL);

    localStorage.setItem("next-editor:studio:raj-server-url", "https://example.com");
    expect(rajServerUrl()).toBe(RAJ_DEFAULT_SERVER_URL);
  });

  it("reports model/server blocking only while verification is enabled", () => {
    expect(rajModelBlockedReason(undefined)).toBeNull();
    const off = { enabled: false, server: RAJ_SERVER_NOT_REPORTED };
    expect(rajModelBlockedReason(off)).toBeNull();
    expect(rajServerBlockedReason(off)).toBeNull();

    const checking = { enabled: true, server: RAJ_SERVER_NOT_REPORTED };
    expect(rajModelBlockedReason(checking)).toContain("Checking the Raj 0.6B server");
    expect(rajServerBlockedReason(checking)).toContain("Checking the Raj 0.6B server");

    const offlineWithRemembered = {
      enabled: true,
      server: { modelId: "Raj-0.6B-Q8_0.gguf", reachable: false, reason: "Raj offline" },
    };
    expect(rajModelBlockedReason(offlineWithRemembered)).toBeNull();
    expect(rajServerBlockedReason(offlineWithRemembered)).toBe("Raj offline");

    const ready = {
      enabled: true,
      server: { modelId: "Raj-0.6B-Q8_0.gguf", reachable: true, reason: null },
    };
    expect(rajModelBlockedReason(ready)).toBeNull();
    expect(rajServerBlockedReason(ready)).toBeNull();
    expect(rajVerificationKeyOf("Raj-0.6B-Q8_0.gguf")).toBe(
      "aungzaythant/Raj-0.6B@Raj-0.6B-Q8_0.gguf@v1",
    );
    expect(equalRajVerificationStates(ready, { ...ready, server: { ...ready.server } })).toBe(true);
    expect(equalRajVerificationStates(ready, checking)).toBe(false);
  });
});

describe("fetchRajServerModel", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("returns and remembers the model id when multimodal audio is loaded", async () => {
    globalThis.fetch = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            data: [{ id: "Raj-0.6B-Q8_0.gguf" }],
            models: [{ name: "Raj-0.6B-Q8_0.gguf", capabilities: ["completion", "multimodal"] }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ) as unknown as typeof fetch;

    const model = await fetchRajServerModel(RAJ_DEFAULT_SERVER_URL);
    expect(model).toBe("Raj-0.6B-Q8_0.gguf");
    expect(rememberedRajModel()).toBe("Raj-0.6B-Q8_0.gguf");
    expect(rajServerReportOf(null, "down")).toEqual({
      modelId: "Raj-0.6B-Q8_0.gguf",
      reachable: false,
      reason: "down",
    });
  });

  it("rejects a llama-server running without its --mmproj audio projector", async () => {
    globalThis.fetch = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            data: [{ id: "Raj-0.6B-Q8_0.gguf" }],
            models: [{ name: "Raj-0.6B-Q8_0.gguf", capabilities: ["completion"] }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ) as unknown as typeof fetch;

    await expect(fetchRajServerModel(RAJ_DEFAULT_SERVER_URL)).rejects.toThrow(/--mmproj/);
    expect(rememberedRajModel()).toBeNull();
  });

  it("classifies network errors as unreachable RajServerError", async () => {
    globalThis.fetch = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockRejectedValue(new TypeError("Failed to fetch")) as unknown as typeof fetch;
    await expect(fetchRajServerModel(RAJ_DEFAULT_SERVER_URL)).rejects.toMatchObject({
      name: "RajServerError",
      kind: "unreachable",
    });
  });
});

describe("cleanRajTranscript", () => {
  it("strips the Qwen3-ASR <asr_text> prefix and trims whitespace", () => {
    expect(cleanRajTranscript("language Burmese<asr_text> မင်္ဂလာပါ ။ ")).toBe("မင်္ဂလာပါ ။");
    expect(cleanRajTranscript("  hello world  ")).toBe("hello world");
  });
});

describe("encodeRajWavSegments", () => {
  it("returns no segments for empty, short (<200ms), or silent audio", () => {
    expect(encodeRajWavSegments(new Int16Array(0), 24_000)).toEqual([]);
    expect(encodeRajWavSegments(tone(0.1, 24_000), 24_000)).toEqual([]);
    expect(encodeRajWavSegments(new Int16Array(24_000), 24_000)).toEqual([]);
  });

  it("resamples 24 kHz audio to a single 16 kHz PCM16 WAV segment when <= 18 s", () => {
    const wavs = encodeRajWavSegments(tone(1.5, 24_000), 24_000);
    expect(wavs).toHaveLength(1);
    const decoded = decodeWavPcm16(wavs[0]);
    expect(decoded.sampleRate).toBe(RAJ_SAMPLE_RATE);
    expect(decoded.pcm.length).toBeGreaterThan(Math.round(1.48 * RAJ_SAMPLE_RATE));
    expect(decoded.pcm.length).toBeLessThan(Math.round(1.52 * RAJ_SAMPLE_RATE));
  });

  it("splits audio longer than 18 s at the quietest 100 ms boundary in [15 s, 18 s]", () => {
    const pcm = tone(21, RAJ_SAMPLE_RATE, 9_000);
    // Insert a 300 ms silence gap centered around 16.5 s (16.3 s .. 16.6 s).
    pcm.fill(0, Math.round(16.3 * RAJ_SAMPLE_RATE), Math.round(16.6 * RAJ_SAMPLE_RATE));

    const wavs = encodeRajWavSegments(pcm, RAJ_SAMPLE_RATE);
    expect(wavs).toHaveLength(2);
    const first = decodeWavPcm16(wavs[0]);
    const second = decodeWavPcm16(wavs[1]);
    const firstSeconds = first.pcm.length / RAJ_SAMPLE_RATE;
    expect(firstSeconds).toBeGreaterThanOrEqual(16.3);
    expect(firstSeconds).toBeLessThanOrEqual(16.65);
    expect(first.pcm.length + second.pcm.length).toBe(pcm.length);
  });
});

describe("transcribeWithRaj", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("sends input_audio with deterministic llama-server settings and strips <asr_text>", async () => {
    const fetchMock = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            choices: [
              {
                finish_reason: "stop",
                message: { content: "language Burmese<asr_text>မင်္ဂလာပါ။" },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const text = await transcribeWithRaj(RAJ_DEFAULT_SERVER_URL, tone(1, 24_000), 24_000);
    expect(text).toBe("မင်္ဂလာပါ။");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${RAJ_DEFAULT_SERVER_URL}/v1/chat/completions`);
    expect(init.credentials).toBe("omit");
    const body = JSON.parse(String(init.body)) as {
      temperature: number;
      seed: number;
      max_tokens: number;
      cache_prompt: boolean;
      stream: boolean;
      messages: { role: string; content: unknown }[];
    };
    expect(body.temperature).toBe(0);
    expect(body.seed).toBe(42);
    expect(body.max_tokens).toBe(1100);
    expect(body.cache_prompt).toBe(false);
    expect(body.stream).toBe(false);
    expect(body.messages[1].content).toEqual([
      {
        type: "input_audio",
        input_audio: { data: expect.any(String), format: "wav" },
      },
    ]);
  });

  it("returns empty string without fetching when audio is silent", async () => {
    const fetchMock =
      vi.fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const text = await transcribeWithRaj(RAJ_DEFAULT_SERVER_URL, new Int16Array(24_000), 24_000);
    expect(text).toBe("");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects when Raj hits max_tokens (finish_reason: length)", async () => {
    globalThis.fetch = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            choices: [{ finish_reason: "length", message: { content: "<asr_text>..." } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ) as unknown as typeof fetch;

    await expect(
      transcribeWithRaj(RAJ_DEFAULT_SERVER_URL, tone(1, 24_000), 24_000),
    ).rejects.toBeInstanceOf(RajServerError);
  });
});

describe("transcribeRajSegments", () => {
  const speech = (seconds: number) => new Float32Array(seconds * RAJ_SAMPLE_RATE).fill(0.25);
  const reply = (content: string) => Response.json({ choices: [{ message: { content } }] });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("keeps absolute positions through silent clips and trims quiet edges", async () => {
    storeRajServerUrl("http://localhost:8091");
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(reply("language English<asr_text> React"))
      .mockResolvedValueOnce(reply("language Burmese<asr_text> မင်္ဂလာပါ။"));
    const samples = new Float32Array(18 * RAJ_SAMPLE_RATE);
    samples.set(speech(2), RAJ_SAMPLE_RATE);
    samples.set(speech(2), 14 * RAJ_SAMPLE_RATE);
    const onProgress = vi.fn<(progress: SpeechProgress) => void>();

    const result = await transcribeRajSegments(samples, { maxSegmentSeconds: 7, onProgress });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8091/v1/chat/completions");
    expect(result).toEqual({
      language: "my",
      segments: [
        { start: 1, end: 3, text: "React" },
        { start: 14, end: 16, text: "မင်္ဂလာပါ။" },
      ],
    });
    expect(onProgress).toHaveBeenNthCalledWith(1, { phase: "transcribe", fraction: 0 });
    expect(onProgress).toHaveBeenLastCalledWith({ phase: "transcribe", fraction: 1 });
  });

  it("cuts at a quiet boundary within the requested limit", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(reply("Hello"))
      .mockResolvedValueOnce(reply("world"));
    const samples = speech(8);
    samples.fill(0, 5 * RAJ_SAMPLE_RATE, 5.2 * RAJ_SAMPLE_RATE);
    expect(await transcribeRajSegments(samples, { maxSegmentSeconds: 7 })).toEqual({
      language: "en",
      segments: [
        { start: 0, end: 5, text: "Hello" },
        { start: 5.2, end: 8, text: "world" },
      ],
    });
  });

  it("passes the abort signal to the server and stops before the next clip", async () => {
    const controller = new AbortController();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(reply("Hello"));
    const job = transcribeRajSegments(speech(10), {
      maxSegmentSeconds: 7,
      signal: controller.signal,
      onProgress: ({ fraction }) => {
        if (fraction > 0) controller.abort();
      },
    });
    await expect(job).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][1]?.signal).toBe(controller.signal);
  });

  it("explains how to run the local server when unreachable", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(transcribeRajSegments(speech(1), { maxSegmentSeconds: 7 })).rejects.toThrow(
      "scripts/raj.sh",
    );
  });
});
