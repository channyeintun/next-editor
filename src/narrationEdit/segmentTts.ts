import {
  narrationLanguageOf,
  narrationProviderLabel,
  type StudioNarrationProvider,
} from "../studio/narrationLanguage";
import { narrationLexiconFor, speechTextOf } from "../studio/script/lexicon";
import { createDialogSynthProvider } from "../studio/tts/createProvider";
import {
  isVoxCpm2ReferenceReady,
  MAX_SAMPLE_SECONDS,
  MIN_VOXCPM2_REFERENCE_SECONDS,
  type SavedCustomVoice,
} from "../studio/tts/customVoices";
import { HOWARD_SERVER_NOT_REPORTED, type HowardServerReport } from "../studio/tts/howard/server";
import { howardNarrationProfileOf } from "../studio/tts/howardSynth";
import { audioVerifierOf } from "../studio/tts/verification/audioVerifier";
import {
  verificationReadiness,
  type AudioVerificationState,
} from "../studio/tts/verification/settings";
import {
  athanLabProfileOf,
  customVoiceProfileOf,
  modalVoxCpm2BurmeseProfileOf,
  requireVoiceProfile,
  type VoiceProfile,
} from "../studio/tts/profiles";
import {
  VOXCPM2_LOCAL_SERVER_NOT_REPORTED,
  type LocalVoxCpm2ServerReport,
} from "../studio/tts/voxcpm2/localServer";
import { localVoxCpm2NarrationProfileOf } from "../studio/tts/voxcpm2/localSynth";
import type { VoxCpm2SynthesisOptions } from "../studio/tts/voxcpm2/options";
import { VOXCPM2_MAX_SEED } from "../studio/tts/voxcpm2Protocol";
import type { ReplacementAudio } from "./narrationSegments";
import {
  decodeBlobToMono,
  encodeSamplesToWavBlob,
  framesToMs,
  NARRATION_EDIT_SAMPLE_RATE,
} from "./narrationSplice";

export const DEFAULT_SEGMENT_TTS_SEED = 42;

export interface AthanLabSetupState {
  voice: { id: string; name: string } | null;
  ready: boolean;
  reason: string | null;
  configured: boolean;
}

export const ATHANLAB_SETUP_INITIAL: AthanLabSetupState = {
  voice: null,
  ready: false,
  reason: "Checking your AthanLab connection…",
  configured: false,
};

export interface StudioTtsSetupState {
  provider: StudioNarrationProvider;
  burmeseVoxCpm2Enabled: boolean;
  athanLabAvailable: boolean;
  athanLab: AthanLabSetupState;
  howardServer: HowardServerReport;
  voxCpm2LocalServer?: LocalVoxCpm2ServerReport;
  voxCpm2Options?: VoxCpm2SynthesisOptions;
  narratorVoice: SavedCustomVoice | null;
  captionLanguage?: string;
  audioVerification?: AudioVerificationState;
}

export type ResolvedVoiceSetup =
  | { ok: true; profile: VoiceProfile; voiceLabel: string }
  | { ok: false; reason: string };

/** Whether the selected Studio TTS provider accepts a numeric seed for rerolling takes. */
export function isProviderSeedable(provider: StudioNarrationProvider): boolean {
  return provider !== "athanlab";
}

/** Next deterministic-friendly random seed within the protocol's allowed range. */
export function nextRandomSeed(currentSeed: number): number {
  const max = Math.min(VOXCPM2_MAX_SEED, 999_999);
  const candidate = Math.floor(Math.random() * max) + 1;
  return candidate === currentSeed ? (candidate % max) + 1 : candidate;
}

/**
 * Resolve the active Studio TTS provider + voice into a `VoiceProfile` using the
 * exact same rules as `/studio` (`StudioController.narrationVoiceOf`).
 */
