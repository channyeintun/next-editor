import { describe, expect, it } from "vite-plus/test";
import {
  formatRajMismatchWarning,
  normalizeForRajComparison,
  unicodeEditDistance,
  verifyRajTranscript,
} from "./verify";

describe("normalizeForRajComparison", () => {
  it("normalizes NFC, lowercases English, folds Burmese digits, and strips punctuation/spaces", () => {
    expect(normalizeForRajComparison("React ၁၉ မှာ၊ useState() ကို သုံးမယ်။")).toBe(
      "react19မှာusestateကိုသုံးမယ်",
    );
    expect(normalizeForRajComparison("၀၁၂၃၄၅၆၇၈၉")).toBe("0123456789");
  });
});

describe("unicodeEditDistance", () => {
  it("computes Levenshtein distance over Unicode code points", () => {
    expect(unicodeEditDistance("", "")).toBe(0);
    expect(unicodeEditDistance("abc", "")).toBe(3);
    expect(unicodeEditDistance("", "မင်္ဂလာ")).toBe(Array.from("မင်္ဂလာ").length);
    expect(unicodeEditDistance("မင်္ဂလာပါ", "မင်္ဂလာပါ")).toBe(0);
    expect(unicodeEditDistance("react19", "react18")).toBe(1);
  });
});

describe("verifyRajTranscript", () => {
  it("passes faithful transcripts ignoring case, punctuation, spacing, and digit script", () => {
    const result = verifyRajTranscript(
      "React 19 မှာ၊ state ၂ ခု ရှိပါတယ်။",
      "react ၁၉ မှာ state 2 ခုရှိပါတယ်",
    );
    expect(result.passed).toBe(true);
    expect(result.cer).toBe(0);
    expect(result.editDistance).toBe(0);
  });

  it("tolerates minor Burmese ASR spelling variance within the CER threshold", () => {
    const expected = "ဒီသင်ခန်းစာမှာ component တစ်ခုကို ဘယ်လိုတည်ဆောက်မလဲဆိုတာ လေ့လာသွားပါမယ်။";
    const transcript = "ဒီသင်ခန်းစာမှာ component တစ်ခုကို ဘယ်လိုတည်ဆောက်မလဲဆိုတာ လေ့လာသွားမယ်";
    const result = verifyRajTranscript(expected, transcript);
    expect(result.passed).toBe(true);
    expect(result.cer).toBeLessThan(0.15);
  });

  it("rejects gibberish or heavily diverged speech", () => {
    const expected = "ဒီနေ့ JavaScript async await အကြောင်းကို အသေးစိတ် လေ့လာကြပါမယ်။";
    const transcript = "မိုးရွာနေလို့ အပြင်မထွက်ဖြစ်ဘူး";
    const result = verifyRajTranscript(expected, transcript);
    expect(result.passed).toBe(false);
    expect(result.cer).toBeGreaterThan(0.35);
  });

  it("fails when Raj hears nothing for non-trivial expected text", () => {
    const result = verifyRajTranscript("မင်္ဂလာပါ။", "");
    expect(result.passed).toBe(false);
    expect(result.cer).toBe(1);
  });

  it("allows small edit tolerance on short phrases while still catching empty audio", () => {
    const closeShort = verifyRajTranscript("React ပါ။", "Reacts ပါ");
    expect(closeShort.passed).toBe(true);

    const punctuationOnly = verifyRajTranscript("။ ၊", "");
    expect(punctuationOnly.passed).toBe(true);
    expect(punctuationOnly.cer).toBe(0);
  });

  it("picks the better match when alternate pre-lexicon display text is provided", () => {
    // Pocket-TTS respells `struct` -> `struckt` and `HTML` -> `H T M L`; Raj hears the normal spelling.
    const result = verifyRajTranscript(
      "A struckt formats H T M L.",
      "A struct formats HTML.",
      "A struct formats HTML.",
    );
    expect(result.passed).toBe(true);
    expect(result.cer).toBe(0);
  });
});

describe("formatRajMismatchWarning", () => {
  it("formats CER percentage and truncates long transcripts", () => {
    const longHeard = "က".repeat(100);
    const warning = formatRajMismatchWarning({
      passed: false,
      cer: 0.624,
      editDistance: 20,
      expectedLength: 32,
      transcript: longHeard,
    });
    expect(warning).toContain("62% CER");
    expect(warning).toContain(`"${"က".repeat(80)}…"`);
  });

  it("explains when Raj heard nothing intelligible", () => {
    const warning = formatRajMismatchWarning({
      passed: false,
      cer: 1,
      editDistance: 10,
      expectedLength: 10,
      transcript: "",
    });
    expect(warning).toContain("100% CER");
    expect(warning).toContain("nothing intelligible");
  });
});
