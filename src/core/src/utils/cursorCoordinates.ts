import { followReading, resolveTeachingArea } from "./teachingPointer";
import type {
  CursorCellAnchor,
  CursorTargetRect,
  CursorTargetSnapshot,
  CursorTweenEndpoint,
  MouseCursorPosition,
} from "../cursor";
import { getCursorCellAnchor, type CursorCellPosition } from "./cursorCellAnchors";

export const CURSOR_REPLAY_TARGET_ATTRIBUTE = "data-cursor-replay-target";
const CURSOR_REPLAY_VIEWPORT_TARGET_ID = "viewport";
export const CURSOR_REPLAY_ROOT_TARGET_ID = "app";

// Set to "content" on a target whose *content* is scaled to fit its box (the
// preview iframe is scaled-to-fit, and the slide preview scales its content).
// For these, and for the raw viewport fallback, a recorded point must be
// re-scaled by the box's current size on replay. Replay reads the attribute
// from the live element, so the component that owns a scaled surface declares
// it next to its target id.
//
// "horizontal-edges" keeps controls at either end of a flexible row in place.
// "edges" also follows the bottom edge of the app for playback controls.
// Other targets render fixed-size, top-left-anchored content, so their
// cursor is anchored to the box's top-left by absolute offset instead — that
// keeps the cursor over the same content when the box is merely resized (e.g.
// the editor widens after the file explorer is hidden) rather than sliding it
// sideways in proportion to the new width.
export const CURSOR_REPLAY_SCALE_ATTRIBUTE = "data-cursor-replay-scale";

// Old takes have the entire workspace/dock as the target of their toolbar
// clicks. Preserve the distance to each edge across the outside thirds of
// the smaller box, stretching the middle continuously between them.
function mapEdgeOffset(x: number, before: number, after: number): number {
  const edge = Math.min(before, after) / 3;
  const progress = Math.max(0, Math.min(1, (x - edge) / (before - 2 * edge)));
  return x + (after - before) * progress;
}

interface CreateCursorPositionOptions {
  clientX: number;
  clientY: number;
  visible: boolean;
  flags?: number;
  angle?: number;
  pressure?: number;
  eventTarget?: EventTarget | null;
  rootElement?: Element | null;
  targetElement?: Element | null;
}

export type CursorViewportPosition = CursorCellPosition;

function toFiniteNumber(value: number, fallback = 0): number {
  return Number.isFinite(value) ? value : fallback;
}

function isElementLike(value: unknown): value is Element {
  return (
    !!value &&
    typeof value === "object" &&
    (value as { nodeType?: number }).nodeType === 1 &&
    typeof (value as Element).getBoundingClientRect === "function"
  );
}

function getElementFromTarget(target: EventTarget | null | undefined): Element | null {
  if (isElementLike(target)) {
    return target;
  }

  const parentElement = (target as { parentElement?: unknown } | null | undefined)?.parentElement;
  return isElementLike(parentElement) ? parentElement : null;
}

function getOwnerDocument(element: Element | null): Document | null {
  if (element?.ownerDocument) {
    return element.ownerDocument;
  }

  return typeof document === "undefined" ? null : document;
}

function getViewportRect(ownerDocument: Document | null): CursorTargetRect {
  const documentElement = ownerDocument?.documentElement;
  const ownerWindow =
    ownerDocument?.defaultView ?? (typeof window === "undefined" ? undefined : window);

  return {
    left: 0,
    top: 0,
    width: toFiniteNumber(ownerWindow?.innerWidth ?? documentElement?.clientWidth ?? 0),
    height: toFiniteNumber(ownerWindow?.innerHeight ?? documentElement?.clientHeight ?? 0),
  };
}

function getRectSnapshot(element: Element): CursorTargetRect {
  const rect = element.getBoundingClientRect();

  return {
    left: toFiniteNumber(rect.left),
    top: toFiniteNumber(rect.top),
    width: toFiniteNumber(rect.width),
    height: toFiniteNumber(rect.height),
  };
}

