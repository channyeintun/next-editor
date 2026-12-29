import { isBurmeseLocale, type StudioNarrationProvider } from "../narrationLanguage";
import { spellBurmeseNumbers } from "../tts/burmeseNumbers";

/**
 * Versioned pronunciation lexicon (docs/agent-lesson-production.md §6):
 * applied to the speech text handed to the TTS provider, never to the display
 * text captions render. Replacement is per display token (punctuation
 * preserved), so each display token maps to one spoken phrase and the
 * token-level alignment stays 1:1.
 */

export interface PronunciationLexicon {
  version: number;
  /** Case-sensitive display token (without surrounding punctuation) → spoken form. */
  entries: Record<string, string>;
  /** Applied after named terms so the speech request and alignment use the same words. */
  expandNumbers?: (token: string) => string;
}

/**
 * v1: terms that screen-reader-style TTS voices garble in code narration.
 *
 * The initialisms are spelled out letter by letter because the voice otherwise
 * tries to say them as words. They stay in v1 rather than opening a v2: no
 * existing lesson's narration contains them, so no recorded audio changes, and
 * bumping would invalidate the `lexiconVersion` stamped into every plan for a
 * difference nothing can hear.
 */
export const LEXICON_V1: PronunciationLexicon = {
  version: 1,
  entries: {
    Println: "print linn",
    Printf: "print eff",
    fmt: "fumt",
    int: "int",
    func: "funk",
    goroutine: "go routine",
    struct: "struckt",
    HTML: "H T M L",
    CSS: "C S S",
  },
};

const TOKEN_CORE_PATTERN = /^([^A-Za-z0-9]*)([A-Za-z0-9][A-Za-z0-9._-]*)?([^A-Za-z0-9]*)$/;

/** Spoken form of one display token: lexicon applied to its core, punctuation kept. */
export function spokenFormOf(token: string, lexicon: PronunciationLexicon): string {
  const match = TOKEN_CORE_PATTERN.exec(token);
  let spoken = token;
  if (match) {
    const [, prefix = "", core = "", suffix = ""] = match;
    spoken = `${prefix}${replacementFor(core, lexicon)}${suffix}`;
  }
  return lexicon.expandNumbers?.(spoken) ?? spoken;
}

function replacementFor(core: string, lexicon: PronunciationLexicon): string {
  if (!core) {
    return core;
  }
  // Object.hasOwn, not `?? core`: `entries` is a plain object literal, so an
  // ordinary narration token like "constructor" (or "toString", "valueOf")
  // resolves through the prototype chain to a function, which is non-nullish —
  // so `??` never fired and the template above stringified it, splicing
  // "function Object() { [native code] }" into the TTS audio and the caption
  // alignment. No attacker needed; "constructor" is everyday lesson vocabulary.
  if (Object.hasOwn(lexicon.entries, core)) {
    return lexicon.entries[core];
  }
  // A `.` is part of the core because that is how qualified names are written
  // (`fmt.Println`), which also swallows the full stop of a token that ends a
  // sentence — so an entry silently stopped applying at exactly the position
  // where narration most often puts the word ("…beside HTML and CSS."). Retry
  // without the trailing stops and put them back afterwards; only tokens that
  // already missed can change, so no existing pronunciation moves.
  const trimmed = core.replace(/\.+$/, "");
  if (trimmed !== core && trimmed && Object.hasOwn(lexicon.entries, trimmed)) {
    return `${lexicon.entries[trimmed]}${core.slice(trimmed.length)}`;
  }
  return core;
}

/** Speech text for the TTS request: spoken forms joined in token order. */
export function speechTextOf(tokens: readonly string[], lexicon: PronunciationLexicon): string {
  return tokens.map((token) => spokenFormOf(token, lexicon)).join(" ");
}

/**
 * LEXICON_V1's respellings ("struckt", "funk", letter-by-letter initialisms)
 * are tuned for the English Pocket voice. Handed to the Burmese narrator they
 * are just misspelled English, so Burmese narration keeps its own short list:
 * only the English terms the Burmese voice says wrong, respelled the way
 * Burmese developers say them (Chan, 2026-10-15). Every other token is spoken
 * as written. A respelling changes only the speech text of the dialogs that
 * contain the term, so only those dialogs are synthesized again.
 */
const BURMESE_RESPELLINGS: PronunciationLexicon = {
  version: 1,
  entries: {
    // Read as "vite"; the tool's name is French for "fast", said "veet".
    Vite: "veet",
    vite: "veet",
    // Vite's test runner shares its "veet" (Chan, 2026-11-08); the lowercase
    // form is the package and command name the narration says aloud.
    Vitest: "Veet test",
    vitest: "veet test",
    // Read as the Burmese syllable ဒွမ်; developers say it as the word "Dom".
    DOM: "Dom",
    // Read as one run-together word; it is the attribute "class name".
    className: "class name",
    // Spelled out as A P P; developers say "app" as the word "up".
    App: "Up",
    app: "up",
    // Read as "deev"; developers say "dev" (a dev server) like the word "deaf".
    dev: "Deaf",
    // A percentile is a term, said in English ("p ninety-five"), never the letter
    // p before a Burmese number (Chan, 2026-11-13). Narration writes it as p95.
    p95: "p ninety-five",
    p99: "p ninety-nine",
    // The two files the Claude FDE course says by name. A dot between Latin
    // words is read unpredictably, so each is spelled the way developers say it.
    "CLAUDE.md": "Claude M D",
    "SKILL.md": "skill M D",
    // The framework's name is "four D", never a Burmese number before the letter.
    "4D": "four D",
  },
};

const VOXCPM2_BURMESE: PronunciationLexicon = {
  ...BURMESE_RESPELLINGS,
  expandNumbers: spellBurmeseNumbers,
};

/** No-op lexicon for multilingual VoxCPM2 narration outside Burmese (speaks natural text as written). */
export const IDENTITY_LEXICON: PronunciationLexicon = {
  version: 1,
  entries: {},
};

function isEnglishLocale(locale: string): boolean {
  const normalized = locale.trim().toLowerCase().replaceAll("_", "-");
  return normalized === "en" || normalized.startsWith("en-");
}

/** The lexicon a lesson's narration is spoken with, by its locale and optional provider. */
export function narrationLexiconFor(
  locale: string,
  provider?: StudioNarrationProvider,
): PronunciationLexicon {
  const voxCpm2 = provider === "voxcpm2" || provider === "voxcpm2-local";
  if (isBurmeseLocale(locale)) return voxCpm2 ? VOXCPM2_BURMESE : BURMESE_RESPELLINGS;
  if (isEnglishLocale(locale)) return voxCpm2 ? IDENTITY_LEXICON : LEXICON_V1;
  return IDENTITY_LEXICON;
}
