import { useLayoutEffect, useMemo, useState } from "react";
import type { Recording } from "../core/src/types";
import {
  areWhiteboardViewsEqual,
  DEFAULT_WHITEBOARD_VIEW,
  type WhiteboardView,
} from "../core/src/whiteboard";
import { WHITEBOARD_CANVAS_TARGET_ID } from "./whiteboardSceneAnchor";

type BoardTracks = Pick<Recording, "cursorEvents" | "whiteboardEvents">;
type Size = { width: number; height: number };

/** Frame the whole explanation once. Fitting the current stroke would
 * resize the diagram while the learner follows the pen. Leave intentional
 * camera moves, unmarked recordings and the live canvas alone. */
export function teachingBoardBounds(recording: BoardTracks) {
  const events = recording.whiteboardEvents;
  if (!events?.length) return;
  const pointed = recording.cursorEvents?.some(
    ({ target, pointing }) =>
      target?.id === WHITEBOARD_CANVAS_TARGET_ID &&
      target.cell &&
      (pointing === "rest" || pointing === "ring"),
  );
  if (!pointed) return;
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  for (const { view, upserts } of events) {
    if (view && !areWhiteboardViewsEqual(view, DEFAULT_WHITEBOARD_VIEW)) return;
    for (const { x, y, width, height, isDeleted } of upserts ?? []) {
      if (
        isDeleted ||
        typeof x !== "number" ||
        typeof y !== "number" ||
        typeof width !== "number" ||
        typeof height !== "number"
      )
        continue;
      left = Math.min(left, x, x + width);
      top = Math.min(top, y, y + height);
      right = Math.max(right, x, x + width);
      bottom = Math.max(bottom, y, y + height);
    }
  }
  if (right > left && bottom > top) return { left, right, top, bottom };
}

export function fitTeachingBoard(
  bounds: ReturnType<typeof teachingBoardBounds>,
  size: Size | null,
  recorded: WhiteboardView,
): WhiteboardView {
  if (!bounds || !size || !areWhiteboardViewsEqual(recorded, DEFAULT_WHITEBOARD_VIEW))
    return recorded;
  const { width, height } = size;
  const { left, right, top, bottom } = bounds;
  if (left >= 0 && top >= 0 && right <= width && bottom <= height) return recorded;
  // Leave space for the ring at each side and the board controls above and below.
  const zoom = Math.min(1, (width - 32) / (right - left), (height - 104) / (bottom - top));
  if (!(zoom >= 0.1)) return recorded;
  return {
    zoom,
    scrollX: (width / zoom - left - right) / 2,
    scrollY: (height / zoom - top - bottom) / 2,
  };
}

export function useWhiteboardTeachingView(
  surface: HTMLDivElement | null,
  recording: Recording | null,
  recorded: WhiteboardView,
) {
  const bounds = useMemo(
    () => (recording ? teachingBoardBounds(recording) : undefined),
    [recording],
  );
  const [size, setSize] = useState<Size | null>(null);
  useLayoutEffect(() => {
    if (!surface || !bounds) return;
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect));
    observer.observe(surface);
    return () => observer.disconnect();
  }, [bounds, surface]);
  const view = useMemo(() => fitTeachingBoard(bounds, size, recorded), [bounds, size, recorded]);
  return { view, guided: !!bounds };
}
