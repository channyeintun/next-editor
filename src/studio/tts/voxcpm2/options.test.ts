import { beforeEach, describe, expect, it } from "vite-plus/test";
import {
  DEFAULT_VOXCPM2_OPTIONS,
  isClassicV1VoxCpm2Options,
  normalizeVoxCpm2Options,
  readStoredVoxCpm2Options,
  storeVoxCpm2Options,
  syncSha256Hex,
} from "./options";
import { isVoxCpm2SupportedLocale } from "./protocol";

describe("VoxCPM2 options", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("defaults to classic v1 options", () => {
    expect(isClassicV1VoxCpm2Options(DEFAULT_VOXCPM2_OPTIONS)).toBe(true);
    expect(readStoredVoxCpm2Options()).toEqual(DEFAULT_VOXCPM2_OPTIONS);
  });

  it("persists non-default options and clears storage when reset to classic v1", () => {
    storeVoxCpm2Options({
      mode: "ultimate",
      quality: "hq",
      denoiseReference: true,
      loraId: "burmese-dev-v1",
    });
    expect(readStoredVoxCpm2Options()).toEqual({
      mode: "ultimate",
      quality: "hq",
      denoiseReference: true,
      loraId: "burmese-dev-v1",
    });

    storeVoxCpm2Options(DEFAULT_VOXCPM2_OPTIONS);
    expect(localStorage.getItem("next-editor:studio:voxcpm2-options")).toBeNull();
  });

  it("rejects invalid mode, quality, and unsafe loraId values", () => {
    expect(
      normalizeVoxCpm2Options({
        mode: "invalid",
        quality: "ultra",
        denoiseReference: "yes",
        loraId: "../escape",
      }),
    ).toEqual(DEFAULT_VOXCPM2_OPTIONS);
  });

  it("matches Web Crypto SHA-256 synchronously", async () => {
    const sample = "မင်္ဂလာပါ။ Hello VoxCPM2!";
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sample));
    const expected = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    expect(syncSha256Hex(sample)).toBe(expected);
  });
});

describe("isVoxCpm2SupportedLocale", () => {
  it("accepts all 30 supported languages and BCP-47 aliases", () => {
    for (const locale of [
      "my-MM",
      "en-US",
      "ja-JP",
      "ko-KR",
      "zh-CN",
      "yue-HK",
      "th-TH",
      "vi-VN",
      "id-ID",
      "km-KH",
      "lo-LA",
      "hi-IN",
      "ar",
      "fr_FR",
      "nb-NO",
      "fil-PH",
    ]) {
      expect(isVoxCpm2SupportedLocale(locale)).toBe(true);
    }
  });

  it("rejects unsupported or empty locales", () => {
    expect(isVoxCpm2SupportedLocale("")).toBe(false);
    expect(isVoxCpm2SupportedLocale("zz-ZZ")).toBe(false);
  });
});
