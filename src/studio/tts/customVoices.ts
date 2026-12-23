import { requestToPromise, transactionToPromise } from "../../storage/idb";
import { sha256Hex } from "../hash";
import {
  VOXCPM2_MAX_PROMPT_TEXT_CHARS,
  VOXCPM2_MAX_REFERENCE_SECONDS,
  VOXCPM2_MIN_REFERENCE_SECONDS,
  VOXCPM2_REFERENCE_SAMPLE_RATE,
} from "./voxcpm2Protocol";

/**
 * User reference voices, stored locally in IndexedDB as prepared 24 kHz mono
 * samples. Pocket-TTS derives its voice state entirely in the browser. When
 * explicitly selected for Burmese Modal narration, the same sample is sent
 * through the authenticated Worker to Modal for speaker conditioning, as the
 * input of each narration job. The Worker does not keep it; Modal stores each
 * job's input and keeps the job's audio for up to 7 days. Selected for Howard,
 * it goes only to the server the author runs on this computer.
 */

/** Stored samples are 24 kHz: what Pocket-TTS conditions on, what VoxCPM2's Worker requires, and Howard's own rate. */
export const VOICE_SAMPLE_RATE = VOXCPM2_REFERENCE_SAMPLE_RATE;
/** Reference sample bounds: enough voice to condition on, small enough to store. */
export const MIN_SAMPLE_SECONDS = 2;
/** VoxCPM2 needs a longer reference to preserve one speaker reliably. */
export const MIN_VOXCPM2_REFERENCE_SECONDS = VOXCPM2_MIN_REFERENCE_SECONDS;
/** A stored sample is sent as it is as a VoxCPM2 reference, so it keeps to the Worker's limit. */
export const MAX_SAMPLE_SECONDS = VOXCPM2_MAX_REFERENCE_SECONDS;

/**
 * Whether a narrator reference can condition Burmese VoxCPM2 narration: long
 * enough to keep one speaker, and within the stored-sample limit.
 */
export function isVoxCpm2ReferenceReady(voice: {
  samples: Float32Array;
  sampleRate: number;
}): boolean {
  const durationSeconds = voice.samples.length / voice.sampleRate;
  return durationSeconds >= MIN_VOXCPM2_REFERENCE_SECONDS && durationSeconds <= MAX_SAMPLE_SECONDS;
}

export interface SavedCustomVoice {
  id: string;
  name: string;
  createdAtIso: string;
  sampleRate: typeof VOICE_SAMPLE_RATE;
  samples: Float32Array;
  /** Content hash of the sample — part of the TTS cache key. */
  sampleSha256: string;
  /** Optional verbatim transcript of the reference clip (used for Ultimate Cloning). */
  transcript?: string;
  /** SHA-256 of the normalized transcript — keys Ultimate Cloning request hashes synchronously. */
  transcriptSha256?: string;
}

/** Normalize an optional reference transcript, enforcing the shared protocol limit. */
export function normalizeVoiceTranscript(raw: string | null | undefined): string | undefined {
  if (raw === null || raw === undefined) return undefined;
  const normalized = raw.replace(/\s+/g, " ").trim();
  if (!normalized) return undefined;
  if (normalized.length > VOXCPM2_MAX_PROMPT_TEXT_CHARS) {
    throw new Error(
      `Reference transcript is ${normalized.length} characters; keep it to ${VOXCPM2_MAX_PROMPT_TEXT_CHARS} characters or fewer`,
    );
  }
  return normalized;
}

const DB_NAME = "next-editor-studio-voices";
const STORE = "voices";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed"));
  });
}

/** Clamp a prepared sample to the supported bounds (trims the tail). */
export function clampVoiceSamples(samples: Float32Array, sampleRate: number): Float32Array {
  const min = MIN_SAMPLE_SECONDS * sampleRate;
  const max = MAX_SAMPLE_SECONDS * sampleRate;
  if (samples.length < min) {
    throw new Error(
      `Voice sample too short — record at least ${MIN_SAMPLE_SECONDS}s of clear speech`,
    );
  }
  return samples.length > max ? samples.slice(0, max) : samples;
}

/**
 * Decodes any browser-supported audio (wav/mp3/webm/ogg/…). At the device's
 * rate by default; at `sampleRate` when one is given, which keeps a long
 * lesson's narration to the size it is stored at.
 */
