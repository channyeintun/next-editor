import type { EventObject, NonReducibleUnknown } from "xstate";
import type { MouseCursorPosition } from "../cursor";
import {
  createCursorPositionFromClientPoint,
  findCursorReplayRoot,
} from "../utils/cursorCoordinates";
import { freehandPoint, teachingPointOf, withTeachingPoint } from "../utils/teachingPointer";
import { CURSOR_LAYOUT_CHANGE } from "../utils/cursorLayout";
import {
  isRecordedCursorVisibilityDetail,
  RECORDED_CURSOR_VISIBILITY_EVENT,
} from "../utils/recordedCursorVisibility";
import { fromTypedCallback } from "./fromTypedCallback";
import { startIframeCursorTracking } from "./iframeCursorTracking";
import type { CaptureFrameEvent } from "./types";

// ============================================================================
// Mouse Tracking Actor
//
// A long-lived xstate callback actor that watches pointer movement across the
// host document and every preview iframe, normalizes each point to the
// recording root's coordinate space, and relays it to its parent via `sendBack`.
// The preview iframes are tracked by `startIframeCursorTracking`
// (iframeCursorTracking.ts), which reports their points in page coordinates.
// Every host listener is added with an AbortSignal, so the returned cleanup
// removes them all by aborting, after disposing of the iframe tracking.
// ============================================================================

export type MouseTrackingEmit = CaptureFrameEvent & {
  isMouseMovement: true;
  mousePosition: MouseCursorPosition;
};

/**
 * True only when the pointer actually left the page.
 *
 * `mouseleave` does not bubble, but a *capture*-phase listener on `document`
 * still sees every descendant's leave — so crossing out of any hovered element
 * (a toolbar button, a file row, a Monaco view-line being re-rendered) used to
 * record a `{0, 0, hidden}` cursor sample. Those bypass the movement throttle
 * (visibility changed), force an extra frame each, and break interpolation in
 * `getCursorPositionAtTime`, which refuses to tween across a visibility flip.
 * Worst case the pointer is stationary when the node under it is removed, so no
 * `pointermove` corrects it and the replayed cursor stays hidden for the rest of
 * that stretch. Leaving the viewport for real does target the root element,
 * whose hit area covers the viewport, so only it marks a page leave. The body
 * gets a mouseleave too while the pointer is still on screen: when it moves
 * below a short body, or when the node under it is removed.
 * Only the host page uses it. Preview iframes have no mouseleave listener (see
 * `attachToDocument` in iframeCursorTracking.ts).
 */
function isPageBoundaryLeave(event: Event, doc: Document): boolean {
  return event.target === doc.documentElement;
}

function getPointerFlags(event: MouseEvent): number {
  return Number.isFinite(event.buttons) ? event.buttons : 0;
}

function getPointerAngle(event: MouseEvent): number | undefined {
  const pointerEvent = event as Partial<PointerEvent>;
  if (typeof pointerEvent.tiltX !== "number" || typeof pointerEvent.tiltY !== "number") {
    return undefined;
  }

  return Math.atan2(pointerEvent.tiltY, pointerEvent.tiltX);
}

function getPointerPressure(event: MouseEvent): number | undefined {
  const pressure = (event as Partial<PointerEvent>).pressure;
  return typeof pressure === "number" ? pressure : undefined;
}

// Nothing is sent to it: leaving `recording` stops it, which runs the cleanup. `never`
// would say so more precisely but does not satisfy xstate's actor-logic constraint.
type MouseTrackingEvent = EventObject;

export const mouseTrackingActor = fromTypedCallback<
  MouseTrackingEvent,
  NonReducibleUnknown,
  MouseTrackingEmit
