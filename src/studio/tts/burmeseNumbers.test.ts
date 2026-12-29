import { describe, expect, it } from "vite-plus/test";
import { spellBurmeseNumbers } from "./burmeseNumbers";

describe("spellBurmeseNumbers", () => {
  it.each([
    ["၀", "သုည"],
    ["7", "ခုနစ်"],
    ["10", "ဆယ်"],
    ["၁၅", "ဆယ့်ငါး"],
    ["80", "ရှစ်ဆယ်"],
    ["305", "သုံးရာငါး"],
    ["1000", "တထောင်"],
    ["1385", "တထောင့်သုံးရာရှစ်ဆယ့်ငါး"],
    ["၁,၃၈၅", "တထောင့်သုံးရာရှစ်ဆယ့်ငါး"],
    ["20,010", "နှစ်သောင်းဆယ်"],
    ["900000", "ကိုးသိန်း"],
    ["1,000,000", "တသန်း"],
    ["1000001", "ဆယ်သိန်းတစ်"],
    ["2300000", "နှစ်ဆယ့်သုံးသိန်း"],
    ["၂,၃၅၁,၃၈၅", "နှစ်ဆယ့်သုံးသိန်းငါးသောင်းတထောင့်သုံးရာရှစ်ဆယ့်ငါး"],
    ["12,300,000", "တရာနှစ်ဆယ့်သုံးသိန်း"],
  ])("reads %s as %s", (digits, spoken) => {
    expect(spellBurmeseNumbers(digits)).toBe(spoken);
  });

  it("keeps adjacent words, punctuation and numbers already in words", () => {
    const spoken = "ငွေတထောင့်သုံးရာရှစ်ဆယ့်ငါးကျပ်၊နှစ်ဆယ့်သုံးသိန်းပါ။";
    expect(spellBurmeseNumbers("ငွေ၁၃၈၅ကျပ်၊2,300,000ပါ။")).toBe(spoken);
    expect(spellBurmeseNumbers(spoken)).toBe(spoken);
  });

  it("does not read identifiers or fragments of other numeric formats as amounts", () => {
    for (const token of [
      "x86",
      "4D",
      "GPT-6",
      "v1.2.3",
      "1_385",
      "၀၀၇",
      "1,23",
      "1,385.00",
      "၉၉.၉%",
      ".5",
      "1/2",
      "12:30",
      "2026-01-01",
      "9007199254740993",
    ]) {
      expect(spellBurmeseNumbers(token)).toBe(token);
    }
  });
});
