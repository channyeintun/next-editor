import { POINTER_AIM_MIN_MS } from "../../core/src/utils/pointerMotion";
import { isPointAction, pointDurationOf } from "./actionTiming";
import type { NarrationAlignment } from "./alignment";
import { requireMarker, type ExtractedNarration } from "./markers";
import type { PlacedAction } from "./pointerChoreography";

/**
 * A bare mark on a point says when the learner should see the target.
 * Use only silence immediately before that word. The original schedule
 * remains the floor for later gestures, including each derived click.
 * An offset or an afterAction chain is an explicit timing instruction.
 */
export function pointArrivals(
  actions: readonly PlacedAction[],
  busyMs: ReadonlyMap<string, number>,
  extracted: ExtractedNarration,
  alignment: NarrationAlignment,
  fixedStarts: ReadonlySet<string>,
) {
  const arrivals = new Map<string, { at: number; arriveByMs: number }>();
  let freeAt = 0;
  for (const { action, at } of actions) {
    const anchor = action.at;
    if (isPointAction(action) && "mark" in anchor && !anchor.offsetMs) {
      const { beforeTokenIndex: index } = requireMarker(extracted, anchor.mark);
      if (index < alignment.tokens.length) {
        const endOfSpeech = alignment.tokens[index - 1]?.endMs ?? 0;
        const start = Math.max(freeAt, endOfSpeech, at - pointDurationOf(action));
        const canLead = !fixedStarts.has(action.id) && at - start >= POINTER_AIM_MIN_MS;
        arrivals.set(action.id, { at: canLead ? start : at, arriveByMs: at });
      }
    }
    freeAt = Math.max(freeAt, at + (busyMs.get(action.id) ?? 0));
  }
  return arrivals;
}
