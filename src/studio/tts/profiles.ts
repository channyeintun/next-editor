import { sha256HexOfJson } from "../hash";
import { ATHANLAB_TEXT_PREP_VERSION } from "./athanlab/textPrep";
import {
  HOWARD_MODEL,
  HOWARD_SAMPLE_RATE,
  HOWARD_SAMPLING,
  HOWARD_SYNTHESIS_VERSION,
} from "./howard/protocol";
import { POCKET_ENGINE_VERSION } from "./pocket/engineVersion";
import { POCKET_TEXT_PREP_VERSION } from "./pocket/textPrep";

/**
 * TTS provider surface (docs/agent-lesson-production.md §6). A voice profile
 * pins provider + voice + settings; the request hash over (profile, speech
 * text, lexicon version, seed) content-addresses each synthesized dialog, so
 * a narration segment is synthesized once and every later build reuses
 * identical bytes from the cache.
 *
 * `pocket-tts-web` runs Kyutai's English model in the page over
 * onnxruntime-web. `voxcpm2-modal` calls the authenticated first-party Worker
 * proxy, which is separately authorized by a per-user D1 flag. `athanlab`
 * calls the first-party Worker too, which speaks to AthanLab with the user's
 * own API key, stored encrypted server-side. `howard-local` calls a server on
 * the author's own computer. Provider credentials are deliberately absent
 * from profiles and request hashes.
 */

export interface PocketVoiceProfile {
  id: string;
  providerId: "pocket-tts-web";
  /** Immutable (revision-pinned) base URL of the exported ONNX bundle. */
  bundleBaseUrl: string;
  bundleName: string;
  /** onnxruntime-web release the bundle runs on — see POCKET_ONNX_RUNTIME_VERSION. */
  onnxRuntimeVersion: string;
  /** Built-in voice name from voices.bin, or "custom" for a cloned voice. */
  voice: string;
  /** Cloned voice: the locally stored reference sample this profile uses. */
  customVoiceId?: string;
  /** Cloned voice: sample content hash — keys the synthesis cache. */
  customVoiceSha256?: string;
  sampleRate: 24000;
  mimeType: "audio/wav";
}

export interface ModalVoxCpm2VoiceProfile {
  id: string;
  providerId: "voxcpm2-modal";
  model: "openbmb/VoxCPM2";
  /** Immutable Hugging Face model revision baked into the Modal image. */
  modelRevision: string;
  /** Pinned inference package baked into the Modal image. */
  packageVersion: string;
  /**
   * Server-pinned prompt version controlling the narrator's delivery. The
   * prompt text itself lives in integrations/modal/voxcpm2_tts.py and never
   * crosses the wire; this id exists so the prompt version reaches
   * `ttsRequestHash`. Bump it in lockstep with that text, or cached dialogs
   * keep replaying the old delivery.
   *
   * v2 (2026-07-28): conversational — v1's "educator"/"steady pace" phrasing
   * made the model read the script aloud rather than talk through it.
   * v3 (2026-07-28): defers rate, energy, and pitch to the reference
   * recording — v2's mood words made the delivery soft, slow, and sleepy.
   */
  voiceDesignId: "burmese-educator-v3";
  /** Browser-local reference sample used to keep one speaker across dialogs. */
  referenceVoiceId?: string;
  /** Reference sample hash — keys the synthesis cache without embedding audio. */
  referenceVoiceSha256?: string;
  referenceSampleRate: 24000;
  cfgValue: 2;
  inferenceTimesteps: 10;
  sampleRate: 48000;
  mimeType: "audio/wav";
}

/**
 * AthanLab (https://athanlab.com) Burmese narration, bought per dialog with
 * the user's own API key. Like cloned voices it is a render-time choice, not a
 * registry entry: the voice comes from the user's AthanLab account. The Worker
 * fixes every request setting except the text and the voice, and the fields
 * here mirror those settings so a change to any of them re-keys the cache.
 */
export interface AthanLabVoiceProfile {
  /** `athanlab-${voiceId}`. */
  id: string;
  providerId: "athanlab";
  /** AthanLab voice id, pinned so every dialog keeps one speaker. */
  voiceId: string;
  outputFormat: "wav";
  numberMode: "smart";
  /** Version of the text sent for a speech text (athanlab/textPrep.ts). */
  textPrepVersion: typeof ATHANLAB_TEXT_PREP_VERSION;
  /**
   * AthanLab does not document its WAV's rate, so every take is normalized
   * to this rate in the page (athanlab/normalizeWav.ts).
   */
  sampleRate: 48000;
  mimeType: "audio/wav";
}

