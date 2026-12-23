import { readStoredPreference, writeStoredPreference } from "../../../stores/preferenceStorage";
import {
  VOXCPM2_LOCAL_DEFAULT_SERVER_URL,
  voxCpm2LocalServerUrlOf,
  type VoxCpm2CloningMode,
  type VoxCpm2Quality,
} from "./protocol";

/**
 * On-device VoxCPM2 server client (`scripts/voxcpm2.sh` /
 * `scripts/voxcpm2_server.py`), running PyTorch MPS (Apple Silicon), CUDA, or
 * CPU on a plain-HTTP loopback origin so narrator audio and scripts never leave
 * the computer.
 */

const SERVER_URL_KEY = "next-editor:studio:voxcpm2-local-server-url";
const SERVER_MODEL_KEY = "next-editor:studio:voxcpm2-local-server-model";

export function localVoxCpm2ServerUrl(): string {
  const stored = readStoredPreference(SERVER_URL_KEY);
  const parsed = stored === null ? null : voxCpm2LocalServerUrlOf(stored);
  return parsed?.ok ? parsed.url : VOXCPM2_LOCAL_DEFAULT_SERVER_URL;
}

export function storeLocalVoxCpm2ServerUrl(url: string): void {
  writeStoredPreference(SERVER_URL_KEY, url === VOXCPM2_LOCAL_DEFAULT_SERVER_URL ? null : url);
}

export function rememberedLocalVoxCpm2Model(): string | null {
  return readStoredPreference(SERVER_MODEL_KEY);
}

export interface LocalVoxCpm2ServerReport {
  modelId: string | null;
  reachable: boolean;
  reason: string | null;
}

export const VOXCPM2_LOCAL_SERVER_NOT_REPORTED: LocalVoxCpm2ServerReport = {
  modelId: null,
  reachable: false,
  reason: "Checking the local VoxCPM2 server on this computer…",
};

export function localVoxCpm2ServerReportOf(
  liveModel: string | null,
  error: string | null,
): LocalVoxCpm2ServerReport {
  return liveModel !== null
    ? { modelId: liveModel, reachable: true, reason: null }
    : { modelId: rememberedLocalVoxCpm2Model(), reachable: false, reason: error };
}

export class LocalVoxCpm2ServerError extends Error {
  readonly kind: "unreachable" | "rejected";
  readonly status: number | null;
  readonly detail: string | null;

  constructor(
    message: string,
    kind: LocalVoxCpm2ServerError["kind"],
    detail: string | null,
    status: number | null = null,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "LocalVoxCpm2ServerError";
    this.kind = kind;
    this.status = status;
    this.detail = detail;
  }
}

async function errorDetailOf(response: Response): Promise<string> {
  const payload = (await response.json().catch(() => null)) as {
    detail?: unknown;
    error?: { message?: unknown } | string;
  } | null;
  const message =
    typeof payload?.detail === "string"
      ? payload.detail
      : typeof payload?.error === "string"
        ? payload.error
        : payload?.error?.message;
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
    throw new LocalVoxCpm2ServerError(
      `VoxCPM2 (local): no server answers at ${serverUrl} — start scripts/voxcpm2.sh on this computer, and allow this site to reach apps on this device if the browser asks`,
      "unreachable",
      null,
      null,
      { cause: error },
    );
  }
  if (!response.ok) {
    const detail = await errorDetailOf(response);
    throw new LocalVoxCpm2ServerError(
      `VoxCPM2 (local): ${detail}`,
      "rejected",
      detail,
      response.status,
    );
  }
  return response;
}

function postJson(serverUrl: string, path: string, body: unknown): Promise<Response> {
  return callServer(serverUrl, path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function fetchLocalVoxCpm2ServerModel(
  serverUrl: string,
  signal?: AbortSignal,
): Promise<string> {
  const response = await callServer(serverUrl, "/v1/models", { signal });
  const payload = (await response.json().catch(() => null)) as {
    data?: { id?: unknown }[];
  } | null;
  const id = payload?.data?.[0]?.id;
  if (typeof id !== "string" || !id) {
    throw new LocalVoxCpm2ServerError(
      `VoxCPM2 (local): the server at ${serverUrl} did not name its model — is it scripts/voxcpm2_server.py?`,
      "rejected",
      null,
    );
  }
  writeStoredPreference(SERVER_MODEL_KEY, id);
  return id;
}

export interface LocalVoxCpm2VoicePayload {
  referenceSha256: string;
  wavBase64: string;
  promptText?: string;
  denoise?: boolean;
}

export async function registerLocalVoxCpm2Voice(
  serverUrl: string,
  voice: LocalVoxCpm2VoicePayload,
): Promise<void> {
  await postJson(serverUrl, "/v1/voices", {
    reference_sha256: voice.referenceSha256,
    reference_audio_base64: voice.wavBase64,
    ...(voice.promptText ? { prompt_text: voice.promptText } : {}),
    ...(voice.denoise ? { denoise: true } : {}),
  });
}

export interface LocalVoxCpm2TtsBody {
  text: string;
  seed: number;
  reference_sha256: string;
  mode: VoxCpm2CloningMode;
  quality: VoxCpm2Quality;
  prompt_text?: string;
  denoise?: boolean;
  lora_id?: string;
}

export async function requestLocalVoxCpm2Speech(
  serverUrl: string,
  body: LocalVoxCpm2TtsBody,
): Promise<Uint8Array> {
  const response = await postJson(serverUrl, "/v1/tts", body);
  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.startsWith("audio/wav")) {
    throw new LocalVoxCpm2ServerError(
      "VoxCPM2 (local): the server did not answer with a WAV",
      "rejected",
      null,
    );
  }
  return new Uint8Array(await response.arrayBuffer());
}

export interface LocalVoxCpm2BatchTtsBody {
  texts: string[];
  seed: number;
  reference_sha256: string;
  mode: VoxCpm2CloningMode;
  quality: VoxCpm2Quality;
  prompt_text?: string;
  denoise?: boolean;
  lora_id?: string;
}

export async function requestLocalVoxCpm2BatchSpeech(
  serverUrl: string,
  body: LocalVoxCpm2BatchTtsBody,
): Promise<string[]> {
  const response = await postJson(serverUrl, "/v1/tts/batch", body);
  const payload = (await response.json().catch(() => null)) as {
    wavs_base64?: unknown;
  } | null;
  const wavs = payload?.wavs_base64;
  if (
    !Array.isArray(wavs) ||
    wavs.length !== body.texts.length ||
    !wavs.every((item): item is string => typeof item === "string" && item.length > 0)
  ) {
    throw new LocalVoxCpm2ServerError(
      "VoxCPM2 (local): the server returned an unexpected batch response",
      "rejected",
      null,
    );
  }
  return wavs;
}

export function isMissingLocalVoxCpm2Voice(error: unknown): boolean {
  return error instanceof LocalVoxCpm2ServerError && error.status === 409;
}
