import { bytesToBase64 } from "../../../shared/base64";
import { readStoredPreference, writeStoredPreference } from "../../../stores/preferenceStorage";
import { resampleKaiserSinc } from "../resample";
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

const VERIFY_ENABLED_KEY = "next-editor:studio:audio-verify-raj";
const SERVER_URL_KEY = "next-editor:studio:raj-server-url";
const SERVER_MODEL_KEY = "next-editor:studio:raj-server-model";

/** Minimum segment duration (200 ms) and RMS (12 / 32768) worth sending to Raj (Space app.py). */
const MIN_SEGMENT_SAMPLES = Math.floor(RAJ_SAMPLE_RATE / 5);
const MIN_SEGMENT_RMS_PCM16 = 12;

/** Whether the author opted into verifying narration audio with Raj 0.6B (off by default). */
export function isRajVerificationEnabled(): boolean {
  return readStoredPreference(VERIFY_ENABLED_KEY) === "true";
}

export function storeRajVerificationEnabled(enabled: boolean): void {
  writeStoredPreference(VERIFY_ENABLED_KEY, enabled ? "true" : null);
}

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

export const RAJ_VERIFICATION_OFF: RajVerificationState = {
  enabled: false,
  server: RAJ_SERVER_NOT_REPORTED,
};

export function initialRajVerificationState(): RajVerificationState {
  return {
    enabled: isRajVerificationEnabled(),
    server: RAJ_SERVER_NOT_REPORTED,
  };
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
      `Raj: no server answers at ${serverUrl} — start it on this computer, or turn off Raj audio verification`,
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

function pcm16Rms(pcm: Int16Array, start = 0, end = pcm.length): number {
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
 * Cut `pcm16k` into segments of at most 18 s at the quietest 100 ms boundary
 * between 15 s and 18 s, matching `cut_point` in the official Raj 0.6B Space.
 */
function segmentPcm16k(pcm16k: Int16Array): Int16Array[] {
  const limit = RAJ_MAX_SEGMENT_SECONDS * RAJ_SAMPLE_RATE;
  const window = Math.floor(RAJ_SAMPLE_RATE / 10); // 100 ms
  const searchStart = Math.max(window, (RAJ_MAX_SEGMENT_SECONDS - 3) * RAJ_SAMPLE_RATE);

  const out: Int16Array[] = [];
  let offset = 0;
  while (offset < pcm16k.length) {
    const remaining = pcm16k.length - offset;
    if (remaining <= limit) {
      out.push(pcm16k.subarray(offset));
      break;
    }
    let bestEnd = limit;
    let bestRms = Number.POSITIVE_INFINITY;
    for (let end = searchStart; end < limit; end += window) {
      const level = pcm16Rms(pcm16k, offset + end - window, offset + end);
      if (level < bestRms) {
        bestRms = level;
        bestEnd = end;
      }
    }
    out.push(pcm16k.subarray(offset, offset + bestEnd));
    offset += bestEnd;
  }
  return out;
}

/** Resample mono PCM16 to 16 kHz and split into <= 18 s WAV segments for Raj 0.6B. */
export function encodeRajWavSegments(pcm: Int16Array, sampleRate: number): Uint8Array[] {
  if (pcm.length === 0) return [];
  let pcm16k: Int16Array;
  if (sampleRate === RAJ_SAMPLE_RATE) {
    pcm16k = pcm;
  } else {
    const floats = new Float32Array(pcm.length);
    for (let i = 0; i < pcm.length; i += 1) {
      const value = pcm[i];
      floats[i] = value < 0 ? value / 0x8000 : value / 0x7fff;
    }
    pcm16k = floatTo16BitPcm(resampleKaiserSinc(floats, sampleRate, RAJ_SAMPLE_RATE));
  }

  return segmentPcm16k(pcm16k)
    .filter((seg) => seg.length >= MIN_SEGMENT_SAMPLES && pcm16Rms(seg) >= MIN_SEGMENT_RMS_PCM16)
    .map((seg) => encodeWavPcm16(seg, RAJ_SAMPLE_RATE));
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
    const response = await callServer(serverUrl, "/v1/chat/completions", {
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
    const text = cleanRajTranscript(content);
    if (text) parts.push(text);
  }

  return parts.join(" ");
}
