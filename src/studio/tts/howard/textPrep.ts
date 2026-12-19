import { countMyanmarSyllables } from "../../script/alignment";
import { HOWARD_MAX_CHUNK_CHARS } from "./protocol";

/**
 * Burmese and mixed-language text preparation and chunking for Howard 0.6B.
 *
 * Howard's official Space (https://huggingface.co/spaces/aungzaythant/Howard-0.6B)
 * caps every request at 140 code points and splits along sentence (`။`, `!`,
 * `?`, newlines), clause (`၊`), and word boundaries. On the 0.6B x-vector-only
 * talker, sending multi-sentence or 200–500 char dialogs in one call causes
 * long unnatural pauses between sentences, alignment drift (gibberish), and
 * runaway takes. Splitting into sentence-sized chunks and joining them with
 * fixed silence gaps keeps rhythm consistent across the whole lesson.
 */

/** Short sentence fragments below this length merge with a neighbor to avoid early EOS. */
const MIN_CHUNK_CHARS = 20;

/**
 * Silence inserted between consecutive trimmed chunks. Each trimmed chunk
 * keeps 30 ms lead and 60 ms tail (90 ms combined), so the total
 * voiced-to-voiced pause is 240 ms after a sentence, 160 ms after a clause
 * split, and 90 ms after a forced word/grapheme split.
 */
export const HOWARD_SENTENCE_GAP_MS = 150;
export const HOWARD_CLAUSE_GAP_MS = 70;
export const HOWARD_WORD_GAP_MS = 0;

type BoundaryKind = "sentence" | "clause" | "word";

export interface HowardChunk {
  text: string;
  /** Silence inserted after this chunk when joined with the next one (0 for the last chunk). */
  gapAfterMs: number;
}

interface RawSegment {
  text: string;
  boundary: BoundaryKind;
}

const wordSegmenter = new Intl.Segmenter("my", { granularity: "word" });
const graphemeSegmenter = new Intl.Segmenter("my", { granularity: "grapheme" });

/**
 * Curly apostrophe between two ASCII alphanumerics becomes ASCII `'`, keeping
 * contractions like `don’t` intact for qwentts.cpp's pre-tokenizer.
 */
const INNER_APOSTROPHE_RE = /(?<=[A-Za-z0-9])’(?=[A-Za-z0-9])/g;
/** Trailing-off pauses (`…`, `...`) and em-dashes become Burmese clause pauses. */
const PAUSE_PUNCT_RE = /\s*(?:…|\.{3,}|—)\s*/g;
/**
 * qwentts.cpp's `bpe.h` inspects whitespace bytes directly, so normalize every
 * Unicode space and zero-width space to plain ASCII space before sending.
 */
const UNICODE_WS_RE = /[\s\u00A0\u2000-\u200B\u202F\u205F\u3000]+/g;
const DUPLICATE_PAUSE_RE = /၊(?:\s*၊)+/g;
const SPACE_BEFORE_MY_PUNCT_RE = /\s+([။၊])/g;
/** Matches a Burmese sentence end, or ASCII `!`/`?`/`.` followed by whitespace or end-of-line. */
const SENTENCE_SPLIT_RE =
  /(?:[။]+|[!?]+(?=[”’"')\]】»]*(?:\s|$))|\.(?=[”’"')\]】»]*(?:\s|$)))[”’"')\]】»]*/gu;