function getRectRelativeToRoot(element: Element, rootRect: CursorTargetRect): CursorTargetRect {
  const rect = getRectSnapshot(element);

  return {
    left: rect.left - rootRect.left,
    top: rect.top - rootRect.top,
    width: rect.width,
    height: rect.height,
  };
}

function getTargetId(element: Element | null): string | null {
  const id = element?.getAttribute(CURSOR_REPLAY_TARGET_ATTRIBUTE)?.trim();
  return id || null;
}

/** An element that carries a replay target id, and that id (trimmed, never empty). */
interface ReplayTargetMatch {
  element: Element;
  id: string;
}

function findClosestReplayTarget(element: Element | null): ReplayTargetMatch | null {
  let current: Element | null = element;

  while (current) {
    const id = getTargetId(current);
    if (id) {
      return { element: current, id };
    }

    current = current.parentElement;
  }

  return null;
}

/**
 * The replay cursor resolves both tween endpoints on every animation frame,
 * so this is a single exact-match lookup rather than a scan of every target.
 * Every id in the DOM is an unpadded literal and recorded ids are trimmed at
 * capture. Recorded ids come from loaded files, so a malformed one resolves to
 * no target instead of throwing inside that frame.
 */
export function findReplayTargetById(id: string, ownerDocument: Document): Element | null {
  try {
    return ownerDocument.querySelector(`[${CURSOR_REPLAY_TARGET_ATTRIBUTE}="${CSS.escape(id)}"]`);
  } catch {
    return null;
  }
}

/** The app root, the element root-space cursor samples are measured from. */
export function findCursorReplayRoot(ownerDocument: Document | null): Element | null {
  if (!ownerDocument) {
    return null;
  }

  return findReplayTargetById(CURSOR_REPLAY_ROOT_TARGET_ID, ownerDocument);
}

function createTargetSnapshot(
  id: string,
  rect: CursorTargetRect,
  clientX: number,
  clientY: number,
  cell?: CursorCellAnchor | null,
): CursorTargetSnapshot {
  return {
    id,
    rect,
    x: clientX - rect.left,
    y: clientY - rect.top,
    ...(cell ? { cell } : {}),
  };
}

// Where in the target's content a client point falls.
function cellAt(target: Element | null, clientX: number, clientY: number): CursorCellAnchor | null {
  if (!target) return null;
  return getCursorCellAnchor(target)?.toCell(clientX, clientY) ?? null;
}

function areCellsEqual(
  previous: CursorCellAnchor | undefined,
  next: CursorCellAnchor | undefined,
): boolean {
  if (!previous && !next) return true;
  if (!previous || !next) return false;
  return (
    previous.line === next.line &&
    previous.offset === next.offset &&
    previous.dx === next.dx &&
    previous.dy === next.dy
  );
}

function createCursorMetadata({
  coordinateSpace,
  flags,
  hover,
  angle,
  pressure,
}: Pick<
  MouseCursorPosition,
  "coordinateSpace" | "flags" | "hover" | "angle" | "pressure"
>): Partial<MouseCursorPosition> {
  return {
    ...(coordinateSpace ? { coordinateSpace } : {}),
    ...(typeof flags === "number" ? { flags } : {}),
    ...(hover !== undefined ? { hover } : {}),
    ...(typeof angle === "number" ? { angle } : {}),
    ...(typeof pressure === "number" ? { pressure } : {}),
  };
}

function areTargetRectsEqual(
  previous: CursorTargetRect | undefined,
  next: CursorTargetRect | undefined,
): boolean {
  if (!previous && !next) return true;
  if (!previous || !next) return false;

  return (
    previous.left === next.left &&
    previous.top === next.top &&
    previous.width === next.width &&
    previous.height === next.height
  );
}

