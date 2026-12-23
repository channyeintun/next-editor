import { base64ToBytes } from "../../../shared/base64";
import {
  isVoxCpm2ReferenceReady,
  MAX_SAMPLE_SECONDS,
  MIN_VOXCPM2_REFERENCE_SECONDS,
  type SavedCustomVoice,
} from "../customVoices";
import {
  voxCpm2PreparedTextOf,
  voxCpm2ReferencePayloadOf,
  voxCpm2TextLengthError,
} from "../modalVoxCpm2Synth";
import { localVoxCpm2ProfileOf, type LocalVoxCpm2VoiceProfile } from "../profiles";
import type { DialogSynthProvider } from "../synthProvider";
import { trimWavSilence } from "../wav";
import {
  fetchLocalVoxCpm2ServerModel,
  isMissingLocalVoxCpm2Voice,
  LocalVoxCpm2ServerError,
  localVoxCpm2ServerUrl,
  registerLocalVoxCpm2Voice,
  requestLocalVoxCpm2BatchSpeech,
  requestLocalVoxCpm2Speech,
  type LocalVoxCpm2ServerReport,
} from "./localServer";
import { syncSha256Hex, type VoxCpm2SynthesisOptions } from "./options";
import {
  VOXCPM2_MAX_BATCH_ITEMS,
  VOXCPM2_MAX_SEED,
  type VoxCpm2CloningMode,
  type VoxCpm2Quality,
} from "./protocol";

/**
 * On-device VoxCPM2 synthesis adapter (`scripts/voxcpm2.sh` /
 * `scripts/voxcpm2_server.py`). Mirrors `howardSynth.ts`: registers the
 * narrator reference once per server instance (which builds and caches the
 * AudioVAE `prompt_cache`), supports single and batched synthesis, and
 * exposes deterministic seed retries (`synthesizeAttempt`) so optional Raj
 * 0.6B verification automatically retries mismatched takes at zero cost.
 */

const registeredVoices = new Map<string, Promise<string>>();

export function localVoxCpm2NarrationProfileOf(
  voice: SavedCustomVoice | null,
  server: LocalVoxCpm2ServerReport,
  options?: VoxCpm2SynthesisOptions,
): LocalVoxCpm2VoiceProfile {
  if (server.modelId === null) {
    throw new Error(server.reason ?? "Start the local VoxCPM2 server on this computer first.");
  }
  if (!voice || !isVoxCpm2ReferenceReady(voice)) {
    throw new Error(
      `VoxCPM2 narration requires a ${MIN_VOXCPM2_REFERENCE_SECONDS}–${MAX_SAMPLE_SECONDS}s narrator reference. Record or upload one first.`,
    );
  }
  return localVoxCpm2ProfileOf(voice, server.modelId, options);
}

function registrationKeyOf(
  serverUrl: string,
  profile: LocalVoxCpm2VoiceProfile,
  promptText: string | undefined,
): string {
  return [
    serverUrl,
    profile.referenceVoiceId,
    profile.referenceVoiceSha256,
    promptText ?? "",
    profile.denoiseReference ? "denoise" : "raw",
  ].join("|");
}

async function ensureVoiceRegistered(
  serverUrl: string,
  profile: LocalVoxCpm2VoiceProfile,
): Promise<{ referenceSha256: string; promptText?: string }> {
  const { wavBase64, promptText } = await voxCpm2ReferencePayloadOf(profile);
  const referenceSha256 = syncSha256Hex(wavBase64);
  const key = registrationKeyOf(serverUrl, profile, promptText);
  let registration = registeredVoices.get(key);
  if (!registration) {
    registration = registerLocalVoxCpm2Voice(serverUrl, {
      referenceSha256,
      wavBase64,
      promptText,
      denoise: profile.denoiseReference,
    }).then(() => referenceSha256);
    registration.catch(() => registeredVoices.delete(key));
    registeredVoices.set(key, registration);
  }
  return { referenceSha256: await registration, promptText };
}

function modeAndQualityOf(profile: LocalVoxCpm2VoiceProfile): {
  mode: VoxCpm2CloningMode;
  quality: VoxCpm2Quality;
} {
  return {
    mode: profile.cloningMode ?? "v1",
    quality: profile.inferenceTimesteps === 16 ? "hq" : "standard",
  };
}

function retrySeedOf(baseSeed: number, attempt: number): number {
  if (attempt === 0) return baseSeed;
  const normalized = Math.abs(Math.trunc(baseSeed));
  return (normalized + attempt) % (VOXCPM2_MAX_SEED + 1);
}

