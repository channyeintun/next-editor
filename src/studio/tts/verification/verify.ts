import { foldMyanmarDigits, spellBurmeseNumbers } from "../burmeseNumbers";

/**
 * Transcript comparison for Studio audio verification.
 *
 * Follows the verification method documented on Howard 0.6B's model card:
 * NFC normalization, lowercasing, and removal of whitespace and punctuation,
 * plus folding Burmese digits (`၀–၉`) to ASCII digits (`0–9`) so equivalent
 * digit scripts do not look like transcription errors.
 */

/**
 * Maximum character error rate (CER) accepted as a faithful spoken take.
 * Leaves room for minor Burmese ASR spelling variance, phonetic English
 * loanword spellings, and spoken-vs-numeric digit rendering while still
 * catching gibberish, hallucinated words, and truncated audio.
 */
export const MAX_VERIFICATION_CER = 0.35;

/** Floor on allowed edit distance so short phrases with one loanword do not false-fail. */
const MIN_ALLOWED_EDITS = 4;

/** Expected lengths at or above this fail automatically when the recognizer hears nothing. */
const MIN_LENGTH_FOR_EMPTY_FAILURE = 4;

const NON_WORD_RE = /[^\p{L}\p{M}\p{N}]/gu;

export interface VerificationResult {
  passed: boolean;
  /** Character error rate: `editDistance / expectedLength` (0 when both are empty). */
  cer: number;
  editDistance: number;
  expectedLength: number;
  /** Raw cleaned transcript returned by the recognizer. */
  transcript: string;
}

/** Normalize Burmese/English text for edit-distance comparison. */
export function normalizeForComparison(text: string): string {
  return foldMyanmarDigits(text.normalize("NFC").toLowerCase()).replace(NON_WORD_RE, "");
}

/** Levenshtein edit distance over Unicode code points. */
export function unicodeEditDistance(left: string, right: string): number {
  const a = Array.from(left);
  const b = Array.from(right);
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Uint32Array(n + 1);
  let curr = new Uint32Array(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;

  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    const ai = a[i - 1];
    for (let j = 1; j <= n; j += 1) {
      const cost = ai === b[j - 1] ? 0 : 1;
      const del = prev[j] + 1;
      const ins = curr[j - 1] + 1;
      const sub = prev[j - 1] + cost;
      curr[j] = del < ins ? (del < sub ? del : sub) : ins < sub ? ins : sub;
    }
    const swap = prev;
    prev = curr;
    curr = swap;
  }
  return prev[n];
}

function evaluateTranscript(expectedText: string, transcript: string): VerificationResult {
  const normExpected = normalizeForComparison(expectedText);
  const normActual = normalizeForComparison(transcript);
  const expectedLength = Array.from(normExpected).length;
  const actualLength = Array.from(normActual).length;
  const editDistance = unicodeEditDistance(normExpected, normActual);

  if (expectedLength === 0) {
    return {
      passed: true,
      cer: 0,
      editDistance: 0,
      expectedLength: 0,
      transcript: transcript.trim(),
    };
  }

  const cer = editDistance / expectedLength;
  const maxEdits = Math.max(MIN_ALLOWED_EDITS, Math.ceil(expectedLength * MAX_VERIFICATION_CER));
  const emptyFailure = actualLength === 0 && expectedLength >= MIN_LENGTH_FOR_EMPTY_FAILURE;
  const passed = !emptyFailure && editDistance <= maxEdits;

  return {
    passed,
    cer,
    editDistance,
    expectedLength,
    transcript: transcript.trim(),
  };
}

/**
 * Compare the transcript against the text a TTS provider was asked to
 * speak. When `alternateExpectedText` (such as pre-lexicon display text before
 * pronunciation respellings like "struckt" or "veet") is also supplied, pick
 * whichever comparison matches better so lexicon respellings never false-fail.
 */
export function verifyTranscript(
  expectedText: string,
  transcript: string,
  alternateExpectedText?: string,
): VerificationResult {
  const primary = evaluateTranscript(expectedText, transcript);
  if (!alternateExpectedText || alternateExpectedText === expectedText) {
    return primary;
  }
  // Raj can hear “နှစ်ဆယ့်သုံးသိန်း” as “၂၃ သိန်း” while the caption says
  // “2300000”. Only accept an exact match after spelling the digits out.
  const expanded = spellBurmeseNumbers(transcript);
  if (
    expanded !== transcript &&
    normalizeForComparison(expanded) === normalizeForComparison(expectedText)
  ) {
    return { ...primary, passed: true, cer: 0, editDistance: 0 };
  }
  const alternate = evaluateTranscript(alternateExpectedText, transcript);
  if (alternate.passed !== primary.passed) {
    return alternate.passed ? alternate : primary;
  }
  return alternate.cer < primary.cer ? alternate : primary;
}

/** Human-readable Director warning when a verified chunk still mismatched after retries. */
export function formatMismatchWarning(result: VerificationResult, recognizer: string): string {
  const pct = Math.round(result.cer * 100);
  const heard = result.transcript
    ? `"${result.transcript.length > 80 ? `${result.transcript.slice(0, 80)}…` : result.transcript}"`
    : "nothing intelligible";
  return `${recognizer} transcript check flagged a mismatch (${pct}% CER — heard ${heard}); listen for gibberish or missing words and reword if needed`;
}
