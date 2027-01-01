import type { CursorCellPosition } from "./cursorCellAnchors";
import type { CursorReading, CursorTargetRect, MouseCursorPosition } from "../cursor";

export type TeachingPoint =
  | NonNullable<MouseCursorPosition["pointing"]>
  | { area?: CursorTargetRect; reading?: CursorReading };

export function withTeachingPoint(
  position: MouseCursorPosition,
  point?: TeachingPoint,
): MouseCursorPosition {
  if (!point) return position;
  if (typeof point === "string") return { ...position, pointing: point };
  return {
    ...position,
    pointing: "rest",
    ...(position.target
      ? {
          target: {
            ...position.target,
            ...(point.area ? { focusArea: point.area } : {}),
            ...(point.reading ? { reading: point.reading } : {}),
          },
        }
      : {}),
  };
}

/** Keep the pointer just outside the subject. Skip malformed regions from
 * imported recordings rather than drawing them over unrelated controls. */
export function resolveTeachingArea(surface: CursorTargetRect, area: CursorTargetRect) {
  const { left, top, width, height } = area;
  if (
    !(
      surface.width > 0 &&
      surface.height > 0 &&
      left >= 0 &&
      top >= 0 &&
      width > 0 &&
      height > 0 &&
      left + width <= 1.000001 &&
      top + height <= 1.000001
    )
  )
    return null;
  const w = width * surface.width;
  const h = height * surface.height;
  return {
    x: surface.left + left * surface.width + w / 2,
    y: surface.top + top * surface.height + h,
    emphasis: { left: -w / 2, top: -h, width: w, height: h },
  };
}

/** The advancing edge is also the pointer tip. Reading leaves a temporary
 * wash on just the part reached so far, even on a seek or after a resize. */
export function followReading(
  point: CursorCellPosition | null,
  reading?: CursorReading,
): CursorCellPosition | null {
  if (!reading || !point) return point;
  const box = point.emphasis;
  const { progress } = reading;
  if (
    !box ||
    !Number.isFinite(progress) ||
    progress < 0 ||
    progress > 1 ||
    !(box.width > 0 && box.height > 0)
  )
    return null;
  const width = box.width * progress;
  return {
    x: point.x + box.left + width,
    y: point.y + box.top + box.height,
    emphasis: { left: -width, top: -box.height, width, height: box.height },
  };
}

// Only intentional demonstrations get a cue. Native hovers, a slow drag or a
// hand pausing over a control convey no such instruction. Keep the annotation
// on the exact event so a later click can never inherit a pointing mode.
const points = new WeakMap<Event, TeachingPoint>();

export function markTeachingPoint(event: PointerEvent, phase: TeachingPoint): void {
  points.set(event, phase);
}

export function teachingPointOf(event: Event): TeachingPoint | undefined {
  return points.get(event);
}

// A person can deliberately point across the lesson surface. Keep the
// recorder bar and other open editors out of that gesture. Preview frames
// are tested at their host element, as in the recorder's cell hit testing.
const surfaces = new WeakMap<Document, Element>();

export function startTeachingPointer(surface: Element) {
  const owner = surface.ownerDocument;
  surfaces.set(owner, surface);
  return () => {
    if (surfaces.get(owner) === surface) surfaces.delete(owner);
  };
}

export function freehandPoint(
  target: EventTarget | null,
  buttons: number,
): TeachingPoint | undefined {
  if (buttons || !(target instanceof Node) || !target.ownerDocument) return;
  if (surfaces.get(target.ownerDocument)?.contains(target)) return "ring";
}
