import type { StudioWhiteboardAsset } from "../plan";
import { isReadingLabel, type Reading } from "../reading";
import type { NarrationAlignment } from "./alignment";
import type { ExtractedNarration } from "./markers";
import type { ScriptAction } from "./schema";

type ReadingAction = Extract<ScriptAction, { readUntil?: string }>;

export function readingIssue(
  action: ReadingAction,
  narration: ExtractedNarration,
  assets: readonly StudioWhiteboardAsset[],
) {
  if (!action.readUntil) return;
  if (!("mark" in action.at) || action.at.offsetMs)
    return "readUntil needs a start mark without an offset";
  const start = narration.markers.get(action.at.mark);
  const end = narration.markers.get(action.readUntil);
  if (!start || !end || end.beforeTokenIndex <= start.beforeTokenIndex)
    return `readUntil "${action.readUntil}" must name a later mark just after the spoken phrase`;
  if (!narration.scenes.some((s) => s.markers.includes(start) && s.markers.includes(end)))
    return "Keep a reading within one scene";
  if (action.type === "slide.point" && !("width" in action.target))
    return "Reading a slide needs a region with width and height";
  if (action.type === "whiteboard.point") {
    const asset = assets.find((asset) => asset.id === action.target.assetId);
    if (asset && !isReadingLabel(asset)) return "Read a single whiteboard text line at a time";
  }
  if (action.type === "editor.point" && /[\r\n]/.test(action.target.text))
    return "Read one line of code at a time";
}

/** The two marks bracket speech, which may paraphrase the visible text.
 * Estimate distance by the length of each spoken token. No text matching,
 * speech synthesis or artificial delay is needed for the rehearsal. */
export function alignReading(
  action: ReadingAction,
  narration: ExtractedNarration,
  alignment: NarrationAlignment,
): Reading | undefined {
  if (!action.readUntil || !("mark" in action.at)) return;
  const start = narration.markers.get(action.at.mark)!;
  const end = narration.markers.get(action.readUntil)!;
  const words = alignment.tokens.slice(start.beforeTokenIndex, end.beforeTokenIndex);
  const lengths = words.map((word, i) => Array.from(word.text).length + (i ? 1 : 0));
  const total = lengths.reduce((sum, value) => sum + value, 0);
  let done = 0;
  return words.map(({ startMs, endMs }, i) => {
    done += lengths[i];
    return { startMs, endMs, edge: done / total };
  });
}