const CLAUSE_END_RE = /၊[”’"')\]】»]*/gu;
/** Ends that already signal a sentence stop or clause pause to Qwen3-TTS. */
const CHUNK_TERMINAL_RE = /[။!?.၊][”’"')\]】»]*$/u;
const ASCII_TOKEN_RE = /[A-Za-z0-9]+/g;

function codePointCount(text: string): number {
  return Array.from(text).length;
}

function normalizeLine(line: string): string {
  return line
    .normalize("NFC")
    .replace(INNER_APOSTROPHE_RE, "'")
    .replace(PAUSE_PUNCT_RE, "၊ ")
    .replace(UNICODE_WS_RE, " ")
    .replace(DUPLICATE_PAUSE_RE, "၊")
    .replace(SPACE_BEFORE_MY_PUNCT_RE, "$1")
    .replace(/^၊\s*/, "")
    .trim();
}

/** Normalize one utterance for Howard while preserving line breaks as sentence boundaries. */
export function normalizeHowardText(raw: string): string {
  return raw
    .split(/\r\n|\r|\n/)
    .map(normalizeLine)
    .filter(Boolean)
    .join("\n");
}

function splitLineIntoSentences(line: string): string[] {
  const sentences: string[] = [];
  let cursor = 0;
  SENTENCE_SPLIT_RE.lastIndex = 0;
  for (
    let match = SENTENCE_SPLIT_RE.exec(line);
    match !== null;
    match = SENTENCE_SPLIT_RE.exec(line)
  ) {
    const end = match.index + match[0].length;
    const part = line.slice(cursor, end).trim();
    if (part) sentences.push(part);
    cursor = end;
  }
  const rest = line.slice(cursor).trim();
  if (rest) sentences.push(rest);
  return sentences;
}

/**
 * Merge ultra-short sentence fragments with a neighbor when they fit under
 * `maxChars`, so Qwen3-TTS does not receive isolated 1-word requests prone to
 * early EOS.
 */
function mergeShortSentences(sentences: string[], maxChars: number): string[] {
  const merged: string[] = [];
  let pendingPrefix = "";

  for (const sentence of sentences) {
    const current = pendingPrefix ? `${pendingPrefix} ${sentence}` : sentence;
    pendingPrefix = "";
    const len = codePointCount(current);

    if (len < MIN_CHUNK_CHARS) {
      if (merged.length > 0 && codePointCount(merged[merged.length - 1]) + 1 + len <= maxChars) {
        merged[merged.length - 1] = `${merged[merged.length - 1]} ${current}`;
      } else {
        pendingPrefix = current;
      }
      continue;
    }

    if (len <= maxChars) {
      merged.push(current);
      continue;
    }

    // `pendingPrefix` pushed a sentence over the limit: emit it alone and retry `sentence`.
    const prefixLen = current.length - sentence.length - 1;
    if (prefixLen > 0 && codePointCount(sentence) < len) {
      const prefix = current.slice(0, prefixLen).trim();
      if (prefix) merged.push(prefix);
    }
    merged.push(sentence);
  }

  if (pendingPrefix) {
    if (
      merged.length > 0 &&
      codePointCount(merged[merged.length - 1]) + 1 + codePointCount(pendingPrefix) <= maxChars
    ) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${pendingPrefix}`;
    } else {
      merged.push(pendingPrefix);
    }
  }
  return merged;
}

function segmentEnds(segmenter: Intl.Segmenter, text: string): Set<number> {
  return new Set(
    Array.from(segmenter.segment(text), ({ index, segment }) => index + segment.length),
  );
}

function splitLongSentence(sentence: string, maxChars: number): RawSegment[] {
  const wordEnds = segmentEnds(wordSegmenter, sentence);
  const clauseEnds = new Set<number>();
  CLAUSE_END_RE.lastIndex = 0;
  for (
    let match = CLAUSE_END_RE.exec(sentence);
    match !== null;
    match = CLAUSE_END_RE.exec(sentence)
  ) {
    clauseEnds.add(match.index + match[0].length);
  }

  const graphemes = Array.from(graphemeSegmenter.segment(sentence), ({ index, segment }) => ({
    end: index + segment.length,
    length: codePointCount(segment),
  }));

  const segments: RawSegment[] = [];
  let start = 0;
  while (start < graphemes.length) {
    let next = start;
    let length = 0;
    const clauseCandidates: number[] = [];
    const wordCandidates: number[] = [];

    while (next < graphemes.length && length + graphemes[next].length <= maxChars) {
      const { end, length: graphemeLength } = graphemes[next];
      length += graphemeLength;
      next += 1;
      if (clauseEnds.has(end)) clauseCandidates.push(next);
      if (wordEnds.has(end)) wordCandidates.push(next);
    }

    if (next === start) {
      // One grapheme cluster exceeds `maxChars`; emit it whole rather than cutting combining marks.
      next = start + 1;
    }

    const sliceStart = start === 0 ? 0 : graphemes[start - 1].end;
    if (next === graphemes.length) {
      const tail = sentence.slice(sliceStart).trim();
      if (tail) segments.push({ text: tail, boundary: "sentence" });
      break;
    }

    let end = next;
    let boundary: BoundaryKind = "word";
    if (clauseCandidates.length > 0) {
      const lastClause = clauseCandidates[clauseCandidates.length - 1];
      const remaining = graphemes.slice(lastClause).reduce((sum, g) => sum + g.length, 0);
      // Avoid leaving a tiny orphan tail when an earlier clause break works cleanly.
      end =
        remaining < MIN_CHUNK_CHARS && clauseCandidates.length > 1
          ? clauseCandidates[clauseCandidates.length - 2]
          : lastClause;
      boundary = "clause";
    } else if (wordCandidates.length > 0) {
      const lastWord = wordCandidates[wordCandidates.length - 1];
      const remaining = graphemes.slice(lastWord).reduce((sum, g) => sum + g.length, 0);
      // Avoid leaving a tiny orphan word when an earlier word break in the
      // second half of the window keeps both chunks well-sized.
      let chosen = lastWord;
      if (remaining < MIN_CHUNK_CHARS && wordCandidates.length > 1) {
        const minSplit = start + Math.floor((lastWord - start) / 2);
        for (let idx = wordCandidates.length - 2; idx >= 0; idx -= 1) {
          const candidate = wordCandidates[idx];
          if (candidate < minSplit) break;
          const tailLen = graphemes.slice(candidate).reduce((sum, g) => sum + g.length, 0);
          if (tailLen >= MIN_CHUNK_CHARS) {
            chosen = candidate;
            break;
          }
        }
      }
      end = chosen;
      boundary = "word";
    }

    const part = sentence.slice(sliceStart, graphemes[end - 1].end).trim();
    if (part) segments.push({ text: part, boundary });
    start = end;
  }

  return segments;
}

function gapAfterBoundary(boundary: BoundaryKind): number {
  switch (boundary) {
    case "sentence":
      return HOWARD_SENTENCE_GAP_MS;
    case "clause":
      return HOWARD_CLAUSE_GAP_MS;
    case "word":
      return HOWARD_WORD_GAP_MS;
  }
}

/**
 * Split one dialog into normalized chunks sized for Howard 0.6B, each paired
 * with the silence gap to insert after it.
 */
export function prepareHowardChunks(
  speechText: string,
  maxChars = HOWARD_MAX_CHUNK_CHARS,
): HowardChunk[] {
  const normalized = normalizeHowardText(speechText);
  if (!normalized) return [];

  const budget = Math.max(1, maxChars);
  // Append ။ to sentences missing terminal punctuation before length-splitting
  // so every returned chunk stays within `budget` code points.
  const sentences = normalized
    .split("\n")
    .flatMap(splitLineIntoSentences)
    .map((sentence) => (CHUNK_TERMINAL_RE.test(sentence) ? sentence : `${sentence}။`));
  const grouped = mergeShortSentences(sentences, budget);
  const segments: RawSegment[] = grouped.flatMap((sentence) =>
    codePointCount(sentence) <= budget
      ? [{ text: sentence, boundary: "sentence" as const }]
      : splitLongSentence(sentence, budget),
  );

  return segments.map((segment, index) => {
    const isLast = index === segments.length - 1;
    const text =
      (segment.boundary === "sentence" || isLast) &&
      !CHUNK_TERMINAL_RE.test(segment.text) &&
      codePointCount(segment.text) < budget
        ? `${segment.text}။`
        : segment.text;
    return {
      text,
      gapAfterMs: isLast ? 0 : gapAfterBoundary(segment.boundary),
    };
  });
}

/**
 * Approximate spoken syllables in a Burmese / English chunk so duration checks
 * catch truncated early-EOS takes and runaway gibberish without rejecting
 * normal fast or slow speech.
 */
export function estimateHowardSyllables(text: string): number {
  let syllables = countMyanmarSyllables(text);
  ASCII_TOKEN_RE.lastIndex = 0;
  for (let match = ASCII_TOKEN_RE.exec(text); match !== null; match = ASCII_TOKEN_RE.exec(text)) {
    const token = match[0];
    if (/^[0-9]+$/.test(token)) {
      syllables += token.length;
    } else if (/^[A-Z]+$/.test(token) && token.length <= 5) {
      syllables += token.length;
    } else {
      syllables += Math.ceil(token.length / 3);
    }
  }
  return Math.max(1, syllables);
}
