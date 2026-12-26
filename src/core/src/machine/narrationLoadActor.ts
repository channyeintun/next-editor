import { fromTransition } from "xstate";
import type { NarrationLoadEmitted, NarrationLoadFacts } from "./audioActor";

// Each playback session owns a fresh snapshot. Keep the same object on
// repeated progress readings so subscribers only render on a real change.
export type NarrationLoadEvent = NarrationLoadEmitted | { type: "RESET" };

function areNarrationLoadFactsEqual(
  left: NarrationLoadFacts | null,
  right: NarrationLoadFacts,
): boolean {
  return (
    left !== null &&
    left.stage === right.stage &&
    left.readyState === right.readyState &&
    left.bufferedAheadSeconds === right.bufferedAheadSeconds &&
    left.dataArrivals === right.dataArrivals
  );
}

export const narrationLoadActor = fromTransition(
  (state: NarrationLoadFacts | null, event: NarrationLoadEvent): NarrationLoadFacts | null => {
    // XState also passes its internal stop event through this reducer.
    if (event.type !== "NARRATION_LOAD") return event.type === "RESET" ? null : state;
    if (areNarrationLoadFactsEqual(state, event)) return state;
    const { type: _type, ...facts } = event;
    return facts;
  },
  null as NarrationLoadFacts | null,
);
