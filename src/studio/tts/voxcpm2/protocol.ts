import { loopbackServerUrlOf, type LoopbackServerUrl } from "../loopbackUrl";

/**
 * Shared VoxCPM2 narration limits and protocol enums enforced across the
 * Studio page, the Cloudflare Worker (`infra/worker/routes/studio.ts`),
 * the Modal synthesizer (`integrations/modal/voxcpm2_tts.py`, Python copy),
 * the Colab batch notebook (`integrations/colab/narration_batch.py`), and the
 * optional on-device loopback server (`scripts/voxcpm2_server.py`).
 */

/** The longest dialog text (after trim) any VoxCPM2 synthesizer accepts. */
export const VOXCPM2_MAX_TEXT_CHARS = 2_000;

/** The longest verbatim transcript sent for Ultimate Cloning (`prompt_text`). */
export const VOXCPM2_MAX_PROMPT_TEXT_CHARS = 500;

/** Maximum uncached dialogs submitted in a single GPU batch request. */
export const VOXCPM2_MAX_BATCH_ITEMS = 8;

/** Seeds are a signed 32-bit int: the largest one any synthesizer accepts. */
export const VOXCPM2_MAX_SEED = 0x7fffffff;

/** The narrator reference is 16-bit mono PCM at this rate. */
export const VOXCPM2_REFERENCE_SAMPLE_RATE = 24_000;

/** Enough reference speech to keep one speaker across dialogs. */
export const VOXCPM2_MIN_REFERENCE_SECONDS = 5;

/** The longest reference the Worker accepts. */
export const VOXCPM2_MAX_REFERENCE_SECONDS = 20;

/**
 * Allowlisted VoxCPM2 delivery / cloning modes:
 * - `v1`: classic `burmese-educator-v3` prompt, CFG 2.0 (keeps every cached take)
 * - `v2`: concise positive `burmese-educator-v4` prompt, CFG 2.4
 * - `ultimate`: `ref_continuation` mode (reference + prompt audio + verbatim transcript)
 */
export const VOXCPM2_CLONING_MODES = ["v1", "v2", "ultimate"] as const;
export type VoxCpm2CloningMode = (typeof VOXCPM2_CLONING_MODES)[number];

/** Allowlisted LocDiT diffusion step presets. */
export const VOXCPM2_QUALITIES = ["standard", "hq"] as const;
export type VoxCpm2Quality = (typeof VOXCPM2_QUALITIES)[number];

export const VOXCPM2_CFG_BY_MODE = {
  v1: 2,
  v2: 2.4,
  ultimate: 2.4,
} as const satisfies Record<VoxCpm2CloningMode, 2 | 2.4>;

export const VOXCPM2_TIMESTEPS_BY_QUALITY = {
  standard: 10,
  hq: 16,
} as const satisfies Record<VoxCpm2Quality, 10 | 16>;

export const VOXCPM2_VOICE_DESIGN_ID_BY_MODE = {
  v1: "burmese-educator-v3",
  v2: "burmese-educator-v4",
  ultimate: "ultimate-continuation-v1",
} as const satisfies Record<VoxCpm2CloningMode, string>;

export type VoxCpm2VoiceDesignId =
  (typeof VOXCPM2_VOICE_DESIGN_ID_BY_MODE)[keyof typeof VOXCPM2_VOICE_DESIGN_ID_BY_MODE];

/** Safe allowlisted identifier for a LoRA adapter directory mounted on `/loras/<id>`. */
export const VOXCPM2_LORA_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;

export function isVoxCpm2CloningMode(value: unknown): value is VoxCpm2CloningMode {
  return value === "v1" || value === "v2" || value === "ultimate";
}

export function isVoxCpm2Quality(value: unknown): value is VoxCpm2Quality {
  return value === "standard" || value === "hq";
}

export function isValidVoxCpm2LoraId(value: unknown): value is string {
  return typeof value === "string" && VOXCPM2_LORA_ID_PATTERN.test(value);
}

/**
 * The 30 languages natively supported by VoxCPM2 (plus standard BCP-47 aliases
 * such as `yue` for Cantonese, `nb`/`nn` for Norwegian, and `fil` for Tagalog).
 */
export const VOXCPM2_SUPPORTED_LANGUAGE_CODES: ReadonlySet<string> = new Set([
  "ar",
  "my",
  "zh",
  "yue",
  "da",
  "nl",
  "en",
  "fi",
  "fr",
  "de",
  "el",
  "he",
  "hi",
  "id",
  "it",
  "ja",
  "km",
  "ko",
  "lo",
  "ms",
  "no",
  "nb",
  "nn",
  "pl",
  "pt",
  "ru",
  "es",
  "sw",
  "sv",
  "tl",
  "fil",
  "th",
  "tr",
  "vi",
]);

/** Whether a BCP-47 locale (e.g. `my-MM`, `ja-JP`, `en_US`) is supported by VoxCPM2. */
export function isVoxCpm2SupportedLocale(locale: string): boolean {
  const normalized = locale.trim().toLowerCase().replaceAll("_", "-");
  if (!normalized) return false;
  const primary = normalized.split("-", 1)[0];
  return VOXCPM2_SUPPORTED_LANGUAGE_CODES.has(primary);
}

/** Where the optional on-device VoxCPM2 server listens unless started with another port. */
export const VOXCPM2_LOCAL_DEFAULT_SERVER_URL = "http://127.0.0.1:8082";

/** One-command starter for the optional on-device VoxCPM2 loopback server (CUDA / MPS / CPU). */
export const VOXCPM2_LOCAL_START_COMMAND =
  "curl -fsSL https://raw.githubusercontent.com/channyeintun/next-editor/main/scripts/voxcpm2.sh | sh";

export type VoxCpm2LocalServerUrl = LoopbackServerUrl;

/** Accept only a plain-HTTP loopback origin so audio and text stay on this computer. */
export function voxCpm2LocalServerUrlOf(raw: string): VoxCpm2LocalServerUrl {
  return loopbackServerUrlOf(raw, VOXCPM2_LOCAL_DEFAULT_SERVER_URL, "VoxCPM2");
}
