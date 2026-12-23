import { base64ToBytes, bytesToBase64 } from "../../shared/base64";
import {
  getCustomVoice,
  isVoxCpm2ReferenceReady,
  MAX_SAMPLE_SECONDS,
  MIN_VOXCPM2_REFERENCE_SECONDS,
} from "./customVoices";
import type { LocalVoxCpm2VoiceProfile, ModalVoxCpm2VoiceProfile } from "./profiles";
import type { DialogSynthProvider } from "./synthProvider";
import { syncSha256Hex } from "./voxcpm2/options";
import {
  VOXCPM2_MAX_BATCH_ITEMS,
  VOXCPM2_MAX_TEXT_CHARS,
  type VoxCpm2CloningMode,
  type VoxCpm2Quality,
} from "./voxcpm2/protocol";
import { prepareVoxCpm2Text, sanitizeVoxCpm2LeadingParentheses } from "./voxcpm2/textPrep";
import { encodeWavPcm16, floatTo16BitPcm, trimWavSilence } from "./wav";
import {
  DROPPED_CONNECTION_ATTEMPTS,
  postStudioTtsJson,
  postStudioTtsWav,
  retryDroppedConnection,
} from "./workerTts";

const referenceAudioCache = new Map<string, Promise<string>>();

export type VoxCpm2ReferenceProfile = Pick<
  ModalVoxCpm2VoiceProfile | LocalVoxCpm2VoiceProfile,
  | "referenceVoiceId"
  | "referenceVoiceSha256"
  | "referenceSampleRate"
  | "cloningMode"
  | "referenceTranscriptSha256"
>;

/**
 * Prepare speech text for VoxCPM2 according to the profile: `v2` / `ultimate`
 * run versioned deterministic text prep (keeping Python `normalize=False`),
 * while classic `v1` leaves text verbatim except unwrapping a leading `(...)`
 * so spoken text can never be parsed as a style-control instruction.
 */
export function voxCpm2PreparedTextOf(
  profile: Pick<ModalVoxCpm2VoiceProfile | LocalVoxCpm2VoiceProfile, "textPrepVersion">,
  speechText: string,
): string {
  return profile.textPrepVersion !== undefined
    ? prepareVoxCpm2Text(speechText)
    : sanitizeVoxCpm2LeadingParentheses(speechText);
}

/**
 * The narrator's reference recording as every VoxCPM2 synthesizer takes it: a
 * mono 24 kHz PCM16 WAV in base64. Throws when the recording is not in this
 * browser, or cannot serve as a reference.
 */
export async function voxCpm2ReferenceWavBase64(
  profile: Pick<
    ModalVoxCpm2VoiceProfile | LocalVoxCpm2VoiceProfile,
    "referenceVoiceId" | "referenceVoiceSha256" | "referenceSampleRate"
  >,
): Promise<string> {
  const referenceVoiceId = profile.referenceVoiceId;
  const referenceVoiceSha256 = profile.referenceVoiceSha256;
  if (!referenceVoiceId || !referenceVoiceSha256) {
    throw new Error("VoxCPM2 narration requires a recorded reference voice");
  }
  const key = `${referenceVoiceId}|${referenceVoiceSha256}`;
  let promise = referenceAudioCache.get(key);
  if (!promise) {
    promise = (async () => {
      const voice = await getCustomVoice(referenceVoiceId);
      if (!voice || voice.sampleSha256 !== referenceVoiceSha256) {
        throw new Error(
          `Reference voice "${referenceVoiceId}" is not in this browser — record or upload it again`,
        );
      }
      if (voice.sampleRate !== profile.referenceSampleRate) {
        throw new Error(
          `Reference voice uses ${voice.sampleRate}Hz audio; expected ${profile.referenceSampleRate}Hz`,
        );
      }
      if (!isVoxCpm2ReferenceReady(voice)) {
        throw new Error(
          `VoxCPM2 narration requires ${MIN_VOXCPM2_REFERENCE_SECONDS}–${MAX_SAMPLE_SECONDS}s of reference speech`,
        );
      }
      return bytesToBase64(
        encodeWavPcm16(floatTo16BitPcm(voice.samples), profile.referenceSampleRate),
      );
    })();
    promise.catch(() => referenceAudioCache.delete(key));
    referenceAudioCache.set(key, promise);
  }
  return promise;
}

/**
 * Load the reference WAV base64 and, for Ultimate Cloning profiles, the
 * matching verbatim transcript from browser storage.
 */
