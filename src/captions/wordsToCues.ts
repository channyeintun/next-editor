import type { CaptionCue, CaptionWord } from "../core/src/types";
import { captionTextFromWords } from "../core/src/utils/captionCues";
import type { TinyAsrWord } from "../speech/tinyasr/runtime";
import { displayLength, MAX_CUE_CHARACTERS, MAX_CUE_MS } from "./cueLimits";

/** Preserve TinyASR timing on the recording clock, including through later audio cuts. */
export function wordsToCues(
  words: readonly TinyAsrWord[],
  offsetMs: number,
  durationMs: number,
): CaptionCue[] {
  const cues: CaptionCue[] = [];
  const time = (seconds: number) =>
    Math.max(0, Math.min(durationMs, Math.round(offsetMs + seconds * 1000)));
  let current: CaptionWord[] = [];
  let length = 0;
  function flush() {
    if (!current.length) return;
    const start = current[0].start;
    const end = current.at(-1)!.end;
    if (end > start) cues.push({ start, end, text: captionTextFromWords(current), words: current });
    current = [];
    length = 0;
  }
  for (const word of words) {
    const text = word.text.trim();
    if (!text) {
      flush();
      continue;
    }
    const start = time(word.start);
    if (start >= durationMs) break;
    const end = time(word.end);
    if (end <= 0) continue;
    const width = displayLength(text);
    const last = current.at(-1);
    if (
      last &&
      (start - last.end >= 800 ||
        /[.!?။。！？]["'”)]*$/u.test(last.text) ||
        end - current[0].start > MAX_CUE_MS ||
        length + (word.join ? 0 : 1) + width > MAX_CUE_CHARACTERS)
    )
      flush();

    // CaptionWord represents one space-delimited token. Fold pieces that
    // TinyASR joins without a space so editing cannot introduce extra spaces.
    if (current.length && last && word.join) {
      last.text += text;
      last.end = end;
    } else {
      if (current.length) length++;
      current.push({ start, end, text });
    }
    length += width;
  }
  flush();
  return cues;
}
