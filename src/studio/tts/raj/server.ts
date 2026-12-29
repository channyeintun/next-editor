import { bytesToBase64 } from "../../../shared/base64";
import type { SpeechProgress, TimedText } from "../../../speech/transcription";
import { readStoredPreference, writeStoredPreference } from "../../../stores/preferenceStorage";
import { speechSamples } from "../resample";
import { encodeWavPcm16, floatTo16BitPcm } from "../wav";
import {
  RAJ_DEFAULT_SERVER_URL,
  RAJ_MAX_SEGMENT_SECONDS,
  RAJ_MODEL,
  RAJ_SAMPLE_RATE,
  RAJ_VERIFICATION_VERSION,
  rajServerUrlOf,
} from "./protocol";

/**
 * Local Raj 0.6B server client (llama.cpp's `llama-server` loading
 * Raj-0.6B-Q8_0.gguf + mmproj-Raj-0.6B-Q8_0.gguf). Mirrors the exact
 * `/v1/chat/completions` audio request, 16 kHz resampling, 18 s quiet-boundary
 * segmentation, and `<asr_text>` parsing from the official Raj 0.6B Space.
 */

const SERVER_URL_KEY = "next-editor:studio:raj-server-url";
const SERVER_MODEL_KEY = "next-editor:studio:raj-server-model";

/** Minimum segment duration (200 ms) and RMS (12 / 32768) worth sending to Raj (Space app.py). */
const MIN_SEGMENT_SAMPLES = Math.floor(RAJ_SAMPLE_RATE / 5);
const MIN_SEGMENT_RMS_PCM16 = 12;
const WINDOW_SAMPLES = Math.floor(RAJ_SAMPLE_RATE / 10); // 100 ms

/** The local Raj server address: the stored one while valid, else the default. */
export function rajServerUrl(): string {
  const stored = readStoredPreference(SERVER_URL_KEY);
  const parsed = stored === null ? null : rajServerUrlOf(stored);
  return parsed?.ok ? parsed.url : RAJ_DEFAULT_SERVER_URL;
}

export function storeRajServerUrl(url: string): void {
  writeStoredPreference(SERVER_URL_KEY, url === RAJ_DEFAULT_SERVER_URL ? null : url);
}

/** The model the local Raj server last reported, so verified cached lessons still render offline. */
export function rememberedRajModel(): string | null {
  return readStoredPreference(SERVER_MODEL_KEY);
}

export interface RajServerReport {
  modelId: string | null;
  reachable: boolean;
  reason: string | null;
}

export const RAJ_SERVER_NOT_REPORTED: RajServerReport = {
  modelId: null,
  reachable: false,
  reason: "Checking the Raj 0.6B server on this computer…",
};

/** Optional Raj 0.6B verification toggle + live/remembered server status. */
export interface RajVerificationState {
  enabled: boolean;
  server: RajServerReport;
}

export function equalRajServerReports(a: RajServerReport, b: RajServerReport): boolean {
  return a.modelId === b.modelId && a.reachable === b.reachable && a.reason === b.reason;
}

export function equalRajVerificationStates(
  a: RajVerificationState,
  b: RajVerificationState,
): boolean {
  return a.enabled === b.enabled && equalRajServerReports(a.server, b.server);
}

export function rajServerReportOf(liveModel: string | null, error: string | null): RajServerReport {
  return liveModel !== null
    ? { modelId: liveModel, reachable: true, reason: null }
    : { modelId: rememberedRajModel(), reachable: false, reason: error };
}

/** Identifier stamped into dialogCache headers to record which Raj model verified a take. */
export function rajVerificationKeyOf(modelId: string): string {
  return `${RAJ_MODEL}@${modelId}@v${RAJ_VERIFICATION_VERSION}`;
}

/**
 * Why a render or resumed workflow cannot proceed while Raj verification is on,
 * or null when verification is off or a Raj model (live or remembered) is known.
 */
export function rajModelBlockedReason(state: RajVerificationState | undefined): string | null {
  if (!state?.enabled) return null;
  if (state.server.modelId !== null) return null;
  return (
    state.server.reason ??
    "Start the Raj 0.6B server on this computer, or turn off audio verification."
  );
}

/**
 * Why fresh narration/verification cannot start right now, or null when
 * verification is off or the local Raj server is reachable.
 */
export function rajServerBlockedReason(state: RajVerificationState | undefined): string | null {
  if (!state?.enabled) return null;
  if (state.server.reachable) return null;
  return (
    state.server.reason ??
    "Start the Raj 0.6B server on this computer, or turn off audio verification."
  );
}

