import { readStoredPreference, writeStoredPreference } from "../../../stores/preferenceStorage";
import {
  equalRajVerificationStates,
  RAJ_SERVER_NOT_REPORTED,
  rajModelBlockedReason,
  rajServerBlockedReason,
  type RajVerificationState,
} from "../raj/server";

export type AudioVerificationState =
  | { enabled: boolean; engine: "tinyasr" }
  | ({ engine: "raj" } & RajVerificationState);

const ENABLED_KEY = "next-editor:studio:audio-verify";
const ENGINE_KEY = "next-editor:studio:verification-engine";
const LEGACY_KEY = "next-editor:studio:audio-verify-raj";

export function verificationSettings(
  enabled: boolean,
  engine: AudioVerificationState["engine"],
): AudioVerificationState {
  return engine === "raj"
    ? { enabled, engine, server: RAJ_SERVER_NOT_REPORTED }
    : { enabled, engine };
}

export function initialAudioVerificationState(): AudioVerificationState {
  // Carry over the existing opt-in. Only an explicit engine selection needs Raj.
  return verificationSettings(
    (readStoredPreference(ENABLED_KEY) ?? readStoredPreference(LEGACY_KEY)) === "true",
    readStoredPreference(ENGINE_KEY) === "raj" ? "raj" : "tinyasr",
  );
}

export function storeAudioVerification(state: AudioVerificationState) {
  writeStoredPreference(ENABLED_KEY, state.enabled ? "true" : null);
  writeStoredPreference(ENGINE_KEY, state.engine === "raj" ? "raj" : null);
  writeStoredPreference(LEGACY_KEY, null);
}

export function equalAudioVerificationStates(a: AudioVerificationState, b: AudioVerificationState) {
  return a.engine === "raj" && b.engine === "raj"
    ? equalRajVerificationStates(a, b)
    : a.engine === b.engine && a.enabled === b.enabled;
}

export function verificationReadiness(state?: AudioVerificationState) {
  const raj = state?.engine === "raj" && state.enabled ? state : undefined;
  return {
    waitingForRaj: raj?.server === RAJ_SERVER_NOT_REPORTED,
    modelNeeded: rajModelBlockedReason(raj),
    serverNeeded: rajServerBlockedReason(raj),
  };
}
