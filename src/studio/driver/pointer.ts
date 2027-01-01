import { readingProgress, type Reading } from "../reading";
import type { CursorReading, CursorTargetRect } from "../../core/src/cursor";
import { findCursorReplayRoot } from "../../core/src/utils/cursorCoordinates";
import {
  POINTER_PRESS_MS,
  POINTER_SETTLE_MS,
  easePointerAim,
  pointerAimDurationMs,
} from "../../core/src/utils/pointerMotion";
import {
  markTeachingPoint,
  resolveTeachingArea,
  type TeachingPoint,
} from "../../core/src/utils/teachingPointer";
import { dispatchRecordedCursorVisibility } from "../../core/src/utils/recordedCursorVisibility";
import { CURSOR_STEP_MS, StudioActionError, throwIfAborted, tween, waitUntil } from "../async";
import type { RenderClock } from "../renderClock";
import { describeStudioTarget, resolveStudioTarget, studioTargetAimPoint } from "../targets";
import type { StudioDriver, StudioDriverDeps } from "./index";
import { previewAimPoint } from "./nodeRuntime";

/**
 * The studio pointer: the one place the recorded mouse lives. It owns where
 * the pointer last rested and whether it is hidden, and every domain that
 * moves it (a control click, a drag-select, a point at the console, the
 * preview, a slide or the whiteboard, the pen drawing on the board, a dock
 * change, a slide taking the stage) goes through the controller below.
 */

// How long a pointer move waits for its control to render (see moveCursor).
const TARGET_APPEAR_MS = 500;

// The quickest a pointer move may be squeezed to: one quick stroke, about what
// a single recorded hand movement took at any range.
const MIN_TRAVEL_MS = 150;

export interface PointerPoint {
  x: number;
  y: number;
}

export const roundPoint = (point: PointerPoint): PointerPoint => ({
  x: Math.round(point.x),
  y: Math.round(point.y),
});

/**
 * The topmost element at (x, y) inside the cursor-replay root, or null.
 *
 * The mouse-tracking actor drops any sample whose target sits outside the
 * cursor-replay root, and the studio console panel is fixed above the editor
 * but mounted outside that root — so the plain topmost hit would be that panel.
 * Hit-testing through the stack finds what the app itself shows at the point.
 */
function topmostInReplayRoot(x: number, y: number): Element | null {
  const root = findCursorReplayRoot(document);
  const stack =
    typeof document.elementsFromPoint === "function" ? document.elementsFromPoint(x, y) : [];
  return stack.find((candidate) => !root || root.contains(candidate)) ?? null;
}

/**
 * The element a synthetic pointer sample at (x, y) is dispatched on: the
 * topmost one inside the cursor-replay root (so no sample is silently lost
 * under the studio console), falling back to the action's target.
 */
export function cursorDispatchTarget(x: number, y: number, fallback: Element): Element {
  return topmostInReplayRoot(x, y) ?? fallback;
}

/**
 * Whether something else covers `element` at `point` — a maximized slide or
 * whiteboard over the runner dock, say. A hand cannot click what it cannot
 * see. Unknown (no hit-testing) counts as uncovered.
 */
export function isCoveredAt(point: PointerPoint, element: Element): boolean {
  const top = topmostInReplayRoot(point.x, point.y);
  return top !== null && top !== element && !element.contains(top);
}

/** Use the same bottom edge on approach and at rest. Check visibility at
 * the subject, not just outside it (where another control may start). */
export function areaAim(surface: Element, area: CursorTargetRect, description: string) {
  return () => {
    const rect = surface.getBoundingClientRect();
    const point = resolveTeachingArea(rect, area);
    if (
      !point ||
      !surface.isConnected ||
      surface.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false
    ) {
      throw new StudioActionError(`${description} is no longer visible`);
    }
    const {
      x,
      y,
      emphasis: { height, width },
    } = point;
    if (
      x - width / 2 < -1 ||
      y - height < -1 ||
      x + width / 2 > window.innerWidth + 1 ||
      y > window.innerHeight + 1 ||
      isCoveredAt(roundPoint({ x, y: y - height / 2 }), surface)
    ) {
      throw new StudioActionError(`${description} is covered or off screen. Reveal it first.`);
    }
    return { x, y: Math.min(y, rect.top + rect.height - 1) };
  };
}