/** Synthesize one dialog on the local VoxCPM2 server, re-registering once on 409. */
export async function synthesizeLocalVoxCpm2Wav(
  profile: LocalVoxCpm2VoiceProfile,
  speechText: string,
  seed: number,
): Promise<Uint8Array> {
  const preparedText = voxCpm2PreparedTextOf(profile, speechText);
  const tooLong = voxCpm2TextLengthError(preparedText);
  if (tooLong) {
    throw new Error(`VoxCPM2 (local): ${tooLong}`);
  }
  const serverUrl = localVoxCpm2ServerUrl();
  const { mode, quality } = modeAndQualityOf(profile);

  const speak = async () => {
    const { referenceSha256, promptText } = await ensureVoiceRegistered(serverUrl, profile);
    return requestLocalVoxCpm2Speech(serverUrl, {
      text: preparedText,
      seed,
      reference_sha256: referenceSha256,
      mode,
      quality,
      ...(promptText ? { prompt_text: promptText } : {}),
      ...(profile.denoiseReference ? { denoise: true } : {}),
      ...(profile.loraId ? { lora_id: profile.loraId } : {}),
    });
  };

  try {
    return await speak();
  } catch (error) {
    if (!isMissingLocalVoxCpm2Voice(error)) throw error;
    const { promptText } = await voxCpm2ReferencePayloadOf(profile);
    registeredVoices.delete(registrationKeyOf(serverUrl, profile, promptText));
    return speak();
  }
}

/** Synthesize a batch of dialogs on the local VoxCPM2 server in chunks of up to 8. */
export async function synthesizeLocalVoxCpm2BatchWavs(
  profile: LocalVoxCpm2VoiceProfile,
  speechTexts: readonly string[],
  seed: number,
): Promise<Uint8Array[]> {
  if (speechTexts.length === 0) return [];
  if (speechTexts.length === 1) {
    return [await synthesizeLocalVoxCpm2Wav(profile, speechTexts[0], seed)];
  }
  const preparedTexts = speechTexts.map((text) => voxCpm2PreparedTextOf(profile, text));
  for (const preparedText of preparedTexts) {
    const tooLong = voxCpm2TextLengthError(preparedText);
    if (tooLong) {
      throw new Error(`VoxCPM2 (local): ${tooLong}`);
    }
  }
  const serverUrl = localVoxCpm2ServerUrl();
  const { mode, quality } = modeAndQualityOf(profile);
  const out: Uint8Array[] = [];

  for (let start = 0; start < preparedTexts.length; start += VOXCPM2_MAX_BATCH_ITEMS) {
    const chunk = preparedTexts.slice(start, start + VOXCPM2_MAX_BATCH_ITEMS);
    if (chunk.length === 1) {
      out.push(await synthesizeLocalVoxCpm2Wav(profile, speechTexts[start], seed));
      continue;
    }
    const callBatch = async () => {
      const { referenceSha256, promptText } = await ensureVoiceRegistered(serverUrl, profile);
      return requestLocalVoxCpm2BatchSpeech(serverUrl, {
        texts: chunk,
        seed,
        reference_sha256: referenceSha256,
        mode,
        quality,
        ...(promptText ? { prompt_text: promptText } : {}),
        ...(profile.denoiseReference ? { denoise: true } : {}),
        ...(profile.loraId ? { lora_id: profile.loraId } : {}),
      });
    };
    try {
      const wavsBase64 = await callBatch();
      out.push(...wavsBase64.map((encoded) => base64ToBytes(encoded)));
    } catch (error) {
      if (isMissingLocalVoxCpm2Voice(error)) {
        const { promptText } = await voxCpm2ReferencePayloadOf(profile);
        registeredVoices.delete(registrationKeyOf(serverUrl, profile, promptText));
        const wavsBase64 = await callBatch();
        out.push(...wavsBase64.map((encoded) => base64ToBytes(encoded)));
      } else if (error instanceof LocalVoxCpm2ServerError && error.status === 404) {
        for (let i = start; i < start + chunk.length; i += 1) {
          out.push(await synthesizeLocalVoxCpm2Wav(profile, speechTexts[i], seed));
        }
      } else {
        throw error;
      }
    }
  }

  return out;
}

async function prepareLocalServer(profile: LocalVoxCpm2VoiceProfile): Promise<void> {
  const serverUrl = localVoxCpm2ServerUrl();
  const model = await fetchLocalVoxCpm2ServerModel(serverUrl);
  if (model !== profile.serverModelId) {
    throw new Error(
      `VoxCPM2 (local): the server at ${serverUrl} now runs "${model}", not "${profile.serverModelId}" — check the server in the Render tab, then render again`,
    );
  }
  await ensureVoiceRegistered(serverUrl, profile);
}

/** Reset page-level voice registration cache (for tests). */
export function clearLocalVoxCpm2VoiceCache(): void {
  registeredVoices.clear();
}

export function localVoxCpm2SynthProvider(
  profile: LocalVoxCpm2VoiceProfile,
  buildSeed: number,
): DialogSynthProvider {
  return {
    sampleRate: profile.sampleRate,
    mimeType: profile.mimeType,
    seed: buildSeed,
    retryCachedOnVerificationMismatch: true,
    preload: () => prepareLocalServer(profile),
    synthesize: async (speechText) => ({
      wav: await synthesizeLocalVoxCpm2Wav(profile, speechText, buildSeed),
      hitFrameCap: false,
    }),
    synthesizeAttempt: async (speechText, attempt) => ({
      wav: await synthesizeLocalVoxCpm2Wav(profile, speechText, retrySeedOf(buildSeed, attempt)),
      hitFrameCap: false,
    }),
    synthesizeBatch: async (speechTexts) =>
      (await synthesizeLocalVoxCpm2BatchWavs(profile, speechTexts, buildSeed)).map((wav) => ({
        wav,
        hitFrameCap: false,
      })),
    prepareTake: trimWavSilence,
  };
}