export async function decodeVoiceAudio(
  bytes: ArrayBuffer,
  sampleRate?: number,
): Promise<AudioBuffer> {
  if (sampleRate !== undefined) {
    // An offline context decodes at its own rate and needs no closing.
    return new OfflineAudioContext(1, 1, sampleRate).decodeAudioData(bytes.slice(0));
  }
  const probe = new AudioContext();
  try {
    return await probe.decodeAudioData(bytes.slice(0));
  } finally {
    await probe.close();
  }
}

/**
 * Renders `durationSeconds` of decoded audio from `startSeconds` (the whole
 * buffer by default) to the reference format: VOICE_SAMPLE_RATE mono float32,
 * channels mixed down. Not clamped to the sample bounds.
 */
export async function renderVoiceSamples(
  decoded: AudioBuffer,
  startSeconds = 0,
  durationSeconds = decoded.duration - startSeconds,
): Promise<Float32Array> {
  const targetLength = Math.ceil(durationSeconds * VOICE_SAMPLE_RATE);
  const offline = new OfflineAudioContext(1, targetLength, VOICE_SAMPLE_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start(0, startSeconds, durationSeconds);
  const rendered = await offline.startRendering();
  return rendered.getChannelData(0);
}

/**
 * Decode any browser-supported audio (wav/mp3/webm/…) and resample it to the
 * pocket-tts reference format: 24 kHz mono float32.
 */
export async function prepareVoiceSample(bytes: ArrayBuffer): Promise<Float32Array> {
  const decoded = await decodeVoiceAudio(bytes);
  return clampVoiceSamples(await renderVoiceSamples(decoded), VOICE_SAMPLE_RATE);
}

export async function saveCustomVoice(
  name: string,
  samples: Float32Array,
  rawTranscript?: string | null,
): Promise<SavedCustomVoice> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Give the voice a name");
  const transcript = normalizeVoiceTranscript(rawTranscript);
  const sampleSha256 = await sha256Hex(new Uint8Array(samples.buffer.slice(0)));
  const voice: SavedCustomVoice = {
    id: `${Date.now().toString(36)}-${sampleSha256.slice(0, 8)}`,
    name: trimmed,
    createdAtIso: new Date().toISOString(),
    sampleRate: VOICE_SAMPLE_RATE,
    samples,
    sampleSha256,
  };
  if (transcript !== undefined) {
    voice.transcript = transcript;
    voice.transcriptSha256 = await sha256Hex(new TextEncoder().encode(transcript));
  }
  const db = await openDb();
  try {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(voice);
    await transactionToPromise(tx);
  } finally {
    db.close();
  }
  return voice;
}

/** Update or clear the verbatim transcript of an existing reference voice without re-recording. */
export async function updateCustomVoiceTranscript(
  id: string,
  rawTranscript: string | null,
): Promise<SavedCustomVoice> {
  const transcript = normalizeVoiceTranscript(rawTranscript);
  const existing = await getCustomVoice(id);
  if (!existing) {
    throw new Error(`Reference voice "${id}" is not in this browser`);
  }
  const updated: SavedCustomVoice = {
    id: existing.id,
    name: existing.name,
    createdAtIso: existing.createdAtIso,
    sampleRate: existing.sampleRate,
    samples: existing.samples,
    sampleSha256: existing.sampleSha256,
  };
  if (transcript !== undefined) {
    updated.transcript = transcript;
    updated.transcriptSha256 = await sha256Hex(new TextEncoder().encode(transcript));
  }
  const db = await openDb();
  try {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(updated);
    await transactionToPromise(tx);
  } finally {
    db.close();
  }
  return updated;
}

export async function listCustomVoices(): Promise<SavedCustomVoice[]> {
  const db = await openDb();
  try {
    const all = await requestToPromise(
      db.transaction(STORE, "readonly").objectStore(STORE).getAll(),
    );
    return (all as SavedCustomVoice[]).sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
  } finally {
    db.close();
  }
}

export async function getCustomVoice(id: string): Promise<SavedCustomVoice | null> {
  const db = await openDb();
  try {
    const voice = await requestToPromise(
      db.transaction(STORE, "readonly").objectStore(STORE).get(id),
    );
    return (voice as SavedCustomVoice | undefined) ?? null;
  } finally {
    db.close();
  }
}

export async function deleteCustomVoice(id: string): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    await transactionToPromise(tx);
  } finally {
    db.close();
  }
}