/**
 * Howard 0.6B, a Burmese fine-tune of Qwen3-TTS, on the author's own computer
 * (tts/howard/). Like the other reference voices it is a render-time choice,
 * not a registry entry: the speaker comes from a narrator recording in this
 * browser, and the model from the server the author runs.
 */
export interface HowardVoiceProfile {
  /** `howard-${serverModelId}-reference-${referenceVoiceSha256}`. */
  id: string;
  providerId: "howard-local";
  model: typeof HOWARD_MODEL;
  /**
   * The talker the author's server loaded, as the server names it (its GGUF
   * file name, or its `--alias`). The 8-bit and the 4-bit talker speak
   * differently, so it keys the cache.
   */
  serverModelId: string;
  /** Browser-local reference sample the speaker is taken from. */
  referenceVoiceId: string;
  /** Reference sample hash — keys the synthesis cache without embedding audio. */
  referenceVoiceSha256: string;
  /**
   * How the reference conditions the model: its speaker embedding alone. A
   * transcript-conditioned mode would be another value here.
   */
  cloning: "speaker-embedding";
  /** The request settings the adapter sends with every dialog. */
  sampling: typeof HOWARD_SAMPLING;
  /** Version of Howard's chunking/pause/retry synthesis pipeline; re-keys only Howard takes. */
  synthesisVersion: typeof HOWARD_SYNTHESIS_VERSION;
  sampleRate: typeof HOWARD_SAMPLE_RATE;
  mimeType: "audio/wav";
}

export type VoiceProfile =
  | PocketVoiceProfile
  | ModalVoxCpm2VoiceProfile
  | AthanLabVoiceProfile
  | HowardVoiceProfile;

/** The exported pocket-tts ONNX bundle; its name is part of every Pocket request hash. */
const POCKET_BUNDLE_NAME = "english_2026-04";
const POCKET_BUNDLE_BASE = `https://huggingface.co/spaces/KevinAHM/pocket-tts-web/resolve/d0c0c79b7712256a32d691c67f20b8ae2e020d00/onnx/${POCKET_BUNDLE_NAME}`;

/**
 * The onnxruntime-web release pocket-tts synthesizes on, kept equal to the
 * package.json pin. Its kernels and graph fusions shape the samples themselves —
 * 1.20.1 → 1.30.0 changed every sample of a dialog and can move the frame where
 * speech ends — so, like the bundle revision, it keys the synthesis cache.
 */
export const POCKET_ONNX_RUNTIME_VERSION = "1.31.1";

/** The built-in English voice; cloned voices are this profile with their own sample. */
const POCKET_ALBA_PROFILE: PocketVoiceProfile = {
  id: "pocket-alba-v1",
  providerId: "pocket-tts-web",
  bundleBaseUrl: POCKET_BUNDLE_BASE,
  bundleName: POCKET_BUNDLE_NAME,
  onnxRuntimeVersion: POCKET_ONNX_RUNTIME_VERSION,
  voice: "alba",
  sampleRate: 24000,
  mimeType: "audio/wav",
};

export const MODAL_VOXCPM2_BURMESE_PROFILE: ModalVoxCpm2VoiceProfile = {
  id: "modal-voxcpm2-burmese-v1",
  providerId: "voxcpm2-modal",
  model: "openbmb/VoxCPM2",
  modelRevision: "bffb3df5a29440629464e5e839f4d214c8714c3d",
  packageVersion: "2.0.3",
  voiceDesignId: "burmese-educator-v3",
  referenceSampleRate: 24000,
  cfgValue: 2,
  inferenceTimesteps: 10,
  sampleRate: 48000,
  mimeType: "audio/wav",
};

export const VOICE_PROFILES: Record<string, VoiceProfile> = {
  [POCKET_ALBA_PROFILE.id]: POCKET_ALBA_PROFILE,
  [MODAL_VOXCPM2_BURMESE_PROFILE.id]: MODAL_VOXCPM2_BURMESE_PROFILE,
};

