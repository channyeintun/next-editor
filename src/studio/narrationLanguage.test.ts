import { describe, expect, it } from "vite-plus/test";
import {
  isBurmeseLocale,
  isPaidNarrationProvider,
  isStudioNarrationProvider,
  narrationLanguageOf,
  narrationProviderLabel,
  validateNarrationLanguage,
  validateProviderLocale,
} from "./narrationLanguage";

describe("Studio narration language", () => {
  it("recognizes canonical and region-specific Burmese locales", () => {
    expect(isBurmeseLocale("my")).toBe(true);
    expect(isBurmeseLocale("my-MM")).toBe(true);
    expect(isBurmeseLocale("MY_mm")).toBe(true);
    expect(isBurmeseLocale("en-US")).toBe(false);
  });

  it("requires the selected provider language to match the LessonScript locale", () => {
    expect(validateNarrationLanguage("my-MM", "my")).toBeNull();
    expect(validateNarrationLanguage("en-US", "en")).toBeNull();
    expect(validateNarrationLanguage("en-US", "my")).toMatch(/requires a LessonScript locale/);
  });

  it("names the Burmese providers when an English provider meets a Burmese script", () => {
    expect(validateNarrationLanguage("my-MM", "en")).toBe(
      'The "my-MM" LessonScript needs Burmese narration — choose မြန်မာ · AthanLab, မြန်မာ · Howard (on-device) or မြန်မာ · VoxCPM2 (Modal)',
    );
  });
});

describe("Studio narration provider", () => {
  it("derives the narration language from the provider", () => {
    expect(narrationLanguageOf("pocket")).toBe("en");
    expect(narrationLanguageOf("athanlab")).toBe("my");
    expect(narrationLanguageOf("howard")).toBe("my");
    expect(narrationLanguageOf("voxcpm2")).toBe("my");
    expect(narrationLanguageOf("voxcpm2-local")).toBe("my");
  });

  it("labels each provider the way a run records it", () => {
    expect(narrationProviderLabel("pocket")).toBe("Pocket-TTS");
    expect(narrationProviderLabel("athanlab")).toBe("AthanLab");
    expect(narrationProviderLabel("howard")).toBe("Howard (on-device)");
    expect(narrationProviderLabel("voxcpm2")).toBe("VoxCPM2 (Modal)");
    expect(narrationProviderLabel("voxcpm2-local")).toBe("VoxCPM2 (on-device)");
  });

  it("marks only hosted providers as paid", () => {
    expect(isPaidNarrationProvider("pocket")).toBe(false);
    expect(isPaidNarrationProvider("howard")).toBe(false);
    expect(isPaidNarrationProvider("voxcpm2-local")).toBe(false);
    expect(isPaidNarrationProvider("athanlab")).toBe(true);
    expect(isPaidNarrationProvider("voxcpm2")).toBe(true);
  });

  it("accepts only known provider ids, e.g. from browser storage", () => {
    expect(isStudioNarrationProvider("athanlab")).toBe(true);
    expect(isStudioNarrationProvider("howard")).toBe(true);
    expect(isStudioNarrationProvider("voxcpm2")).toBe(true);
    expect(isStudioNarrationProvider("voxcpm2-local")).toBe(true);
    expect(isStudioNarrationProvider("pocket")).toBe(true);
    expect(isStudioNarrationProvider("my")).toBe(false);
    expect(isStudioNarrationProvider(null)).toBe(false);
  });

  it("allows all 30 VoxCPM2 languages on Modal and local VoxCPM2", () => {
    expect(validateProviderLocale("my-MM", "voxcpm2")).toBeNull();
    expect(validateProviderLocale("en-US", "voxcpm2")).toBeNull();
    expect(validateProviderLocale("ja-JP", "voxcpm2-local")).toBeNull();
    expect(validateProviderLocale("zz-ZZ", "voxcpm2")).toMatch(/does not support/);
    expect(validateProviderLocale("ja-JP", "howard")).toMatch(/requires a LessonScript locale/);
    expect(validateProviderLocale("ja-JP", "pocket")).toMatch(/VoxCPM2/);
    expect(validateProviderLocale("my-MM", "pocket")).toMatch(/needs Burmese narration/);
  });
});
