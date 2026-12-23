import { sha256 } from "@noble/hashes/sha2.js";
import { readStoredPreference, writeStoredPreference } from "../../../stores/preferenceStorage";
import {
  isValidVoxCpm2LoraId,
  isVoxCpm2CloningMode,
  isVoxCpm2Quality,
  type VoxCpm2CloningMode,
  type VoxCpm2Quality,
} from "./protocol";

/**
 * Persisted VoxCPM2 synthesis options shared between Studio and Narration Edit.
 * Defaulting to `v1` + `standard` + `denoiseReference: false` + `loraId: null`
 * preserves every existing cached Burmese dialog hash (`ttsRequestHash`).
 */
export interface VoxCpm2SynthesisOptions {
  mode: VoxCpm2CloningMode;
  quality: VoxCpm2Quality;
  denoiseReference: boolean;
  loraId: string | null;
}

export const DEFAULT_VOXCPM2_OPTIONS: VoxCpm2SynthesisOptions = {
  mode: "v1",
  quality: "standard",
  denoiseReference: false,
  loraId: null,
};

/**
 * Natural ~8–10 s conversational Burmese developer calibration line an author
 * can read aloud while recording a reference clip so Ultimate Cloning starts
 * with an exact verbatim transcript.
 */
export const BURMESE_CALIBRATION_SENTENCE =
  "မင်္ဂလာပါ။ အခု ကျွန်တော်တို့ code editor ထဲမှာ function အသစ်တစ်ခု ရေးပြီး browser preview မှာ ချက်ချင်း စမ်းကြည့်ကြရအောင်။";

const OPTIONS_STORAGE_KEY = "next-editor:studio:voxcpm2-options";

export function isClassicV1VoxCpm2Options(options: VoxCpm2SynthesisOptions): boolean {
  return (
    options.mode === "v1" &&
    options.quality === "standard" &&
    !options.denoiseReference &&
    !options.loraId
  );
}

export function equalVoxCpm2Options(
  a: VoxCpm2SynthesisOptions,
  b: VoxCpm2SynthesisOptions,
): boolean {
  return (
    a.mode === b.mode &&
    a.quality === b.quality &&
    a.denoiseReference === b.denoiseReference &&
    a.loraId === b.loraId
  );
}

/** Normalize raw/stored options, falling back safely to classic `v1` defaults. */
export function normalizeVoxCpm2Options(raw: unknown): VoxCpm2SynthesisOptions {
  if (typeof raw !== "object" || raw === null) return DEFAULT_VOXCPM2_OPTIONS;
  const candidate = raw as Record<string, unknown>;
  const mode: VoxCpm2CloningMode = isVoxCpm2CloningMode(candidate.mode) ? candidate.mode : "v1";
  const quality: VoxCpm2Quality = isVoxCpm2Quality(candidate.quality)
    ? candidate.quality
    : "standard";
  const denoiseReference = candidate.denoiseReference === true;
  const rawLora = typeof candidate.loraId === "string" ? candidate.loraId.trim() : "";
  const loraId = isValidVoxCpm2LoraId(rawLora) ? rawLora : null;
  return { mode, quality, denoiseReference, loraId };
}

export function readStoredVoxCpm2Options(): VoxCpm2SynthesisOptions {
  const stored = readStoredPreference(OPTIONS_STORAGE_KEY);
  if (!stored) return DEFAULT_VOXCPM2_OPTIONS;
  try {
    return normalizeVoxCpm2Options(JSON.parse(stored));
  } catch {
    return DEFAULT_VOXCPM2_OPTIONS;
  }
}

export function storeVoxCpm2Options(options: VoxCpm2SynthesisOptions): void {
  const normalized = normalizeVoxCpm2Options(options);
  writeStoredPreference(
    OPTIONS_STORAGE_KEY,
    isClassicV1VoxCpm2Options(normalized) ? null : JSON.stringify(normalized),
  );
}

const utf8Encoder = new TextEncoder();

/** Synchronous lowercase hex SHA-256 of UTF-8 text (used by synchronous profile builders). */
export function syncSha256Hex(text: string): string {
  const digest = sha256(utf8Encoder.encode(text));
  let hex = "";
  for (let i = 0; i < digest.length; i += 1) {
    hex += digest[i].toString(16).padStart(2, "0");
  }
  return hex;
}
