import { describe, expect, it } from "vite-plus/test";
import {
  estimateHowardSyllables,
  HOWARD_CLAUSE_GAP_MS,
  HOWARD_SENTENCE_GAP_MS,
  HOWARD_WORD_GAP_MS,
  normalizeHowardText,
  prepareHowardChunks,
} from "./textPrep";

describe("normalizeHowardText", () => {
  it("normalizes Unicode spaces, em-dashes, ellipses, and NFC while preserving inner apostrophes", () => {
    expect(normalizeHowardText("  don’t\u00A0stop\u200B—\u3000wait…  ok...  ")).toBe(
      "don't stop၊ wait၊ ok၊",
    );
  });

  it("drops space before Burmese punctuation and collapses duplicate pause marks", () => {
    expect(normalizeHowardText("ဒီနေ့ ၊ ၊ မိုးရွာတယ် ။")).toBe("ဒီနေ့၊ မိုးရွာတယ်။");
  });

  it("preserves line breaks as separate sentence lines", () => {
    expect(normalizeHowardText("ပထမကြောင်း\n\n  ဒုတိယကြောင်း  ")).toBe("ပထမကြောင်း\nဒုတိယကြောင်း");
  });
});

describe("prepareHowardChunks", () => {
  it("returns empty for blank input", () => {
    expect(prepareHowardChunks("   \n\t  ")).toEqual([]);
  });

  it("splits multi-sentence Burmese dialogs into per-sentence chunks with fixed gaps", () => {
    const text =
      "ပြီးခဲ့တဲ့ lesson မှာ Padauk က ဖြတ်လမ်း အကြွေး စာရင်း ရေးခဲ့ပါတယ်။ ညတစ်ညမှာတော့ engineer တစ်ယောက်က config ကို ပြင်ရင်း သုည တစ်လုံး ပိုရိုက်မိသွားပါတယ်။";
    const chunks = prepareHowardChunks(text);

    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toEqual({
      text: "ပြီးခဲ့တဲ့ lesson မှာ Padauk က ဖြတ်လမ်း အကြွေး စာရင်း ရေးခဲ့ပါတယ်။",
      gapAfterMs: HOWARD_SENTENCE_GAP_MS,
    });
    expect(chunks[1]).toEqual({
      text: "ညတစ်ညမှာတော့ engineer တစ်ယောက်က config ကို ပြင်ရင်း သုည တစ်လုံး ပိုရိုက်မိသွားပါတယ်။",
      gapAfterMs: 0,
    });
  });

  it("merges tiny sentence fragments with a neighbor to reduce early-EOS risk", () => {
    const chunks = prepareHowardChunks("ဟုတ်ကဲ့။ ဒီနေ့တော့ SRE အကြောင်းကို အသေးစိတ် ရှင်းပြပါမယ်။");
    expect(chunks).toHaveLength(1);
    expect(chunks[0].text).toBe("ဟုတ်ကဲ့။ ဒီနေ့တော့ SRE အကြောင်းကို အသေးစိတ် ရှင်းပြပါမယ်။");
    expect(chunks[0].gapAfterMs).toBe(0);
  });

  it("keeps identifiers and decimal numbers intact when splitting on ASCII periods", () => {
    const chunks = prepareHowardChunks(
      "main.go ထဲမှာ timeout ကို 3.14 seconds ထားပါတယ်။ နောက် step ကို ဆက်ကြည့်ရအောင်။",
    );
    expect(chunks.map((c) => c.text)).toEqual([
      "main.go ထဲမှာ timeout ကို 3.14 seconds ထားပါတယ်။",
      "နောက် step ကို ဆက်ကြည့်ရအောင်။",
    ]);
  });

  it("splits sentences longer than maxChars at Burmese clause boundaries without orphan tails", () => {
    const text =
      "ပထမ အပိုင်းက user တွေ အများကြီး သုံးတဲ့ အချိန်မှာ server တွေ မကျအောင် ထိန်းထားဖို့ ဖြစ်ပြီး၊ ဒုတိယ အပိုင်းက log နဲ့ metrics တွေကို ရှင်းရှင်းလင်းလင်း မြင်ရအောင် လုပ်ဖို့ ဖြစ်ပါတယ်၊ အားလုံး စစ်ပါ။";
    const chunks = prepareHowardChunks(text, 140);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => Array.from(c.text).length <= 140)).toBe(true);
    expect(chunks[0].text.endsWith("၊")).toBe(true);
    expect(chunks[0].gapAfterMs).toBe(HOWARD_CLAUSE_GAP_MS);
    expect(chunks[chunks.length - 1].gapAfterMs).toBe(0);
  });

  it("falls back to word boundaries when an over-long sentence has no clause mark", () => {
    const longClause = Array.from({ length: 12 }, () => "performance").join(" ");
    const chunks = prepareHowardChunks(longClause, 60);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => Array.from(c.text).length <= 60)).toBe(true);
    expect(chunks[0].gapAfterMs).toBe(HOWARD_WORD_GAP_MS);
    expect(chunks[chunks.length - 1].text.endsWith("။")).toBe(true);
    expect(chunks[0].text.endsWith("။")).toBe(false);
  });

  it("appends ။ to final chunks without terminal punctuation and keeps question marks", () => {
    expect(prepareHowardChunks("ဒီနေ့ စမယ်")).toEqual([{ text: "ဒီနေ့ စမယ်။", gapAfterMs: 0 }]);
    expect(prepareHowardChunks("ဘယ်လို လုပ်မလဲ?")).toEqual([{ text: "ဘယ်လို လုပ်မလဲ?", gapAfterMs: 0 }]);
    expect(prepareHowardChunks('ဘာလဲ?" ရှင်းပြပါမယ်။').length).toBe(1);
  });

  it("never exceeds maxChars even when appending ။ to a boundary-length sentence", () => {
    const exact140 = Array.from({ length: 14 }, () => "abcdefghi").join(" "); // 139 chars
    const padded140 = `${exact140}x`; // exactly 140 chars, no terminal punctuation
    expect(Array.from(padded140).length).toBe(140);

    const chunks = prepareHowardChunks(padded140, 140);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => Array.from(c.text).length <= 140)).toBe(true);
    expect(chunks[chunks.length - 1].text.endsWith("။")).toBe(true);
  });

  it("avoids tiny orphan word tails when splitting an over-long sentence on word boundaries", () => {
    // 10 words * 6 chars + 9 spaces = 69 chars + ။ = 70 chars. With maxChars = 64,
    // a greedy split would leave only a 5-char orphan word; stepping back keeps >= 20 chars.
    const sentence = Array.from({ length: 10 }, () => "worker").join(" ");
    const chunks = prepareHowardChunks(sentence, 64);

    expect(chunks).toHaveLength(2);
    expect(chunks.every((c) => Array.from(c.text).length <= 64)).toBe(true);
    expect(Array.from(chunks[1].text).length).toBeGreaterThanOrEqual(20);
  });
});

describe("estimateHowardSyllables", () => {
  it("counts Burmese syllables and English words, acronyms, and digits", () => {
    expect(estimateHowardSyllables("ဒီနေ့ မိုးရွာလို့ အိမ်မှာ စာဖတ်နေပါတယ်။")).toBeGreaterThanOrEqual(12);
    expect(estimateHowardSyllables("HTTP 503")).toBe(7);
    expect(estimateHowardSyllables("Accessibility")).toBe(5);
    expect(estimateHowardSyllables("။")).toBe(1);
  });
});