function areCursorTargetsEqual(
  previous: CursorTargetSnapshot | undefined,
  next: CursorTargetSnapshot | undefined,
): boolean {
  if (!previous && !next) return true;
  if (!previous || !next) return false;

  return (
    previous.id === next.id &&
    previous.x === next.x &&
    previous.y === next.y &&
    areTargetRectsEqual(previous.rect, next.rect) &&
    areTargetRectsEqual(previous.focusArea, next.focusArea) &&
    previous.reading?.progress === next.reading?.progress &&
    previous.reading?.characters === next.reading?.characters &&
    previous.reading?.width === next.reading?.width &&
    previous.reading?.height === next.reading?.height &&
    areCellsEqual(previous.cell, next.cell)
  );
}

export function areMouseCursorPositionsEqual(
  previous: MouseCursorPosition | undefined,
  next: MouseCursorPosition | undefined,
): boolean {
  if (!previous && !next) return true;
  if (!previous || !next) return false;

  return (
    previous.x === next.x &&
    previous.y === next.y &&
    previous.visible === next.visible &&
    previous.coordinateSpace === next.coordinateSpace &&
    previous.pointing === next.pointing &&
    previous.flags === next.flags &&
    previous.hover === next.hover &&
    previous.angle === next.angle &&
    previous.pressure === next.pressure &&
    areCursorTargetsEqual(previous.target, next.target)
  );
}

export function createCursorPositionFromClientPoint({
  clientX,
  clientY,
  visible,
  flags,
  angle,
  pressure,
  eventTarget,
  rootElement,
  targetElement,
}: CreateCursorPositionOptions): MouseCursorPosition {
  const preferredTarget = findClosestReplayTarget(targetElement ?? null);
  const eventElement = getElementFromTarget(eventTarget);
  const replayTarget = preferredTarget ?? findClosestReplayTarget(eventElement);
  const ownerDocument = getOwnerDocument(
    rootElement ?? replayTarget?.element ?? eventElement ?? targetElement ?? null,
  );
  const rootTarget = rootElement ?? findCursorReplayRoot(ownerDocument);

  if (rootTarget) {
    const rootRect = getRectSnapshot(rootTarget);
    const x = Math.floor(toFiniteNumber(clientX) - rootRect.left);
    const y = Math.floor(toFiniteNumber(clientY) - rootRect.top);
    const snapshotElement = replayTarget?.element ?? rootTarget;
    const targetId = replayTarget?.id ?? getTargetId(rootTarget) ?? CURSOR_REPLAY_ROOT_TARGET_ID;

    return {
      x,
      y,
      visible,
      ...createCursorMetadata({
        coordinateSpace: "root",
        flags,
        hover: targetId,
        angle,
        pressure,
      }),
      target: createTargetSnapshot(
        targetId,
        getRectRelativeToRoot(snapshotElement, rootRect),
        x,
        y,
        cellAt(snapshotElement, toFiniteNumber(clientX), toFiniteNumber(clientY)),
      ),
    };
  }

  const x = Math.floor(toFiniteNumber(clientX));
  const y = Math.floor(toFiniteNumber(clientY));

  if (!replayTarget) {
    const rect = getViewportRect(ownerDocument);

    return {
      x,
      y,
      visible,
      ...createCursorMetadata({
        coordinateSpace: "viewport",
        flags,
        hover: CURSOR_REPLAY_VIEWPORT_TARGET_ID,
        angle,
        pressure,
      }),
      target: createTargetSnapshot(CURSOR_REPLAY_VIEWPORT_TARGET_ID, rect, x, y),
    };
  }

  return {
    x,
    y,
    visible,
    ...createCursorMetadata({
      coordinateSpace: "viewport",
      flags,
      hover: replayTarget.id,
      angle,
      pressure,
    }),
    target: createTargetSnapshot(
      replayTarget.id,
      getRectSnapshot(replayTarget.element),
      x,
      y,
      cellAt(replayTarget.element, toFiniteNumber(clientX), toFiniteNumber(clientY)),
    ),
  };
}

