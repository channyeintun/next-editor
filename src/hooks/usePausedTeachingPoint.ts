import { useEffect, useMemo, useState } from "react";
import { NextEditorActorContext } from "../contexts/NextEditorActorContext";
import { getCursorPositionAtTime, getCursorReplaySamples } from "../core/src/utils/cursorReplay";

/** Pausing to inspect a cue keeps both the marker and its subject. The
 * first interaction hands the workspace back, even at the same timestamp. */
export function usePausedTeachingPoint() {
  const time = NextEditorActorContext.useSelector((state) => {
    const { recording, timeline } = state.context;
    if (!recording || !state.matches({ playback: "paused" })) return null;
    const result = getCursorPositionAtTime(getCursorReplaySamples(recording), timeline.currentTime);
    const phase = result?.cursor.pointing;
    return phase === "rest" || phase === "ring" ? timeline.currentTime : null;
  });
  // Replaying and pausing at the same word is a new opportunity to inspect it.
  const pause = useMemo(() => (time === null ? null : { time }), [time]);
  const [released, release] = useState<typeof pause>(null);
  useEffect(() => {
    if (!pause) return;
    const controller = new AbortController();
    const takeOver = () => {
      controller.abort();
      release(pause);
    };
    for (const event of ["pointerdown", "keydown", "wheel"]) {
      window.addEventListener(event, takeOver, { capture: true, signal: controller.signal });
    }
    return () => controller.abort();
  }, [pause]);
  return pause === released ? null : time;
}