export class RajServerError extends Error {
  readonly kind: "unreachable" | "rejected";
  readonly detail: string | null;

  constructor(
    message: string,
    kind: RajServerError["kind"],
    detail: string | null,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "RajServerError";
    this.kind = kind;
    this.detail = detail;
  }
}

async function errorDetailOf(response: Response): Promise<string> {
  const payload = (await response.json().catch(() => null)) as {
    error?: { message?: unknown } | string;
  } | null;
  const message = typeof payload?.error === "string" ? payload.error : payload?.error?.message;
  return typeof message === "string" && message
    ? message
    : `the server answered HTTP ${response.status}`;
}

async function callServer(serverUrl: string, path: string, init?: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${serverUrl}${path}`, { ...init, credentials: "omit" });
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    throw new RajServerError(
      `Raj: no server answers at ${serverUrl} — start scripts/raj.sh on this computer and allow local network access if prompted.`,
      "unreachable",
      null,
      { cause: error },
    );
  }
  if (!response.ok) {
    const detail = await errorDetailOf(response);
    throw new RajServerError(`Raj: ${detail}`, "rejected", detail);
  }
  return response;
}

/** Ask the local Raj `llama-server` which model it loaded and verify audio support when advertised. */
export async function fetchRajServerModel(
  serverUrl: string,
  signal?: AbortSignal,
): Promise<string> {
  const response = await callServer(serverUrl, "/v1/models", { signal });
  const payload = (await response.json().catch(() => null)) as {
    data?: { id?: unknown }[];
    models?: { capabilities?: unknown }[];
  } | null;
  const id = payload?.data?.[0]?.id;
  if (typeof id !== "string" || !id) {
    throw new RajServerError(
      `Raj: the server at ${serverUrl} did not name its model — is it llama.cpp's llama-server running Raj 0.6B?`,
      "rejected",
      null,
    );
  }
  const capabilities = payload?.models?.[0]?.capabilities;
  if (Array.isArray(capabilities) && !capabilities.includes("multimodal")) {
    throw new RajServerError(
      `Raj: the server at ${serverUrl} loaded "${id}" without its audio projector (--mmproj mmproj-Raj-0.6B-Q8_0.gguf)`,
      "rejected",
      null,
    );
  }
  writeStoredPreference(SERVER_MODEL_KEY, id);
  return id;
}

function pcmRms(pcm: Int16Array | Float32Array, start = 0, end = pcm.length): number {
  const count = end - start;
  if (count <= 0) return 0;
  let sum = 0;
  for (let i = start; i < end; i += 1) {
    const value = pcm[i];
    sum += value * value;
  }
  return Math.sqrt(sum / count);
}

/**
 * Cut at the quietest 100 ms boundary in each segment's last three seconds.
 * Verification uses Raj's original 15–18 s search. For timed transcription,
 * keep each segment short enough to display and retain its original position.
 */
function* segmentPcm16k(pcm: Int16Array | Float32Array, maxSeconds: number) {
  const limit = Math.floor(Math.min(maxSeconds, RAJ_MAX_SEGMENT_SECONDS) * RAJ_SAMPLE_RATE);
  if (!(limit >= MIN_SEGMENT_SAMPLES))
    throw new RangeError("Raj segments must be at least 200 ms.");
  const searchStart = Math.max(MIN_SEGMENT_SAMPLES, limit - 3 * RAJ_SAMPLE_RATE);
  let start = 0;
  while (start < pcm.length) {
    let end = Math.min(start + limit, pcm.length);
    if (end < pcm.length) {
      let bestRms = Number.POSITIVE_INFINITY;
      for (let cut = start + searchStart; cut < start + limit; cut += WINDOW_SAMPLES) {
        const level = pcmRms(pcm, cut - WINDOW_SAMPLES, cut);
        if (level < bestRms) {
          bestRms = level;
          end = cut;
        }
      }
    }
    yield { start, end };
    start = end;
  }
}

function hasAudio(pcm: Int16Array): boolean {
  return pcm.length >= MIN_SEGMENT_SAMPLES && pcmRms(pcm) >= MIN_SEGMENT_RMS_PCM16;
}

/** Resample mono PCM16 to 16 kHz and split into <= 18 s WAV segments for Raj 0.6B. */
export function encodeRajWavSegments(pcm: Int16Array, sampleRate: number): Uint8Array[] {
  if (pcm.length === 0) return [];
  const pcm16k =
    sampleRate === RAJ_SAMPLE_RATE ? pcm : floatTo16BitPcm(speechSamples(pcm, sampleRate));

  const wavs = [];
  for (const { start, end } of segmentPcm16k(pcm16k, RAJ_MAX_SEGMENT_SECONDS)) {
    const segment = pcm16k.subarray(start, end);
    if (hasAudio(segment)) wavs.push(encodeWavPcm16(segment, RAJ_SAMPLE_RATE));
  }
  return wavs;
}