// A sample with no usable target: offset from the app root when it was recorded
// in root space and the root is on the page, else the raw point.
function resolveUntargetedPoint(
  cursor: CursorTweenEndpoint | MouseCursorPosition,
  ownerDocument: Document | null,
): CursorViewportPosition {
  if (cursor.coordinateSpace === "root") {
    const root = findCursorReplayRoot(ownerDocument);
    if (root) {
      const rootRect = getRectSnapshot(root);
      return { x: rootRect.left + cursor.x, y: rootRect.top + cursor.y };
    }
  }

  return { x: cursor.x, y: cursor.y };
}

function resolveEndpointToViewport(
  cursor: CursorTweenEndpoint | MouseCursorPosition,
  ownerDocument: Document | null,
): CursorViewportPosition | null {
  if (!cursor.visible) return null;

  const target = cursor.target;
  if (!target) return resolveUntargetedPoint(cursor, ownerDocument);

  const targetElement =
    target.id === CURSOR_REPLAY_VIEWPORT_TARGET_ID || !ownerDocument
      ? null
      : findReplayTargetById(target.id, ownerDocument);

  // A named surface may be hidden in the viewer's layout. Never paint
  // the same rectangle over whatever has taken its place.
  if (target.focusArea) {
    return targetElement
      ? followReading(
          resolveTeachingArea(getRectSnapshot(targetElement), target.focusArea),
          target.reading,
        )
      : null;
  }

  // Where the content has moved, the anchor wins over the pixel offset.
  if (target.cell && targetElement) {
    const provider = getCursorCellAnchor(targetElement);
    if (provider) {
      if (target.reading) {
        return followReading(provider.toClient(target.cell, true, target.reading), target.reading);
      }
      const point =
        "pointing" in cursor && cursor.pointing === "rest"
          ? provider.toClient(target.cell, true)
          : provider.toClient(target.cell);
      if (point || provider.hideWhenUnresolved) return point;
    }
  }

  if (target.reading) return null;
  const currentRect =
    target.id === CURSOR_REPLAY_VIEWPORT_TARGET_ID
      ? getViewportRect(ownerDocument)
      : targetElement
        ? getRectSnapshot(targetElement)
        : null;

  if (!currentRect || target.rect.width <= 0 || target.rect.height <= 0) {
    return resolveUntargetedPoint(cursor, ownerDocument);
  }

  if (currentRect.width <= 0 || currentRect.height <= 0) return null;
  const scaling = targetElement?.getAttribute(CURSOR_REPLAY_SCALE_ATTRIBUTE);
  if (target.id === CURSOR_REPLAY_VIEWPORT_TARGET_ID || scaling === "content") {
    return {
      x: currentRect.left + (target.x / target.rect.width) * currentRect.width,
      y: currentRect.top + (target.y / target.rect.height) * currentRect.height,
    };
  }

  return {
    x:
      currentRect.left +
      (scaling === "horizontal-edges" || scaling === "edges"
        ? mapEdgeOffset(target.x, target.rect.width, currentRect.width)
        : target.x),
    y:
      currentRect.top +
      (scaling === "edges"
        ? mapEdgeOffset(target.y, target.rect.height, currentRect.height)
        : target.y),
  };
}

export function resolveCursorViewportPosition(
  cursor: MouseCursorPosition,
): CursorViewportPosition | null {
  if (!cursor.visible) {
    return null;
  }

  const ownerDocument = typeof document === "undefined" ? null : document;
  const tween = cursor.tween;

  if (tween) {
    if (tween.progress <= 0) return resolveEndpointToViewport(tween.from, ownerDocument);
    if (tween.progress >= 1) return resolveEndpointToViewport(tween.to, ownerDocument);
    const from = resolveEndpointToViewport(tween.from, ownerDocument);
    const to = resolveEndpointToViewport(tween.to, ownerDocument);

    if (!from || !to) {
      return tween.progress < 0.5 ? from : to;
    }

    return {
      x: from.x + (to.x - from.x) * tween.progress,
      y: from.y + (to.y - from.y) * tween.progress,
    };
  }

  return resolveEndpointToViewport(cursor, ownerDocument);
}
