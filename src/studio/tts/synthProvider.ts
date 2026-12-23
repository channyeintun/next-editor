import type { CachedDialogWav } from "./dialogCache";

/**
 * One narration provider as the in-page Director drives it: synthesize a
 * dialog's speech text into a take, with the seed folded into each dialog's
 * request hash. Each TTS adapter builds its own — `pocketSynthProvider`,
 * `voxCpm2SynthProvider`, `athanLabSynthProvider` — so a provider's seed and
 * warm-up policy live beside the code they describe, not in the Director.
 */
export interface DialogSynthProvider {
  sampleRate: number;
  mimeType: string;
  /** Shared narration seed folded into each dialog's request hash. */
  seed: number;
  /** Called once, at the first dialog that misses the cache. */
  preload(): Promise<unknown>;
  /**
   * Synthesize one dialog's speech text. `displayText` (the pre-lexicon caption
   * text) may be supplied so an optional audio verifier does not flag
   * pronunciation respellings as transcription errors.
   */
  synthesize(speechText: string, displayText?: string): Promise<CachedDialogWav>;
  /**
   * Optional batch synthesis for providers that amortize queue/RPC overhead by
   * synthesizing multiple uncached dialogs in one GPU call (e.g. VoxCPM2).
   * Returned entries align 1:1 with `speechTexts`.
   */
  synthesizeBatch?(
    speechTexts: readonly string[],
    displayTexts?: readonly (string | undefined)[],
  ): Promise<CachedDialogWav[]>;
  /**
   * Optional deterministic retry synthesis for free local seedable providers
   * (`attempt >= 1` derives a retry seed). Paid providers omit this so audio
   * verification never multiplies API costs.
   */
  synthesizeAttempt?(speechText: string, attempt: number): Promise<CachedDialogWav>;
  /**
   * Whether a cached, previously unverified take that fails audio verification
   * should be re-synthesized with retries (true for free local providers; false
   * for paid providers, which warn without re-buying).
   */
  readonly retryCachedOnVerificationMismatch?: boolean;
  /**
   * Turn a take as synthesized — and as the dialog cache keeps it — into the
   * take the Director validates and schedules, e.g. by trimming the model's
   * lead-in silence. It runs on every build, over cache hits too, so it must
   * be deterministic and idempotent; changing it never invalidates a cached
   * (possibly paid) take. Adapters that already shape the take while
   * synthesizing return the bytes unchanged.
   */
  prepareTake(wav: Uint8Array): Uint8Array;
}
