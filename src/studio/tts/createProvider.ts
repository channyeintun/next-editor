import { athanLabSynthProvider } from "./athanlabSynth";
import { howardSynthProvider } from "./howardSynth";
import { voxCpm2SynthProvider } from "./modalVoxCpm2Synth";
import { pocketSynthProvider } from "./pocketSynth";
import type { VoiceProfile } from "./profiles";
import type { DialogSynthProvider } from "./synthProvider";

/** Build the active TTS synthesis provider for a resolved Studio voice profile. */
export function createDialogSynthProvider(
  profile: VoiceProfile,
  seed: number,
  onPhase?: (phase: string) => void,
): DialogSynthProvider {
  switch (profile.providerId) {
    case "pocket-tts-web":
      return pocketSynthProvider(profile, seed, onPhase);
    case "voxcpm2-modal":
      return voxCpm2SynthProvider(profile, seed);
    case "athanlab":
      return athanLabSynthProvider(profile);
    case "howard-local":
      return howardSynthProvider(profile, seed);
  }
}