export interface StudioPointer {
  /** Current position on the lesson timeline. */
  nowMs(): number;
  /** Hide the pointer where it rests until its next gesture (idempotent). */
  hide(): void;
  /** Show a hidden pointer at `point`; a visible pointer is left alone. */
  revealAt(point: PointerPoint): void;
  /** Re-record a resting pointer against the app root (no-op while hidden). */
  pinToApp(): void;
  /** Dispatch one synthetic pointer sample at (x, y), `buttons` 1 while held. */
  dispatch(
    x: number,
    y: number,
    element: Element,
    buttons?: number,
    pointing?: TeachingPoint,
  ): void;
  /**
   * The same sample, dispatched on `element` itself rather than on whatever is
   * topmost at the point. For a surface that reacts to pointer events of its
   * own — the whiteboard canvas would take a button-held move as its own
   * gesture — the sample goes to the surface's container: it is still recorded
   * against that surface, and nothing inside it hears it.
   */
  dispatchOn(
    x: number,
    y: number,
    element: Element,
    buttons?: number,
    pointing?: TeachingPoint,
  ): void;
  isHidden(): boolean;
  /** Where the last sample landed, or null before the first one. */
  lastPoint(): PointerPoint | null;
  /** Milliseconds since the pointer last moved, appeared or hid (Infinity before the first). */
  restedMs(): number;
  /** Hide a pointer that rests inside `surface` (which is about to close or change). */
  hideOver(surface: Element | null): void;
}

/**
 * The pointer's sense of "how long since it last moved" is performance time,
 * on the render's clock, so the pen's lead-in decision (whiteboardPen.ts) reads
 * the same time the recorded samples are stamped with.
 */
export function createStudioPointer(
  clock: Pick<RenderClock, "perfNow">,
  sessionStartPerf = clock.perfNow(),
): StudioPointer {
  let lastCursorPoint: PointerPoint | null = null;
  // Whether the recorded pointer is hidden right now (mouseTrackingActor records
  // every sample hidden until it is shown again).
  let pointerHidden = false;
  let lastSampleAt = Number.NEGATIVE_INFINITY;

  const dispatchOn = (
    x: number,
    y: number,
    element: Element,
    buttons = 0,
    pointing?: TeachingPoint,
  ) => {
    // Synthetic pointer input rides the exact capture path human input uses:
    // the mouse-tracking actor listens on the document in the capture phase,
    // so dispatching on the element under the point yields target-aware
    // samples (`createCursorPositionFromClientPoint` walks up from `target`).
    // `buttons` is 1 while the button is held — a click's press, or a select
    // drag — and 0 otherwise, so the recorded cursor shows the press.
    const event = new PointerEvent("pointermove", {
      clientX: x,
      clientY: y,
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerType: "mouse",
      buttons,
    });
    if (pointing) markTeachingPoint(event, pointing);
    element.dispatchEvent(event);
    lastCursorPoint = { x, y };
    lastSampleAt = clock.perfNow();
  };

  const dispatch = (
    x: number,
    y: number,
    element: Element,
    buttons = 0,
    pointing?: TeachingPoint,
  ) => dispatchOn(x, y, cursorDispatchTarget(x, y, element), buttons, pointing);

  // Hands off the mouse. The pointer disappears where it rests — at the start,
  // before it has anything to point at; while typing, as the OS hides it; under
  // a slide or whiteboard that covers what it was resting on — and stays hidden
  // until its next gesture. A pointer parked on stale code reads as noise.
  const hide = () => {
    if (pointerHidden) return;
    const at = lastCursorPoint ?? {
      x: Math.round(window.innerWidth / 2),
      y: Math.round(window.innerHeight / 2),
    };
    dispatchRecordedCursorVisibility({ x: at.x, y: at.y, visible: false });
    pointerHidden = true;
    lastSampleAt = clock.perfNow();
  };

  const hideOver = (surface: Element | null) => {
    if (pointerHidden || !lastCursorPoint || !surface) return;
    const rect = surface.getBoundingClientRect();
    const { x, y } = lastCursorPoint;
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
      hide();
    }
  };

  // A hidden pointer never travels: it reappears on the spot its next gesture
  // starts from, so the only motion a learner sees is the gesture itself.
  const revealAt = (point: PointerPoint) => {
    if (!pointerHidden) return;
    dispatchRecordedCursorVisibility({ x: point.x, y: point.y, visible: true });
    pointerHidden = false;
    lastCursorPoint = point;
    lastSampleAt = clock.perfNow();
  };

  // Pin a resting pointer to the app itself just before the layout under it
  // changes (the runner dock opening or shutting). Replay places a sample
  // relative to the element it was recorded over, so a pointer resting on the
  // dock would ride along with the dock's edge — off the bottom of the screen
  // once it shuts. Recorded against the app root, the same spot stays put while
  // the panel moves under it, whenever replay applies the layout change.
  const pinToApp = () => {
    if (pointerHidden || !lastCursorPoint) return;
    const root = findCursorReplayRoot(document);
    if (!root) return;
    root.dispatchEvent(
      new PointerEvent("pointermove", {
        clientX: lastCursorPoint.x,
        clientY: lastCursorPoint.y,
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerType: "mouse",
        buttons: 0,
      }),
    );
  };

  // Until its first gesture the pointer has nothing to point at.
  hide();

  return {
    nowMs: () => clock.perfNow() - sessionStartPerf,
    hide,
    revealAt,
    pinToApp,
    dispatch,
    dispatchOn,
    isHidden: () => pointerHidden,
    lastPoint: () => lastCursorPoint,
    restedMs: () => clock.perfNow() - lastSampleAt,
    hideOver,
  };
}