export function resolveSegmentVoiceProfile(setup: StudioTtsSetupState): ResolvedVoiceSetup {
  const { serverNeeded } = verificationReadiness(setup.audioVerification);
  if (serverNeeded !== null) {
    return { ok: false, reason: serverNeeded };
  }

  const { provider, narratorVoice } = setup;

  if (provider === "voxcpm2") {
    if (!setup.burmeseVoxCpm2Enabled) {
      return { ok: false, reason: "Burmese · VoxCPM2 (Modal) is not enabled for this user." };
    }
    if (!narratorVoice || !isVoxCpm2ReferenceReady(narratorVoice)) {
      return {
        ok: false,
        reason: `Burmese VoxCPM2 requires a ${MIN_VOXCPM2_REFERENCE_SECONDS}–${MAX_SAMPLE_SECONDS}s narrator reference voice.`,
      };
    }
    try {
      return {
        ok: true,
        profile: modalVoxCpm2BurmeseProfileOf(narratorVoice, setup.voxCpm2Options),
        voiceLabel: narratorVoice.name,
      };
    } catch (error) {
      return {
        ok: false,
        reason: error instanceof Error ? error.message : "VoxCPM2 narrator setup is incomplete.",
      };
    }
  }

  if (provider === "voxcpm2-local") {
    const localServer = setup.voxCpm2LocalServer ?? VOXCPM2_LOCAL_SERVER_NOT_REPORTED;
    if (!localServer.reachable) {
      return {
        ok: false,
        reason:
          localServer.reason ??
          VOXCPM2_LOCAL_SERVER_NOT_REPORTED.reason ??
          "Local VoxCPM2 server is unreachable.",
      };
    }
    try {
      const profile = localVoxCpm2NarrationProfileOf(
        narratorVoice,
        localServer,
        setup.voxCpm2Options,
      );
      return {
        ok: true,
        profile,
        voiceLabel: narratorVoice?.name ?? "VoxCPM2 reference",
      };
    } catch (error) {
      return {
        ok: false,
        reason: error instanceof Error ? error.message : "VoxCPM2 narrator setup is incomplete.",
      };
    }
  }

  if (provider === "athanlab") {
    if (!setup.athanLabAvailable) {
      return { ok: false, reason: "AthanLab narration is not available on this server." };
    }
    if (!setup.athanLab.ready || !setup.athanLab.voice) {
      return {
        ok: false,
        reason: setup.athanLab.reason ?? "Connect AthanLab and choose a voice first.",
      };
    }
    return {
      ok: true,
      profile: athanLabProfileOf(setup.athanLab.voice.id),
      voiceLabel: setup.athanLab.voice.name,
    };
  }

  if (provider === "howard") {
    if (!setup.howardServer.reachable) {
      return {
        ok: false,
        reason:
          setup.howardServer.reason ??
          HOWARD_SERVER_NOT_REPORTED.reason ??
          "Howard server is unreachable.",
      };
    }
    try {
      const profile = howardNarrationProfileOf(narratorVoice, setup.howardServer);
      return {
        ok: true,
        profile,
        voiceLabel: narratorVoice?.name ?? "Howard reference",
      };
    } catch (error) {
      return {
        ok: false,
        reason: error instanceof Error ? error.message : "Howard narrator setup is incomplete.",
      };
    }
  }

  // English · Pocket-TTS (built-in Alba or locally cloned custom voice).
  if (narratorVoice) {
    return {
      ok: true,
      profile: customVoiceProfileOf(narratorVoice),
      voiceLabel: narratorVoice.name,
    };
  }
  return {
    ok: true,
    profile: requireVoiceProfile("pocket-alba-v1"),
    voiceLabel: "Alba (built-in)",
  };
}

export interface SynthesizeSegmentOptions {
  setup: StudioTtsSetupState;
  text: string;
  seed: number;
  onPhase?: (phase: string) => void;
}

/**
 * Synthesize one narration segment using the author's Studio TTS setup,
 * returning 24 kHz mono samples + preview WAV Blob ready for fit-checking and splicing.
 */
export async function synthesizeSegmentTake({
  setup,
  text,
  seed,
  onPhase,
}: SynthesizeSegmentOptions): Promise<ReplacementAudio> {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("Enter narration script text before regenerating audio.");
  }

  const resolved = resolveSegmentVoiceProfile(setup);
  if (!resolved.ok) {
    throw new Error(resolved.reason);
  }

  const language = narrationLanguageOf(setup.provider);
  const speechText = speechTextOf(
    trimmed.split(/\s+/),
    narrationLexiconFor(language, setup.provider),
  );
  const multilingual = setup.provider === "voxcpm2" || setup.provider === "voxcpm2-local";
  const locale =
    multilingual && setup.captionLanguage && setup.captionLanguage !== "und"
      ? setup.captionLanguage
      : language;
  const audioVerifier = audioVerifierOf(setup.audioVerification, locale);
  const synthProvider = createDialogSynthProvider(resolved.profile, seed, onPhase, audioVerifier);

  onPhase?.("Preparing voice…");
  await synthProvider.preload();

  onPhase?.(`Synthesizing with ${narrationProviderLabel(setup.provider)}…`);
  const raw = await synthProvider.synthesize(speechText, trimmed);
  const preparedWav = synthProvider.prepareTake(raw.wav);

  const wavBlob = new Blob([preparedWav as BlobPart], { type: "audio/wav" });
  const samples = await decodeBlobToMono(wavBlob, NARRATION_EDIT_SAMPLE_RATE);
  const durationMs = framesToMs(samples.length, NARRATION_EDIT_SAMPLE_RATE);

  return {
    samples,
    sampleRate: NARRATION_EDIT_SAMPLE_RATE,
    durationMs,
    previewBlob: encodeSamplesToWavBlob(samples, NARRATION_EDIT_SAMPLE_RATE),
    source: "tts",
    seed: isProviderSeedable(setup.provider) ? seed : undefined,
    providerLabel: `${narrationProviderLabel(setup.provider)} · ${resolved.voiceLabel}`,
    synthesizedText: trimmed,
    ...(raw.verificationWarning ? { verificationWarning: raw.verificationWarning } : {}),
  };
}
