import { useEffect, useRef } from "react";
import { NextEditorActorContext } from "../contexts/NextEditorActorContext";
import type { MouseCursorPosition } from "../core/src/cursor";
import {
  resolveCursorViewportPosition,
  type CursorViewportPosition,
} from "../core/src/utils/cursorCoordinates";
import { getCursorPositionAtTime, getCursorReplaySamples } from "../core/src/utils/cursorReplay";
import { CURSOR_LAYOUT_CHANGE } from "../core/src/utils/cursorLayout";
import { usePausedTeachingPoint } from "../hooks/usePausedTeachingPoint";
import {
  createEditorPointerViewport,
  EDITOR_POINTER_TARGET,
} from "./codeEditor/replayPointerViewport";
import "./teachingPointer.css";

/** Keep the mark off the letters. Monaco aims below the first character,
 * xterm just past the line. A diagram or slide gets an open centre. */
function teachingPointerShape(cursor: MouseCursorPosition, targetId?: string) {
  if (cursor.pointing === "moving") return "moving";
  if (cursor.pointing === "ring") return "spot";
  if (cursor.pointing !== "rest") return "";
  if (cursor.target?.reading) return "reading";
  if (cursor.target?.focusArea) return "area";
  if (targetId === EDITOR_POINTER_TARGET) return "code";
  if (targetId?.startsWith("terminal-")) return "line";
  return "spot";
}

export function TeachingMark({ x = 0, y = 0 }: { x?: number; y?: number }) {
  return (
    <>
      <div className="teaching-text" style={{ left: x, top: y }} />
      <div className="teaching-mark" style={{ left: x, top: y }} />
    </>
  );
}

export function showTeachingPoint(
  element: HTMLElement,
  cursor: MouseCursorPosition,
  point: CursorViewportPosition,
) {
  const shape = teachingPointerShape(cursor, cursor.target?.id);
  if (element.dataset.pointing !== shape) element.dataset.pointing = shape;
  const text = shape && shape !== "moving" ? point.emphasis : undefined;
  if (!text) {
    if (element.hasAttribute("data-cue-text")) element.removeAttribute("data-cue-text");
    return;
  }
  element.toggleAttribute("data-cue-text", true);
  element.style.setProperty("--cue-x", `${text.left}px`);
  element.style.setProperty("--cue-y", `${text.top}px`);
  element.style.setProperty("--cue-width", `${text.width}px`);
  element.style.setProperty("--cue-height", `${text.height}px`);
}

/** Studio rehearsals and learners pausing to read use the same mark as playback. */
export function StillTeachingPointer({ hasParent }: { hasParent?: boolean }) {
  const actor = NextEditorActorContext.useActorRef();
  // Capture updates the session in place. Selecting the last sample would
  // miss a rest with no subsequent frame. Read it on the actor's emissions.
  const live = NextEditorActorContext.useSelector((state) => state.context.session !== null);
  const paused = usePausedTeachingPoint();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || (!live && paused === null)) return;
    let frame = 0;
    let dismissed = false;
    const hide = () => {
      dismissed = true;
      if (element.dataset.pointing) element.dataset.pointing = "";
      cancelAnimationFrame(frame);
      element.style.opacity = "0";
    };
    const { recording } = actor.getSnapshot().context;
    const still =
      recording && paused !== null
        ? getCursorPositionAtTime(getCursorReplaySamples(recording), paused)?.cursor
        : null;
    // A paused seek skips the approach that normally reveals the code on a
    // smaller screen. Only follow an anchored destination, never a live cue.
    const fitCell =
      !live && still?.target?.id === EDITOR_POINTER_TARGET && still.target.cell
        ? createEditorPointerViewport()
        : null;
    const update = () => {
      if (dismissed) return;
      const cursor = live ? actor.getSnapshot().context.session?.lastMousePosition : still;
      if (fitCell && cursor) {
        const { pendingPlaybackEditorSync, editorRefs } = actor.getSnapshot().context;
        if (pendingPlaybackEditorSync) return;
        fitCell(cursor, cursor.target, editorRefs.editor, undefined);
      }
      const point = cursor?.pointing && resolveCursorViewportPosition(cursor);
      if (point && cursor) {
        const origin = hasParent ? element.offsetParent?.getBoundingClientRect() : undefined;
        element.style.transform = `translate3d(${point.x - (origin?.left ?? 0)}px, ${point.y - (origin?.top ?? 0)}px, 0)`;
        showTeachingPoint(element, cursor, point);
        element.style.opacity = "1";
      } else if (element.style.opacity !== "0") {
        if (element.dataset.pointing) element.dataset.pointing = "";
        element.style.opacity = "0";
      }
    };
    const schedule = () => {
      if (!frame && !dismissed)
        frame = requestAnimationFrame(() => {
          frame = 0;
          update();
        });
    };
    const subscription = live || fitCell ? actor.subscribe(schedule) : null;
    update();
    const controller = new AbortController();
    if (!live) {
      window.addEventListener("resize", schedule, { signal: controller.signal });
      for (const event of ["scroll", CURSOR_LAYOUT_CHANGE]) {
        window.addEventListener(event, schedule, { capture: true, signal: controller.signal });
      }
    }
    return () => {
      subscription?.unsubscribe();
      controller.abort();
      hide();
    };
  }, [actor, hasParent, live, paused]);

  if (!live && paused === null) return null;
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="teaching-pointer"
      style={{ position: hasParent ? "absolute" : "fixed" }}
    >
      <TeachingMark />
    </div>
  );
}
