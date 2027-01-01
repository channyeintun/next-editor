import * as z from "zod";

/** A sweep has one baseline. Keep the same rule at import and performance. */
export function isReadingLabel<T extends { kind: string; text?: string }>(
  asset: T,
): asset is T & { kind: "text"; text: string } {
  return asset.kind === "text" && !!asset.text?.trim() && !/[\r\n]/.test(asset.text);
}

/** A phrase starts at its first aligned word, then grows along the line.
 * A pause keeps the same amount of text visible. */
const beat = z.strictObject({
  startMs: z.number().nonnegative(),
  endMs: z.number().positive(),
  edge: z.number().positive().max(1),
});
export const readingSchema = z
  .array(beat)
  .min(1)
  .refine(
    (beats) =>
      beats.at(-1)?.edge === 1 &&
      beats.every(
        ({ startMs, endMs, edge }, i) =>
          endMs > startMs && (!i || (startMs >= beats[i - 1].endMs && edge > beats[i - 1].edge)),
      ),
    "A reading must advance through ordered words and reach the end of the phrase",
  );
export type Reading = z.infer<typeof readingSchema>;

export function readingProgress(words: Reading, timeMs: number) {
  let edge = 0;
  for (const word of words) {
    if (timeMs <= word.startMs) return edge;
    if (timeMs < word.endMs) {
      const t = (timeMs - word.startMs) / (word.endMs - word.startMs);
      return edge + (word.edge - edge) * t;
    }
    edge = word.edge;
  }
  return 1;
}