/**
 * The point gesture every surface shares (a console line, a preview element,
 * a spot on a slide, an asset on the whiteboard): the pointer goes to `aim`
 * and rests. No click — it points. A hidden pointer appears on the spot, since
 * a hidden pointer never travels; a visible one makes the straight, eased move
 * a hand makes toward a target, for the time its distance needs and never
 * longer than `durationMs`.
 *
 * `aim` is read again on every step, so a target that is still settling (a
 * panel sliding open) is followed. `surface` is the element the samples are
 * recorded against; with `exact` they are dispatched on it directly
 * (StudioPointer.dispatchOn).
 */
export async function pointAndRest(
  pointer: StudioPointer,
  {
    aim,
    surface,
    durationMs,
    signal,
    clock,
    exact = false,
    area,
    reading,
    extent,
  }: {
    aim: () => PointerPoint;
    surface: Element;
    durationMs: number;
    signal: AbortSignal;
    clock: RenderClock;
    exact?: boolean;
    area?: CursorTargetRect;
    reading?: Reading;
    extent?: Omit<CursorReading, "progress">;
  },
): Promise<{ travelMs: number }> {
  const send = exact ? pointer.dispatchOn : pointer.dispatch;
  const rest: TeachingPoint = reading
    ? { area, reading: { progress: 0, ...extent } }
    : area
      ? { area }
      : "rest";
  // Approach the start of the phrase and leave from the last word. Text
  // grids keep their original cell as the anchor for the whole phrase.
  const destination = (progress: number) => {
    const at = aim();
    if (!reading || !area) return at;
    const width = surface.getBoundingClientRect().width * area.width;
    return { x: at.x + (progress - 0.5) * width, y: at.y };
  };
  const from = pointer.isHidden() ? null : pointer.lastPoint();
  let travelMs = 0;
  if (!from) {
    const at = roundPoint(destination(0));
    pointer.revealAt(at);
    // Re-anchor the reveal through the surface, clear of recorder controls.
    send(at.x, at.y, surface, 0, rest);
  } else {
    const first = destination(0);
    travelMs = Math.min(
      durationMs,
      pointerAimDurationMs(Math.hypot(first.x - from.x, first.y - from.y)),
    );
    await tween(clock, travelMs, easePointerAim, signal, (eased, progress) => {
      const to = destination(0);
      send(
        Math.round(from.x + (to.x - from.x) * eased),
        Math.round(from.y + (to.y - from.y) * eased),
        surface,
        0,
        progress < 1 ? "moving" : rest,
      );
    });
  }
  if (reading) {
    // Stamp only the advancing edge. Pauses cost no extra recording
    // samples. The final sample holds the whole phrase until the next cue.
    const end = reading.at(-1)!.endMs;
    let last = 0;
    while (last < 1) {
      throwIfAborted(signal);
      const time = pointer.nowMs();
      const progress = readingProgress(reading, time);
      if (progress > last) {
        const at = roundPoint(destination(progress));
        send(at.x, at.y, surface, 0, { area, reading: { progress, ...extent } });
        last = progress;
      }
      if (time >= end) break;
      await clock.sleep(Math.max(1, Math.min(CURSOR_STEP_MS, end - time)), signal);
    }
  }
  return { travelMs };
}