export async function voxCpm2ReferencePayloadOf(
  profile: VoxCpm2ReferenceProfile,
): Promise<{ wavBase64: string; promptText?: string }> {
  const wavBase64 = await voxCpm2ReferenceWavBase64(profile);
  if (profile.cloningMode !== "ultimate") {
    return { wavBase64 };
  }
  const voice = profile.referenceVoiceId ? await getCustomVoice(profile.referenceVoiceId) : null;
  const promptText = voice?.transcript?.replace(/\s+/g, " ").trim() ?? "";
  if (!promptText) {
    throw new Error(
      "Ultimate Cloning requires a transcript for the selected narrator reference voice — add one or click Transcribe with Raj",
    );
  }
  const actualSha = voice?.transcriptSha256 ?? syncSha256Hex(promptText);
  if (profile.referenceTranscriptSha256 && actualSha !== profile.referenceTranscriptSha256) {
    throw new Error(
      "The selected narrator voice's transcript changed since this render started — start the render again",
    );
  }
  return { wavBase64, promptText };
}

/**
 * Why no VoxCPM2 synthesizer takes this dialog, or null: each counts the
 * trimmed text and refuses one over the shared limit.
 */
export function voxCpm2TextLengthError(speechText: string): string | null {
  const length = speechText.trim().length;
  return length > VOXCPM2_MAX_TEXT_CHARS
    ? `this dialog is ${length} characters long, and VoxCPM2 speaks at most ${VOXCPM2_MAX_TEXT_CHARS} per request — split it with a [[mark:…]]`
    : null;
}

function modalRequestExtrasOf(
  profile: ModalVoxCpm2VoiceProfile,
  promptText: string | undefined,
): Record<string, unknown> {
  const mode: VoxCpm2CloningMode = profile.cloningMode ?? "v1";
  const quality: VoxCpm2Quality = profile.inferenceTimesteps === 16 ? "hq" : "standard";
  const extras: Record<string, unknown> = {};
  if (mode !== "v1") extras.mode = mode;
  if (mode === "ultimate" && promptText) extras.promptText = promptText;
  if (quality === "hq") extras.quality = quality;
  if (profile.denoiseReference) extras.denoise = true;
  if (profile.loraId) extras.loraId = profile.loraId;
  return extras;
}

/**
 * Synthesize one dialog through the same-origin Worker. The profile is used for
 * cache identity and local validation only: model settings and Modal
 * credentials are fixed server-side, so browser input cannot select arbitrary
 * infrastructure or inference code.
 */
export async function synthesizeModalVoxCpm2Wav(
  profile: ModalVoxCpm2VoiceProfile,
  speechText: string,
  seed: number,
): Promise<Uint8Array> {
  const preparedText = voxCpm2PreparedTextOf(profile, speechText);
  // Refusing here names the fix and skips uploading the reference voice for a
  // request the Worker would refuse.
  const tooLong = voxCpm2TextLengthError(preparedText);
  if (tooLong) {
    throw new Error(`VoxCPM2 narration: ${tooLong}`);
  }
  const { wavBase64: referenceAudioBase64, promptText } = await voxCpm2ReferencePayloadOf(profile);
  const body = JSON.stringify({
    text: preparedText,
    seed,
    referenceAudioBase64,
    ...modalRequestExtrasOf(profile, promptText),
  });

  return retryDroppedConnection(
    () => requestSynthesis(body),
    (error) =>
      new Error(
        `VoxCPM2 narration: the connection failed ${DROPPED_CONNECTION_ATTEMPTS} times (${error.message})`,
        { cause: error },
      ),
  );
}

/**
 * Synthesize a batch of dialogs through the Worker's `/api/studio/tts/voxcpm2/batch`
 * route in chunks of at most `VOXCPM2_MAX_BATCH_ITEMS`, amortizing GPU job spawn
 * and polling overhead while keeping identical per-dialog seeds. Falls back to
 * single-dialog requests if a rolling-deploy Worker answers HTTP 404.
 */