/** Bind the server-pinned Burmese narrator style to one browser-local speaker. */
export function modalVoxCpm2BurmeseProfileOf(voice: {
  id: string;
  sampleSha256: string;
}): ModalVoxCpm2VoiceProfile {
  return {
    ...MODAL_VOXCPM2_BURMESE_PROFILE,
    id: `${MODAL_VOXCPM2_BURMESE_PROFILE.id}-reference-${voice.sampleSha256}`,
    referenceVoiceId: voice.id,
    referenceVoiceSha256: voice.sampleSha256,
  };
}

/**
 * Profile for a locally cloned voice (pocket-tts voice cloning). Not in the
 * static registry — cloned voices live in this browser's IndexedDB and are a
 * render-time choice; scripts keep pinning built-in profiles.
 */
export function customVoiceProfileOf(voice: {
  id: string;
  sampleSha256: string;
}): PocketVoiceProfile {
  return {
    ...POCKET_ALBA_PROFILE,
    id: `pocket-custom-${voice.id}`,
    voice: "custom",
    customVoiceId: voice.id,
    customVoiceSha256: voice.sampleSha256,
  };
}

/** Profile for one AthanLab voice of the signed-in user's account. */
export function athanLabProfileOf(voiceId: string): AthanLabVoiceProfile {
  return {
    id: `athanlab-${voiceId}`,
    providerId: "athanlab",
    voiceId,
    outputFormat: "wav",
    numberMode: "smart",
    textPrepVersion: ATHANLAB_TEXT_PREP_VERSION,
    sampleRate: 48000,
    mimeType: "audio/wav",
  };
}

/** Bind Howard, as the author's server runs it, to one browser-local speaker. */
export function howardProfileOf(
  voice: { id: string; sampleSha256: string },
  serverModelId: string,
): HowardVoiceProfile {
  return {
    id: `howard-${serverModelId}-reference-${voice.sampleSha256}`,
    providerId: "howard-local",
    model: HOWARD_MODEL,
    serverModelId,
    referenceVoiceId: voice.id,
    referenceVoiceSha256: voice.sampleSha256,
    cloning: "speaker-embedding",
    sampling: HOWARD_SAMPLING,
    synthesisVersion: HOWARD_SYNTHESIS_VERSION,
    sampleRate: HOWARD_SAMPLE_RATE,
    mimeType: "audio/wav",
  };
}

export function requireVoiceProfile(id: string): VoiceProfile {
  // Object.hasOwn so an id like "constructor" misses rather than resolving to
  // an inherited member and slipping past the falsy guard below.
  const profile = Object.hasOwn(VOICE_PROFILES, id) ? VOICE_PROFILES[id] : undefined;
  if (!profile) {
    throw new Error(
      `Unknown voice profile "${id}" — known: ${Object.keys(VOICE_PROFILES).join(", ")}`,
    );
  }
  return profile;
}

export interface TtsRequest {
  profile: VoiceProfile;
  speechText: string;
  lexiconVersion: number;
  /** Shared narration seed for deterministic providers. */
  seed?: number;
}

/**
 * Synthesis pipeline version, folded into every request hash so cached dialogs
 * are regenerated when an audio-affecting contract changes.
 *
 * v1: per-dialog silence trimming
 * v2: one deterministic noise seed shared by every dialog in a render
 * v3: mandatory reference-voice identity for Modal VoxCPM2 narration
 */
export const TTS_PIPELINE_VERSION = 3;

/** Content address of one synthesis request; the cache key for its audio. */
export function ttsRequestHash(request: TtsRequest): Promise<string> {
  return sha256HexOfJson({
    profile: request.profile,
    speechText: request.speechText,
    lexiconVersion: request.lexiconVersion,
    seed: request.seed,
    pipelineVersion: TTS_PIPELINE_VERSION,
    // Pocket turns speech text into its prompt in the page, so a prompt change
    // there must re-key only Pocket dialogs. Omitted (and so absent from the
    // canonical JSON) for every other provider: bumping the shared pipeline
    // version instead would discard paid VoxCPM2 takes whose request is
    // unchanged.
    pocketTextPrepVersion:
      request.profile.providerId === "pocket-tts-web" ? POCKET_TEXT_PREP_VERSION : undefined,
    // Likewise for the in-page engine's audio: a fix there re-keys only the
    // (free, local) Pocket dialogs.
    pocketEngineVersion:
      request.profile.providerId === "pocket-tts-web" ? POCKET_ENGINE_VERSION : undefined,
  });
}
