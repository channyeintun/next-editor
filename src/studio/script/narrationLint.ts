import { isBurmeseLocale } from "../narrationLanguage";
import { LEADING_CONTROL_TAG_RE } from "../tts/voxcpm2/textPrep";
import { VOXCPM2_MAX_TEXT_CHARS } from "../tts/voxcpm2Protocol";
import type { ScriptNarration } from "./estimatedCompile";

/**
 * Offline narration checks (scripts/studio-compile-check.ts): what a dialog's
 * text gets wrong that otherwise shows only once it is sent for synthesis, or
 * once a listener hears it. An error fails a render; a warning is advisory —
 * fix it, or keep it on purpose.
 */

export interface NarrationIssue {
  dialogId: string;
  severity: "error" | "warning";
  message: string;
}

/** About 30 s of speech at ~14 characters a second (VoxCPM2 Burmese, measured). */
export const LONG_DIALOG_CHARS = 450;

/**
 * Symbols a narrator would have to pronounce. The editor shows the code; the
 * narration names it in words and never reads it out.
 */
const CODE_IN_NARRATION = /[{}<>=;()[\]`]|\w+\.\w+\(|\bdata-testid\b|\bclassName=/g;

/** Burmese ends a sentence at ။ (or ! ? .) and pauses at ၊; any other end cuts a clause in two. */
const BURMESE_DIALOG_END = /[။!?.၊]$/u;

/**
 * Burmese writes a verb and what follows it with no space, so a pair can spell
 * another word, and the voice says that word instead. The verb စ ("start")
 * before the progressive နေ spells စနေ, Saturday (Chan, 2026-10-24: "not
 * စနေပါပြီ, it's စ နေပါပြီ"); before the verb ရိုက် ("type") it spells
 * စရိုက်, "character", said with a reduced first syllable. A spelling fails
 * only before a verb particle, so the real word (စနေနေ့, "စနေ၊ တနင်္ဂနွေ")
 * passes — and the particles leave out နေ, which would catch နေ့.
 */
const BEFORE_VERB_PARTICLE = "(?=ပါ|ပြီ|တယ်|လို့|တုန်း|ရင်|မယ်|ခဲ့|တာ|ကြ|လိုက်)";
const BURMESE_RUN_TOGETHER: readonly { spelling: RegExp; write: string; reads: string }[] = [
  { word: "စနေ", write: "စ နေ", reads: "စနေ, Saturday" },
  { word: "စရိုက်", write: "စ ရိုက်", reads: "စရိုက်, character" },
].map(({ word, ...rest }) => ({ spelling: new RegExp(word + BEFORE_VERB_PARTICLE, "u"), ...rest }));

/**
 * A Burmese compound of a noun and a verb takes its negative မ between the two:
 * လက်ခံ ("accept") is negated လက်မခံ, never မလက်ခံ (Chan, 2026-11-13). The
 * misplaced form reads as a mistake to a native listener.
 */
const BURMESE_MISPLACED_NEGATIVE: readonly { wrong: string; write: string }[] = [
  { wrong: "မလက်ခံ", write: "လက်မခံ" },
  { wrong: "မအဆင်ပြေ", write: "အဆင်မပြေ" },
  { wrong: "မနားလည်", write: "နားမလည်" },
  { wrong: "မသဘောတူ", write: "သဘောမတူ" },
  { wrong: "မစိတ်ဝင်စား", write: "စိတ်မဝင်စား" },
  { wrong: "မဂရုစိုက်", write: "ဂရုမစိုက်" },
  { wrong: "မအသုံးပြု", write: "အသုံးမပြု" },
  { wrong: "မခွင့်ပြု", write: "ခွင့်မပြု" },
];

export function narrationIssues(
  locale: string,
  { dialogs, speechTexts }: Pick<ScriptNarration, "dialogs" | "speechTexts">,
): NarrationIssue[] {
  const burmese = isBurmeseLocale(locale);
  const issues: NarrationIssue[] = [];
  dialogs.forEach((dialog, index) => {
    // Trimmed, as the Worker counts it before it refuses a request.
    const text = speechTexts[index].trim();
    const issue = (severity: NarrationIssue["severity"], message: string) =>
      issues.push({ dialogId: dialog.id, severity, message });

    // VoxCPM2 narrates only Burmese, and AthanLab's per-request limit is higher.
    if (burmese && text.length > VOXCPM2_MAX_TEXT_CHARS) {
      issue(
        "error",
        `is ${text.length} characters, and VoxCPM2 speaks at most ${VOXCPM2_MAX_TEXT_CHARS} per request — split it with a [[mark:…]]`,
      );
    } else if (text.length > LONG_DIALOG_CHARS) {
      issue(
        "warning",
        `is ${text.length} characters (about ${Math.round(text.length / 14)} s) — consider splitting it at a sentence end`,
      );
    }
    if (burmese && !BURMESE_DIALOG_END.test(text)) {
      issue("warning", `does not end at a sentence end or a ၊ pause: …${text.slice(-30)}`);
    }
    const isEnglish = locale.trim().toLowerCase().startsWith("en");
    if (!isEnglish && LEADING_CONTROL_TAG_RE.test(text)) {
      issue(
        "error",
        `starts with parenthesized text, which VoxCPM2 interprets as a voice-control instruction instead of speaking — remove or rewrite the leading (...)`,
      );
    }
    for (const word of burmese ? BURMESE_RUN_TOGETHER : []) {
      const run = word.spelling.exec(text);
      if (run) {
        issue(
          "error",
          `writes "${run[0]}", which the voice reads as ${word.reads} — write "${word.write}" with the space`,
        );
      }
    }
    for (const { wrong, write } of burmese ? BURMESE_MISPLACED_NEGATIVE : []) {
      if (text.includes(wrong)) {
        issue(
          "error",
          `writes "${wrong}" — the negative goes inside the compound: write "${write}"`,
        );
      }
    }
    const code = text.match(CODE_IN_NARRATION);
    if (code) {
      issue(
        "warning",
        `contains code-like characters ${JSON.stringify([...new Set(code)])} — narration names code, it never reads it`,
      );
    }
  });
  return issues;
}
