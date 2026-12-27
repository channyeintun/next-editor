/** Cues longer than this are split, so each fits a caption line or two. */
export const MAX_CUE_CHARACTERS = 84;
export const MAX_CUE_MS = 7_000;

const graphemeSegmenter =
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

/**
 * Characters as a reader sees them: a Burmese syllable's vowel signs and stacked
 * consonants are code units of their own but take no extra width on the line.
 * ASCII is counted by length, exactly as before.
 */
export function displayLength(text: string): number {
  if (!graphemeSegmenter || !/[\u0080-￿]/.test(text)) return text.length;
  let count = 0;
  for (const _ of graphemeSegmenter.segment(text)) count++;
  return count;
}
