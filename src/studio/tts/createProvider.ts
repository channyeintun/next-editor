import { athanLabSynthProvider } from "./athanlabSynth";
import { howardSynthProvider } from "./howardSynth";
import { voxCpm2SynthProvider } from "./modalVoxCpm2Synth";
import { pocketSynthProvider } from "./pocketSynth";
import type { VoiceProfile } from "./profiles";
import { wrapProviderWithVerifier, type DialogAudioVerifier } from "./verification/audioVerifier";
import type { DialogSynthProvider } from "./synthProvider";
import { localVoxCpm2SynthProvider } from "./voxcpm2/localSynth";

/**
 * Build the active TTS synthesis provider for a resolved Studio voice profile.
 * When an optional `verifier` (e.g. Raj 0.6B) is active, Howard runs it at the
 * chunk level so only broken chunks retry, and every other provider wraps
 * synthesis with dialog-level verification (retrying free local providers and
 * auditing paid providers without extra API calls).
 */
export function createDialogSynthProvider(
  profile: VoiceProfile,
  seed: number,
  onPhase?: (phase: string) => void,
  verifier?: DialogAudioVerifier,
): DialogSynthProvider {
  switch (profile.providerId) {
    case "pocket-tts-web": {
      const base = pocketSynthProvider(profile, seed, onPhase);
      return verifier ? wrapProviderWithVerifier(base, verifier) : base;
    }
    case "voxcpm2-modal": {
      const base = voxCpm2SynthProvider(profile, seed);
      return verifier ? wrapProviderWithVerifier(base, verifier) : base;
    }
    case "voxcpm2-local": {
      const base = localVoxCpm2SynthProvider(profile, seed);
      return verifier ? wrapProviderWithVerifier(base, verifier) : base;
    }
    case "athanlab": {
      const base = athanLabSynthProvider(profile);
      return verifier ? wrapProviderWithVerifier(base, verifier) : base;
    }
    case "howard-local":
      return howardSynthProvider(profile, seed, verifier);
  }
}
