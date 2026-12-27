import { tinyAsrBatch } from "../../../speech/tinyasr/client";
import { MODEL_REVISION, RUNTIME_REVISION } from "../../../speech/tinyasr/revisions";
import type { AudioVerificationState } from "./settings";
import { speechSamples } from "../resample";
import type { CachedDialogWav } from "../dialogCache";
import type { DialogSynthProvider } from "../synthProvider";
import { decodeWavPcm16 } from "../wav";
import {
  fetchRajServerModel,
  rajModelBlockedReason,
  rajServerUrl,
  rajVerificationKeyOf,
  transcribeWithRaj,
} from "../raj/server";
import { formatMismatchWarning, verifyTranscript, type VerificationResult } from "./verify";

/**
 * Provider-agnostic narration audio verification.
 *
 * Works across every Studio TTS provider (Pocket-TTS, Howard, VoxCPM2,
 * AthanLab):
 * - Free local seedable providers retry mismatched takes automatically
 *   (chunk-level inside Howard, dialog-level for Pocket-TTS).
 * - Paid providers (VoxCPM2, AthanLab) synthesize once and verify locally
 *   without re-buying takes, surfacing any mismatch as a warning.
 */

const MAX_DIALOG_VERIFY_ATTEMPTS = 3;

export interface DialogAudioVerifier {
  /** Identifies the verifier model + contract version, stored in dialogCache headers. */
  readonly verifierKey: string;
  /** Load or check the recognizer before buying a take. */
  preload(): Promise<void>;
  /** Verify mono PCM16 audio against expected spoken text (and optional pre-lexicon display text). */
  verifyPcm(
    pcm: Int16Array,
    sampleRate: number,
    expectedText: string,
    displayText?: string,
  ): Promise<VerificationResult>;
  /** Format a human-readable warning when a take still disagrees with the script. */
  formatWarning(result: VerificationResult): string;
}

/** Build a Raj 0.6B verifier pinned to the model the author's server reported. */
export function createRajAudioVerifier(expectedModelId: string): DialogAudioVerifier {
  let preloaded = false;
  return {
    verifierKey: rajVerificationKeyOf(expectedModelId),
    async preload() {
      if (preloaded) return;
      const serverUrl = rajServerUrl();
      const liveModel = await fetchRajServerModel(serverUrl);
      if (liveModel !== expectedModelId) {
        throw new Error(
          `Raj: the server at ${serverUrl} now runs "${liveModel}", not "${expectedModelId}" — check the Raj server, then try again`,
        );
      }
      preloaded = true;
    },
    async verifyPcm(pcm, sampleRate, expectedText, displayText) {
      const transcript = await transcribeWithRaj(rajServerUrl(), pcm, sampleRate);
      return verifyTranscript(expectedText, transcript, displayText);
    },
    formatWarning: (result) => formatMismatchWarning(result, "Raj 0.6B"),
  };
}

function createTinyAsrAudioVerifier(locale: string): DialogAudioVerifier {
  const batch = tinyAsrBatch(locale);
  return {
    verifierKey: `TelegramMessenger/TinyASR@${MODEL_REVISION}@${RUNTIME_REVISION}@${locale}@v1`,
    preload: batch.preload,
    async verifyPcm(pcm, sampleRate, expectedText, displayText) {
      const transcript = await batch.transcribe(speechSamples(pcm, sampleRate));
      return verifyTranscript(expectedText, transcript, displayText);
    },
    formatWarning: (result) => formatMismatchWarning(result, "TinyASR"),
  };
}

/**
 * Resolve the active audio verifier from the panel's reported state, or
 * `undefined` when optional audio verification is turned off. Throws if
 * verification is enabled but no Raj model is known yet.
 */
export function audioVerifierOf(
  state: AudioVerificationState | undefined,
  locale: string,
): DialogAudioVerifier | undefined {
  if (!state?.enabled) return undefined;
  if (state.engine === "tinyasr") return createTinyAsrAudioVerifier(locale);
  const blocked = rajModelBlockedReason(state);
  if (blocked !== null || state.server.modelId === null) {
    throw new Error(
      blocked ?? "Start the Raj 0.6B server on this computer, or turn off audio verification.",
    );
  }
  return createRajAudioVerifier(state.server.modelId);
}

/**
 * Wrap any `DialogSynthProvider` (Pocket-TTS, VoxCPM2, AthanLab) with audio
 * verification. Free local seedable providers that implement `synthesizeAttempt`
 * retry mismatched takes up to 3 seeds and keep the lowest-CER take; paid or
 * non-seedable providers synthesize once and verify locally without extra cost.
 */
export function wrapProviderWithVerifier(
  provider: DialogSynthProvider,
  verifier: DialogAudioVerifier,
): DialogSynthProvider {
  const maxAttempts = provider.synthesizeAttempt ? MAX_DIALOG_VERIFY_ATTEMPTS : 1;

  const verifyOrRetryOne = async (
    initialTake: CachedDialogWav,
    speechText: string,
    displayText: string | undefined,
  ): Promise<CachedDialogWav> => {
    let bestTake: CachedDialogWav = initialTake;
    let bestResult: VerificationResult | null = null;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const raw =
        attempt === 0 || !provider.synthesizeAttempt
          ? initialTake
          : await provider.synthesizeAttempt(speechText, attempt);

      const prepared = provider.prepareTake(raw.wav);
      let decoded: ReturnType<typeof decodeWavPcm16>;
      try {
        decoded = decodeWavPcm16(prepared);
      } catch {
        // Let the caller's WAV validator reject malformed audio with its exact diagnostic.
        return raw;
      }
      if (decoded.sampleRate !== provider.sampleRate) {
        return raw;
      }
      const verification = await verifier.verifyPcm(
        decoded.pcm,
        decoded.sampleRate,
        speechText,
        displayText,
      );

      if (verification.passed) {
        return {
          wav: raw.wav,
          hitFrameCap: raw.hitFrameCap,
          verifiedBy: verifier.verifierKey,
        };
      }

      if (!bestResult || verification.cer < bestResult.cer) {
        bestTake = raw;
        bestResult = verification;
      }
    }

    const warning = verifier.formatWarning(bestResult!);
    return {
      wav: bestTake.wav,
      hitFrameCap: bestTake.hitFrameCap,
      verifiedBy: verifier.verifierKey,
      verificationWarning: warning,
    };
  };

  return {
    sampleRate: provider.sampleRate,
    mimeType: provider.mimeType,
    seed: provider.seed,
    retryCachedOnVerificationMismatch: provider.retryCachedOnVerificationMismatch,
    prepareTake: (wav) => provider.prepareTake(wav),
    async preload() {
      // Check the local verifier first so a missing model or server fails
      // before loading Pocket's ONNX bundle or buying a paid dialog.
      await verifier.preload();
      await provider.preload();
    },
    async synthesize(speechText, displayText) {
      const initial = await provider.synthesize(speechText, displayText);
      return verifyOrRetryOne(initial, speechText, displayText);
    },
    ...(provider.synthesizeBatch
      ? {
          synthesizeBatch: async (
            speechTexts: readonly string[],
            displayTexts?: readonly (string | undefined)[],
          ) => {
            const rawTakes = await provider.synthesizeBatch!(speechTexts, displayTexts);
            const verified: CachedDialogWav[] = [];
            for (let i = 0; i < rawTakes.length; i += 1) {
              verified.push(await verifyOrRetryOne(rawTakes[i], speechTexts[i], displayTexts?.[i]));
            }
            return verified;
          },
        }
      : {}),
  };
}
