import { describe, expect, it } from "vite-plus/test";
import {
  LEADING_CONTROL_TAG_RE,
  prepareVoxCpm2Text,
  sanitizeVoxCpm2LeadingParentheses,
} from "./textPrep";

describe("LEADING_CONTROL_TAG_RE", () => {
  it("matches leading parenthesized control tags and ignores inner parentheses", () => {
    expect(LEADING_CONTROL_TAG_RE.test("(HTTP 524) error")).toBe(true);
    expect(LEADING_CONTROL_TAG_RE.test("  (fast) မင်္ဂလာပါ။")).toBe(true);
    expect(LEADING_CONTROL_TAG_RE.test("error (HTTP 524) happened")).toBe(false);
  });
});

describe("sanitizeVoxCpm2LeadingParentheses", () => {
  it("leaves strings without leading parentheses untouched", () => {
    expect(sanitizeVoxCpm2LeadingParentheses("မင်္ဂလာပါ။")).toBe("မင်္ဂလာပါ။");
    expect(sanitizeVoxCpm2LeadingParentheses("Call (foo) here.")).toBe("Call (foo) here.");
  });

  it("unwraps leading parentheses without losing spoken words", () => {
    expect(sanitizeVoxCpm2LeadingParentheses("(HTTP 524) error")).toBe("HTTP 524, error");
    expect(sanitizeVoxCpm2LeadingParentheses("(နမူနာ) မင်္ဂလာပါ။")).toBe("နမူနာ၊ မင်္ဂလာပါ။");
    expect(sanitizeVoxCpm2LeadingParentheses("() မင်္ဂလာပါ။")).toBe("မင်္ဂလာပါ။");
    expect(sanitizeVoxCpm2LeadingParentheses("(unclosed")).toBe("unclosed");
  });
});

describe("prepareVoxCpm2Text", () => {
  it("normalizes Burmese mixed prose without WeTextProcessing", () => {
    expect(prepareVoxCpm2Text("  (နမူနာ) don’t  wait...  စမ်းကြည့်မယ်  ", "my-MM")).toBe(
      "နမူနာ၊ don't wait၊ စမ်းကြည့်မယ်။",
    );
  });

  it("keeps existing Burmese punctuation and removes duplicate pauses", () => {
    expect(prepareVoxCpm2Text("ပထမ … — ဒုတိယ ။", "my-MM")).toBe("ပထမ၊ ဒုတိယ။");
  });

  it("handles non-Burmese locales cleanly", () => {
    expect(prepareVoxCpm2Text("(FYI) check this... [now]", "en-US")).toBe("FYI, check this, now.");
    expect(prepareVoxCpm2Text("こんにちは", "ja-JP")).toBe("こんにちは.");
    expect(prepareVoxCpm2Text("こんにちは。")).toBe("こんにちは。");
  });
});