>(({ sendBack }) => {
  let forceRecordedCursorHidden = false;
  const supportsPointerEvents = typeof window !== "undefined" && "PointerEvent" in window;
  // Move, down and up. A browser without pointer events sends the mouse events.
  const pointerEventTypes = supportsPointerEvents
    ? (["pointermove", "pointerdown", "pointerup"] as const)
    : (["mousemove", "mousedown", "mouseup"] as const);
  // Aborting it removes the host document and window listeners.
  const lifetime = new AbortController();

  const reportMousePosition = (mousePosition: MouseCursorPosition) => {
    sendBack({
      type: "CAPTURE_FRAME",
      isMouseMovement: true,
      mousePosition,
    });
  };

  // Each handler looks the root up once and passes it on as `rootElement`.
  // Without it createCursorPositionFromClientPoint finds the root again by
  // itself, and this runs on every pointer event, ahead of the machine's frame
  // throttle.
  const getRootElement = (): Element | null => findCursorReplayRoot(document);

  type Point = Pick<MouseEvent, "clientX" | "clientY"> &
    Pick<MouseCursorPosition, "flags" | "angle" | "pressure">;
  let parked: Point | null = null;
  let layoutFrame = 0;

  // Re-hit-test a resting pointer after virtual lines or sidebar rows scroll
  // under it. Otherwise replay would carry the pointer away with the old text.
  // Wait for the new lines to render and discard the work if the hand moved.
  const refreshParkedPoint = () => {
    if (!parked || layoutFrame || typeof document.elementFromPoint !== "function") return;
    const point = parked;
    layoutFrame = requestAnimationFrame(() => {
      layoutFrame = 0;
      if (parked !== point) return;
      const hit = document.elementFromPoint(point.clientX, point.clientY);
      const rootElement = getRootElement();
      if (!hit || !rootElement?.contains(hit)) return;
      reportMousePosition(
        createCursorPositionFromClientPoint({
          ...point,
          visible: true,
          eventTarget: hit,
          rootElement,
        }),
      );
    });
  };

  const handlePointerEvent = (e: MouseEvent) => {
    parked = null;
    const rootElement = getRootElement();
    if (rootElement && e.target instanceof Node && !rootElement.contains(e.target)) {
      return;
    }

    const point = {
      clientX: e.clientX,
      clientY: e.clientY,
      flags: getPointerFlags(e),
      angle: getPointerAngle(e),
      pressure: getPointerPressure(e),
    };
    // A teaching point belongs to the word or object it names. Keep its
    // content anchor if a layout change puts something else under the pixel.
    const pointing =
      teachingPointOf(e) ??
      (e.type === pointerEventTypes[0] ? freehandPoint(e.target, point.flags) : undefined);
    if (!pointing && !forceRecordedCursorHidden && e.target !== rootElement) parked = point;
    const position = createCursorPositionFromClientPoint({
      ...point,
      visible: !forceRecordedCursorHidden,
      eventTarget: e.target,
      rootElement,
    });
    reportMousePosition(withTeachingPoint(position, pointing));
  };

  const handleMouseLeave = (event: Event) => {
    if (!isPageBoundaryLeave(event, document)) return;
    parked = null;
    reportMousePosition({ x: 0, y: 0, visible: false });
  };

  const handleRecordedCursorVisibility = (event: Event) => {
    if (!(event instanceof CustomEvent) || !isRecordedCursorVisibilityDetail(event.detail)) {
      return;
    }

    forceRecordedCursorHidden = !event.detail.visible;
    parked = event.detail.visible ? { clientX: event.detail.x, clientY: event.detail.y } : null;
    reportMousePosition(
      createCursorPositionFromClientPoint({
        clientX: event.detail.x,
        clientY: event.detail.y,
        visible: event.detail.visible,
        eventTarget:
          typeof document.elementFromPoint === "function"
            ? document.elementFromPoint(event.detail.x, event.detail.y)
            : null,
        rootElement: getRootElement(),
      }),
    );
  };

  // Set the preview iframes up first, then the host listeners.
  const stopIframeTracking = startIframeCursorTracking({
    pointerEventTypes,
    readPointer: (e) => ({
      flags: getPointerFlags(e),
      angle: getPointerAngle(e),
      pressure: getPointerPressure(e),
    }),
    onPoint: ({ iframe, ...point }) => {
      parked = null;
      const position = createCursorPositionFromClientPoint({
        ...point,
        visible: !forceRecordedCursorHidden,
        targetElement: iframe,
        rootElement: getRootElement(),
      });
      const pointing = freehandPoint(iframe, point.flags);
      reportMousePosition(withTeachingPoint(position, pointing));
    },
  });
  for (const type of pointerEventTypes) {
    document.addEventListener(type, handlePointerEvent, {
      capture: true,
      signal: lifetime.signal,
    });
  }
  document.addEventListener("mouseleave", handleMouseLeave, {
    capture: true,
    signal: lifetime.signal,
  });
  for (const type of ["scroll", CURSOR_LAYOUT_CHANGE]) {
    document.addEventListener(type, refreshParkedPoint, { capture: true, signal: lifetime.signal });
  }
  window.addEventListener("resize", refreshParkedPoint, { signal: lifetime.signal });
  window.addEventListener(RECORDED_CURSOR_VISIBILITY_EVENT, handleRecordedCursorVisibility, {
    signal: lifetime.signal,
  });

  return () => {
    if (layoutFrame) cancelAnimationFrame(layoutFrame);
    stopIframeTracking();
    lifetime.abort();
  };
});
