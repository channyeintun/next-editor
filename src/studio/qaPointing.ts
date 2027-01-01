import type { Recording } from "../core/src";
import { findTimedEventIndexAtOrBefore } from "../core/src/utils/timedIndex";
import { CURSOR_STEP_MS } from "./async";
import type { StudioPlan } from "./plan";
import type { ActionReceipt, StudioCheckResult } from "./report";

export const POINTING_CHECK_ID = "pointing.arrival";
// Timer quantization and painting can move a cue a few frames. This is
// render tolerance, not a claim about how quickly a learner can look.
const TOLERANCE_MS = 3 * CURSOR_STEP_MS;

/** Read the actual rest and release from the encoded track. Receipts only
 * identify the relevant gesture, never stand in for a recorded point. */
function restInterval<T extends { timestamp: number }>(
  samples: T[],
  receipt: ActionReceipt,
  duration: number,
  resting: (sample: T) => boolean,
) {
  if (receipt.startedAtMs === null || receipt.endedAtMs === null) return;
  // A following gesture can start on this same clock tick. Ignore its
  // departure while looking for the last recorded sample of this one.
  let index = findTimedEventIndexAtOrBefore(samples, receipt.endedAtMs + 1, -1);
  while (
    index >= 0 &&
    !resting(samples[index]) &&
    samples[index].timestamp >= receipt.endedAtMs - 1
  )
    index--;
  if (index < 0 || !resting(samples[index])) return;
  // A lost gesture can leave a previous target on screen. Only a repeat
  // at the same position can legitimately reuse its encoded sample.
  if (samples[index].timestamp < receipt.startedAtMs - 1 && receipt.detail?.travelMs !== 0) return;
  let first = index;
  while (first > 0 && resting(samples[first - 1])) first--;
  let next = index + 1;
  while (next < samples.length && resting(samples[next])) next++;
  return {
    startSample: samples[first],
    endSample: samples[index],
    from: Math.max(receipt.startedAtMs, samples[first].timestamp),
    until: Math.min(duration, samples[next]?.timestamp ?? duration),
  };
}

/** Check the first word after each unshifted point mark. Only the author
 * can tell whether the named object is right or the whole phrase got time. */
export function pointingChecks(
  plan: StudioPlan,
  recording: Recording,
  receipts: readonly ActionReceipt[],
): StudioCheckResult[] {
  const byId = new Map(receipts.map((receipt) => [receipt.actionId, receipt]));
  const offset = recording.audioStartOffsetMs ?? 0;
  const words = new Map(
    plan.narration.captions.cues.flatMap((cue) =>
      (cue.words ?? []).map((word) => [word.start, word] as const),
    ),
  );
  let count = 0;
  let completedReadings = 0;
  let shortest = Infinity;
  let worstLag = -Infinity;
  const issues: string[] = [];

  for (const action of plan.actions) {
    if (!("arriveByMs" in action) || action.arriveByMs === undefined) continue;
    const receipt = byId.get(action.id);
    if (receipt?.status !== "ok") continue;
    const word = words.get(action.arriveByMs);
    const label = word ? `${action.id} (“${word.text}”)` : action.id;
    count++;
    const rest =
      action.type === "pdf.point"
        ? restInterval(
            recording.pdfEvents ?? [],
            receipt,
            recording.duration,
            (event) =>
              event.isOpen &&
              event.point?.x === action.target.x &&
              event.point.y === action.target.y,
          )
        : restInterval(recording.cursorEvents ?? [], receipt, recording.duration, (event) => {
            if (!event.visible || event.pointing !== "rest" || (event.flags ?? 0) & 1) return false;
            const target = event.target;
            if (action.type === "surface.point" && target?.id !== action.target.id) return false;
            if (
              (action.type === "preview.point" ||
                action.type === "surface.point" ||
                (action.type === "slide.point" && "width" in action.target)) &&
              !target?.focusArea
            )
              return false;
            return !!target?.reading === ("reading" in action && !!action.reading);
          });
    if (!rest) {
      issues.push(`${label} has no recorded rest`);
      continue;
    }
    const expected = action.arriveByMs + offset;
    const reading = "reading" in action ? action.reading : undefined;
    const lastWordEnd = reading?.at(-1)?.endMs ?? word?.end;
    const end = lastWordEnd === undefined ? undefined : lastWordEnd + offset;
    if (reading) {
      const start = "target" in rest.startSample && rest.startSample.target?.reading;
      const finish = "target" in rest.endSample && rest.endSample.target?.reading;
      if (!start || !finish || start.progress !== 0 || finish.progress !== 1) {
        issues.push(`${label} did not sweep the complete phrase`);
        continue;
      }
      completedReadings++;
    }
    const lag = Math.round(rest.from - expected);
    const hold = Math.round(rest.until - rest.from);
    worstLag = Math.max(worstLag, lag);
    shortest = Math.min(shortest, hold);
    if (lag > TOLERANCE_MS || (word && rest.from >= word.end + offset))
      issues.push(`${label} landed ${lag} ms late`);
    else if (rest.until <= expected || (end !== undefined && rest.until + TOLERANCE_MS < end))
      issues.push(
        `${label} left before the ${reading ? "phrase" : "word"} finished (${hold} ms hold)`,
      );
  }

  if (!count) return [];
  const latest = worstLag <= 0 ? `${-worstLag} ms ahead` : `${worstLag} ms late`;
  return [
    {
      id: POINTING_CHECK_ID,
      advisory: true,
      ok: issues.length === 0,
      detail: issues.length
        ? `${issues.length} of ${count} marked points need review. ${issues.slice(0, 4).join(". ")}. Allow space before the word and hold through it.`
        : `${count} marked points held through their first word.${completedReadings ? ` Completed ${completedReadings} reading gesture${completedReadings === 1 ? "" : "s"}.` : ""} Latest landing ${latest}, shortest hold ${shortest} ms.`,
    },
  ];
}
