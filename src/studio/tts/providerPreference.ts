import { readStoredPreference, writeStoredPreference } from "../../stores/preferenceStorage";
import { isStudioNarrationProvider, type StudioNarrationProvider } from "../narrationLanguage";

const NARRATION_PROVIDER_KEY = "next-editor:studio:narration-provider";

/** Read the persisted Studio narration provider, defaulting to English Pocket-TTS. */
export function readStoredNarrationProvider(): StudioNarrationProvider {
  const stored = readStoredPreference(NARRATION_PROVIDER_KEY);
  return isStudioNarrationProvider(stored) ? stored : "pocket";
}

/** Persist the author's chosen Studio narration provider across `/studio` and narration edits. */
export function storeNarrationProvider(provider: StudioNarrationProvider): void {
  writeStoredPreference(NARRATION_PROVIDER_KEY, provider);
}