/** Extract the spoken text after Qwen3-ASR's `<asr_text>` tag (Space app.py `clean_text`). */
export function cleanRajTranscript(raw: string): string {
  const marker = "<asr_text>";
  const idx = raw.indexOf(marker);
  return (idx === -1 ? raw : raw.slice(idx + marker.length)).trim();
}

/** Transcribe mono PCM16 audio via the local Raj 0.6B `llama-server`. */
export async function transcribeWithRaj(
  serverUrl: string,
  pcm: Int16Array,
  sampleRate: number,
): Promise<string> {
  const segments = encodeRajWavSegments(pcm, sampleRate);
  if (segments.length === 0) return "";

  const parts: string[] = [];
  for (const wav of segments) {
    const text = await transcribeRajWav(serverUrl, wav);
    if (text) parts.push(text);
  }
  return parts.join(" ");
}

async function transcribeRajWav(serverUrl: string, wav: Uint8Array, signal?: AbortSignal) {
  const response = await callServer(serverUrl, "/v1/chat/completions", {
    signal,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages: [
        { role: "system", content: "" },
        {
          role: "user",
          content: [
            {
              type: "input_audio",
              input_audio: { data: bytesToBase64(wav), format: "wav" },
            },
          ],
        },
      ],
      temperature: 0,
      seed: 42,
      max_tokens: 1100,
      cache_prompt: false,
      stream: false,
    }),
  });

  const payload = (await response.json().catch(() => null)) as {
    choices?: { message?: { content?: unknown }; finish_reason?: unknown }[];
  } | null;
  signal?.throwIfAborted();
  const choice = payload?.choices?.[0];
  const content = choice?.message?.content;
  if (typeof content !== "string") {
    throw new RajServerError("Raj: the server returned an unexpected response", "rejected", null);
  }
  if (choice?.finish_reason === "length") {
    throw new RajServerError(
      "Raj: transcript hit the model's token limit on a chunk",
      "rejected",
      null,
    );
  }
  return cleanRajTranscript(content);
}

/** Raj only returns text, so time it to the audio between quiet leading and trailing windows. */
function audibleSpan(pcm: Int16Array) {
  let start = 0;
  let end = pcm.length;
  while (
    start + WINDOW_SAMPLES <= end &&
    pcmRms(pcm, start, start + WINDOW_SAMPLES) < MIN_SEGMENT_RMS_PCM16
  ) {
    start += WINDOW_SAMPLES;
  }
  while (
    end - WINDOW_SAMPLES >= start &&
    pcmRms(pcm, end - WINDOW_SAMPLES, end) < MIN_SEGMENT_RMS_PCM16
  ) {
    end -= WINDOW_SAMPLES;
  }
  return { start, end };
}

/** Transcribe 16 kHz mono narration. Convert and encode only the current clip of a long lesson. */
export async function transcribeRajSegments(
  samples: Float32Array,
  {
    maxSegmentSeconds,
    signal,
    onProgress,
  }: {
    maxSegmentSeconds: number;
    signal?: AbortSignal;
    onProgress?: (progress: SpeechProgress) => void;
  },
): Promise<{ language: string; segments: TimedText[] }> {
  signal?.throwIfAborted();
  const serverUrl = rajServerUrl();
  const segments: TimedText[] = [];
  onProgress?.({ phase: "transcribe", fraction: 0 });
  for (const { start, end } of segmentPcm16k(samples, maxSegmentSeconds)) {
    signal?.throwIfAborted();
    const pcm = floatTo16BitPcm(samples.subarray(start, end));
    const span = audibleSpan(pcm);
    const clip = pcm.subarray(span.start, span.end);
    if (hasAudio(clip)) {
      const text = await transcribeRajWav(serverUrl, encodeWavPcm16(clip, RAJ_SAMPLE_RATE), signal);
      if (text) {
        segments.push({
          start: (start + span.start) / RAJ_SAMPLE_RATE,
          end: (start + span.end) / RAJ_SAMPLE_RATE,
          text,
        });
      }
    }
    onProgress?.({ phase: "transcribe", fraction: end / samples.length });
  }
  // Burmese coding lessons often include English terms or whole English segments.
  const burmese = segments.some(({ text }) => /\p{Script=Myanmar}/u.test(text));
  return { language: !segments.length ? "und" : burmese ? "my" : "en", segments };
}
