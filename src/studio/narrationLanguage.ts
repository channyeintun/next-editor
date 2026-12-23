import { isVoxCpm2SupportedLocale } from "./tts/voxcpm2/protocol";

export type StudioNarrationLanguage = "en" | "my";

/**
 * The narration provider chosen in the Studio panel: Pocket-TTS (English, in
 * the page), AthanLab (Burmese, with the user's own API key), Howard (Burmese,
 * on the author's own computer), VoxCPM2 on Modal (30 languages, enabled per
 * user) or VoxCPM2 on-device (30 languages, on the author's own computer).
 */
export type StudioNarrationProvider =
  | "pocket"
  | "athanlab"
  | "howard"
  | "voxcpm2"
  | "voxcpm2-local";

export function isStudioNarrationProvider(value: unknown): value is StudioNarrationProvider {
  return (
    value === "pocket" ||
    value === "athanlab" ||
    value === "howard" ||
    value === "voxcpm2" ||
    value === "voxcpm2-local"
  );
}

/**
 * Whether a dialog this provider has not narrated yet costs money. Pocket-TTS,
 * Howard, and local VoxCPM2 run on the author's computer; the others are paid
 * services.
 */
export function isPaidNarrationProvider(provider: StudioNarrationProvider): boolean {
  return provider === "athanlab" || provider === "voxcpm2";
}

export function narrationLanguageOf(provider: StudioNarrationProvider): StudioNarrationLanguage {
  return provider === "pocket" ? "en" : "my";
}

/** The provider name a run records, and its draft provenance repeats. */
export function narrationProviderLabel(provider: StudioNarrationProvider): string {
  switch (provider) {
    case "pocket":
      return "Pocket-TTS";
    case "athanlab":
      return "AthanLab";
    case "howard":
      return "Howard (on-device)";
    case "voxcpm2":
      return "VoxCPM2 (Modal)";
    case "voxcpm2-local":
      return "VoxCPM2 (on-device)";
  }
}

export function isBurmeseLocale(locale: string): boolean {
  const normalized = locale.trim().toLowerCase().replaceAll("_", "-");
  return normalized === "my" || normalized.startsWith("my-");
}

function isEnglishLocale(locale: string): boolean {
  const normalized = locale.trim().toLowerCase().replaceAll("_", "-");
  return normalized === "en" || normalized.startsWith("en-");
}

export function validateNarrationLanguage(
  locale: string,
  language: StudioNarrationLanguage,
): string | null {
  const scriptIsBurmese = isBurmeseLocale(locale);
  if (language === "my" && !scriptIsBurmese) {
    return `Burmese narration requires a LessonScript locale of "my" or "my-MM"; this script uses "${locale}"`;
  }
  if (language === "en" && scriptIsBurmese) {
    return `The "${locale}" LessonScript needs Burmese narration — choose မြန်မာ · AthanLab, မြန်မာ · Howard (on-device) or မြန်မာ · VoxCPM2 (Modal)`;
  }
  return null;
}

/**
 * Provider-aware locale check: VoxCPM2 (Modal or on-device) accepts all 30
 * natively supported languages; AthanLab and Howard remain Burmese-only;
 * Pocket-TTS remains English-only.
 */
export function validateProviderLocale(
  locale: string,
  provider: StudioNarrationProvider,
): string | null {
  if (provider === "voxcpm2" || provider === "voxcpm2-local") {
    return isVoxCpm2SupportedLocale(locale)
      ? null
      : `VoxCPM2 does not support LessonScript locale "${locale}" — choose one of its 30 supported languages (e.g. my-MM, en-US, ja-JP, ko-KR, th-TH, vi-VN)`;
  }
  if (provider === "athanlab" || provider === "howard") {
    return validateNarrationLanguage(locale, "my");
  }
  if (isBurmeseLocale(locale)) {
    return validateNarrationLanguage(locale, "en");
  }
  if (!isEnglishLocale(locale)) {
    return `The "${locale}" LessonScript is not English — choose VoxCPM2 (Modal or on-device) to narrate it`;
  }
  return null;
}
