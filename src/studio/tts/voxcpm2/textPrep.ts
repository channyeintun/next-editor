import { isBurmeseLocale } from "../../narrationLanguage";

/**
 * Versioned text preparation for VoxCPM2 narration. VoxCPM2 uses Python's
 * `WeTextProcessing` when `normalize=True`, which is tuned for Chinese/English
 * and can mangle mixed Burmese + English developer prose, so Python keeps
 * `normalize=False` and deterministic cleanup lives here in TypeScript.
 *
 * v1: NFC normalization, leading-parentheses unwrapping (prevents spoken text
 *     from being swallowed as a VoxCPM2 `(control instruction)` tag), curly
 *     apostrophe normalization, ellipsis/em-dash pause conversion, bracket
 *     unwrapping, Unicode whitespace collapse, and Burmese terminal `။` check.
 * v2: Ultimate Cloning continuation prompt boundary fade-out + 480 ms trailing
 *     silence and sentence-terminated `prompt_text`, preventing the reference
 *     clip's trailing syllable from bleeding into sample 0 of every dialog.
 */
export const VOXCPM2_TEXT_PREP_VERSION = 2;

/** Matches a leading `(...)` block that VoxCPM2 parses as a control instruction. */
export const LEADING_CONTROL_TAG_RE = /^\s*\([^)]*\)/;

const MYANMAR_CHAR_RE = /[\u1000-\u109F\uAA60-\uAA7F\uA9E0-\uA9FF]/;
const INNER_APOSTROPHE_RE = /(?<=[A-Za-z0-9])['’](?=[A-Za-z0-9])/g;
const PAUSE_PUNCT_RE = /\s*(?:…|\.{3,}|—)\s*/g;
const UNICODE_WS_RE = /[\s\u00A0\u2000-\u200B\u202F\u205F\u3000]+/g;
const DUPLICATE_MY_PAUSE_RE = /၊(?:\s*၊)+/g;
const DUPLICATE_COMMA_RE = /,(?:\s*,)+/g;
const SPACE_BEFORE_MY_PUNCT_RE = /\s+([။၊])/g;
const SPACE_BEFORE_ASCII_PUNCT_RE = /\s+([,.;!?])/g;
const BURMESE_TERMINAL_RE = /[။!?.၊][”’"')\]】»]*$/u;
const GENERAL_TERMINAL_RE = /[.!?。！？၊။][”’"')\]】»]*$/u;

function useBurmesePunctuation(text: string, locale?: string): boolean {
  if (locale !== undefined) return isBurmeseLocale(locale);
  return MYANMAR_CHAR_RE.test(text);
}

/**
 * Unwrap a leading `(...)` span so VoxCPM2 never interprets spoken text as a
 * Voice Design or style-control instruction. Returns non-matching strings
 * byte-for-byte unchanged so classic `v1` dialogs are completely untouched.
 */
export function sanitizeVoxCpm2LeadingParentheses(text: string): string {
  const trimmedStart = text.trimStart();
  if (!trimmedStart.startsWith("(")) return text;
  const leadingMatch = /^\s*\(([^)]*)\)\s*/.exec(text);
  if (!leadingMatch) {
    // Unclosed leading parenthesis: drop the opening delimiter so the parser stays in speech mode.
    return text.replace(/^\s*\(\s*/, "");
  }
  const inner = leadingMatch[1].trim();
  const rest = text.slice(leadingMatch[0].length);
  if (!inner) return rest;
  if (!rest) return inner;
  const sep = useBurmesePunctuation(text) ? "၊ " : ", ";
  return `${inner}${sep}${rest}`;
}

/**
 * Deterministic text cleanup for VoxCPM2 `v2` / `ultimate` modes (and local
 * synthesis when enabled), keeping Python's `normalize=False`.
 */
export function prepareVoxCpm2Text(raw: string, locale?: string): string {
  const burmese = useBurmesePunctuation(raw, locale);
  const pause = burmese ? "၊ " : ", ";

  let text = sanitizeVoxCpm2LeadingParentheses(raw.normalize("NFC"))
    .replace(INNER_APOSTROPHE_RE, "'")
    .replace(PAUSE_PUNCT_RE, pause)
    // Unwrap remaining parentheses/brackets without discarding spoken terms inside them.
    .replace(/[()[\]]/g, " ")
    .replace(UNICODE_WS_RE, " ")
    .trim();

  if (burmese) {
    text = text
      .replace(DUPLICATE_MY_PAUSE_RE, "၊")
      .replace(SPACE_BEFORE_MY_PUNCT_RE, "$1")
      .replace(/^၊\s*/, "")
      .trim();
    if (text && !BURMESE_TERMINAL_RE.test(text)) {
      text = `${text}။`;
    }
  } else {
    text = text
      .replace(DUPLICATE_COMMA_RE, ",")
      .replace(SPACE_BEFORE_ASCII_PUNCT_RE, "$1")
      .replace(/^,\s*/, "")
      .trim();
    if (text && locale !== undefined && !GENERAL_TERMINAL_RE.test(text)) {
      text = `${text}.`;
    }
  }

  return text;
}