export async function synthesizeModalVoxCpm2BatchWavs(
  profile: ModalVoxCpm2VoiceProfile,
  speechTexts: readonly string[],
  seed: number,
): Promise<Uint8Array[]> {
  if (speechTexts.length === 0) return [];
  if (speechTexts.length === 1) {
    return [await synthesizeModalVoxCpm2Wav(profile, speechTexts[0], seed)];
  }
  const preparedTexts = speechTexts.map((text) => voxCpm2PreparedTextOf(profile, text));
  for (const preparedText of preparedTexts) {
    const tooLong = voxCpm2TextLengthError(preparedText);
    if (tooLong) {
      throw new Error(`VoxCPM2 narration: ${tooLong}`);
    }
  }
  const { wavBase64: referenceAudioBase64, promptText } = await voxCpm2ReferencePayloadOf(profile);
  const extras = modalRequestExtrasOf(profile, promptText);
  const out: Uint8Array[] = [];

  for (let start = 0; start < preparedTexts.length; start += VOXCPM2_MAX_BATCH_ITEMS) {
    const chunk = preparedTexts.slice(start, start + VOXCPM2_MAX_BATCH_ITEMS);
    if (chunk.length === 1) {
      out.push(await synthesizeModalVoxCpm2Wav(profile, speechTexts[start], seed));
      continue;
    }
    const body = JSON.stringify({
      texts: chunk,
      seed,
      referenceAudioBase64,
      ...extras,
    });
    const batchResult = await retryDroppedConnection(
      () => requestBatchSynthesis(body, chunk.length),
      (error) =>
        new Error(
          `VoxCPM2 narration: the connection failed ${DROPPED_CONNECTION_ATTEMPTS} times (${error.message})`,
          { cause: error },
        ),
    );
    if (batchResult === "fallback-single") {
      for (let i = start; i < start + chunk.length; i += 1) {
        out.push(await synthesizeModalVoxCpm2Wav(profile, speechTexts[i], seed));
      }
    } else {
      out.push(...batchResult);
    }
  }

  return out;
}

/**
 * Trim the lead-in and tail silence VoxCPM2 leaves around the speech, the way
 * every provider's takes are (see trimSilence), so speech starts where the
 * schedule puts the dialog. Neither Modal nor the Worker trims, and the dialog
 * cache keeps the take as returned, so this runs on every build.
 */
export function prepareModalVoxCpm2Take(wav: Uint8Array): Uint8Array {
  return trimWavSilence(wav);
}

/** The Director's Modal VoxCPM2 provider: the script's seed goes to Modal as it is. */
export function voxCpm2SynthProvider(
  profile: ModalVoxCpm2VoiceProfile,
  buildSeed: number,
): DialogSynthProvider {
  return {
    sampleRate: profile.sampleRate,
    mimeType: profile.mimeType,
    seed: buildSeed,
    // The first synthesis request intentionally owns any scale-to-zero
    // cold start; a separate preload request would spend Modal credits
    // without producing reusable audio.
    preload: async () => undefined,
    synthesize: async (speechText) => ({
      wav: await synthesizeModalVoxCpm2Wav(profile, speechText, buildSeed),
      hitFrameCap: false,
    }),
    synthesizeBatch: async (speechTexts) =>
      (await synthesizeModalVoxCpm2BatchWavs(profile, speechTexts, buildSeed)).map((wav) => ({
        wav,
        hitFrameCap: false,
      })),
    prepareTake: prepareModalVoxCpm2Take,
  };
}

async function requestSynthesis(body: string): Promise<Uint8Array> {
  const result = await postStudioTtsWav("voxcpm2", body);
  if (result.kind === "error") {
    throw new Error(`VoxCPM2 narration: ${result.detail}`);
  }
  if (result.kind === "not-wav") {
    throw new Error("VoxCPM2 narration returned a non-WAV response");
  }
  return result.bytes;
}

async function requestBatchSynthesis(
  body: string,
  expectedCount: number,
): Promise<Uint8Array[] | "fallback-single"> {
  const result = await postStudioTtsJson<{ wavsBase64?: unknown }>("voxcpm2/batch", body);
  if (result.kind === "error") {
    if (result.status === 404) return "fallback-single";
    throw new Error(`VoxCPM2 narration: ${result.detail}`);
  }
  if (result.kind === "not-json") {
    throw new Error("VoxCPM2 narration returned a non-JSON batch response");
  }
  const wavs = result.value?.wavsBase64;
  if (
    !Array.isArray(wavs) ||
    wavs.length !== expectedCount ||
    !wavs.every((item): item is string => typeof item === "string" && item.length > 0)
  ) {
    throw new Error("VoxCPM2 narration returned an incomplete batch response");
  }
  return wavs.map((encoded) => base64ToBytes(encoded));
}