export async function moveCursor(
  deps: Pick<StudioDriverDeps, "preview" | "signal" | "clock">,
  pointer: StudioPointer,
  { target, durationMs, press = false }: Parameters<StudioDriver["moveCursor"]>[0],
): ReturnType<StudioDriver["moveCursor"]> {
  const { signal, clock } = deps;
  // Performance time: the target's real wait below costs the rest only the
  // time it took on the render's clock (none on a virtual one).
  const started = clock.perfNow();
  // A control can take a frame to appear — the Run button renders once the
  // dock it lives in has opened — so give it a moment before failing.
  if (!resolveStudioTarget(target)) {
    try {
      await waitUntil(() => resolveStudioTarget(target) !== null, {
        timeoutMs: TARGET_APPEAR_MS,
        signal,
        description: describeStudioTarget(target),
      });
    } catch {
      throwIfAborted(signal);
    }
  }
  const frame = resolveStudioTarget(target);
  if (!frame) {
    throw new StudioActionError(`Missing studio target: ${describeStudioTarget(target)}`);
  }

  // Aiming into the preview is best-effort: the authored preview.click /
  // preview.input that follows, with its own timeout and retry, stays the
  // one check that fails the render. An element that is not mounted yet,
  // hidden, or off the preview's view just gets no click from the pointer.
  let previewPoint: PointerPoint | null = null;
  if (target.kind === "preview") {
    let skipped = "the element is hidden or outside the preview's visible area";
    try {
      previewPoint = await previewAimPoint(
        deps,
        target.testId,
        frame,
        Math.min(2_000, Math.max(250, durationMs)),
      );
    } catch (error) {
      throwIfAborted(signal);
      skipped = `the preview element could not be located: ${error instanceof Error ? error.message : String(error)}`;
    }
    if (!previewPoint) {
      return { target: describeStudioTarget(target), skipped };
    }
  }
  // Re-resolved every step: a React re-render can swap the DOM node, and
  // layout can shift while the pointer travels.
  const destination = (): { point: PointerPoint; element: Element } => {
    if (previewPoint) return { point: previewPoint, element: frame };
    const element = resolveStudioTarget(target);
    const rect = element?.getBoundingClientRect();
    if (!element || !rect || (rect.width === 0 && rect.height === 0)) {
      throw new StudioActionError(
        `Studio target became invisible: ${describeStudioTarget(target)}`,
      );
    }
    return { point: studioTargetAimPoint(element), element };
  };

  const initial = destination();
  if (isCoveredAt(initial.point, initial.element)) {
    return {
      target: describeStudioTarget(target),
      skipped: "something else covers it on screen",
    };
  }

  // The plan budgets the longest approach; the move takes the time its real
  // distance needs (pointerAimDurationMs) and starts later instead of
  // crawling, so it still arrives when the plan said it would.
  const clickMs = press ? POINTER_SETTLE_MS + POINTER_PRESS_MS : 0;
  const travelBudgetMs = Math.max(0, durationMs - clickMs);
  const from = pointer.isHidden() ? null : pointer.lastPoint();
  const aim = destination().point;
  // Never squeezed below one quick stroke, even when a late start left no
  // budget: a hand does not teleport.
  const travelMs = from
    ? Math.min(
        Math.max(travelBudgetMs, MIN_TRAVEL_MS),
        pointerAimDurationMs(Math.hypot(aim.x - from.x, aim.y - from.y)),
      )
    : 0;
  const restMs = travelBudgetMs - travelMs - (clock.perfNow() - started);
  if (restMs > 0) {
    await clock.sleep(restMs, signal);
  }

  if (!from) {
    pointer.revealAt(roundPoint(destination().point));
  } else {
    await tween(clock, travelMs, easePointerAim, signal, (eased) => {
      const { point, element } = destination();
      pointer.dispatch(
        Math.round(from.x + (point.x - from.x) * eased),
        Math.round(from.y + (point.y - from.y) * eased),
        element,
      );
    });
  }

  if (press) {
    // Rest on the control, then click it: press, hold, release. Only the
    // recorded button state changes — no pointerdown/click reaches the
    // page, so the action itself stays the semantic command it always was.
    await clock.sleep(POINTER_SETTLE_MS, signal);
    const { point, element } = destination();
    const { x, y } = roundPoint(point);
    pointer.dispatch(x, y, element, 1);
    await clock.sleep(POINTER_PRESS_MS, signal);
    pointer.dispatch(x, y, element, 0);
  }

  return { target: describeStudioTarget(target), travelMs, pressed: press };
}
