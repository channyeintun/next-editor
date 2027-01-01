import type { monaco } from "../../monaco";
import type {
  CursorCellAnchor,
  CursorTargetSnapshot,
  CursorTweenEndpoint,
  MouseCursorPosition,
} from "../../core/src/cursor";
import { isLearnerCaretHeld } from "../../core/src/machine/playbackCaret";

type Editor = monaco.editor.IStandaloneCodeEditor;
type View = monaco.editor.IViewState;
export const EDITOR_POINTER_TARGET = "code-editor";

export function validEditorCell(editor: Editor, { line, offset, dx, dy }: CursorCellAnchor) {
  const model = editor.getModel();
  return (
    !!model &&
    Number.isInteger(line) &&
    line >= 1 &&
    line <= model.getLineCount() &&
    Number.isInteger(offset) &&
    offset >= 1 &&
    offset <= model.getLineMaxColumn(line) &&
    Number.isFinite(dx) &&
    dy >= 0 &&
    dy < 1 &&
    Number.isFinite(dy)
  );
}

// Monaco restores the recorded first visible position, even on a screen with
// fewer rows. Recover its scroll offset in this editor's grid for old samples
// that only have pixels, so any extra scrolling here also moves the pointer.
function recordedScroll(editor: Editor, view: View) {
  const first = view.firstPosition;
  const top =
    Number.isInteger(first?.lineNumber) &&
    Number.isInteger(first?.column) &&
    Number.isFinite(view.firstPositionDeltaTop)
      ? editor.getTopForPosition(first.lineNumber, first.column) - view.firstPositionDeltaTop
      : (view.scrollTopWithoutViewZones ?? view.scrollTop);
  return {
    top: typeof top === "number" && Number.isFinite(top) ? top : editor.getScrollTop(),
    left: Number.isFinite(view.scrollLeft) ? view.scrollLeft : editor.getScrollLeft(),
  };
}

// Scroll only when clipped, leaving some room for the rest of a drag.
function pan(point: number, start: number, end: number) {
  if (point >= start && point < end) return 0;
  const inset = (end - start) / 4;
  return Math.round(point - (point < start ? start + inset : end - inset));
}

function reveal(
  editor: Editor,
  target: CursorTargetSnapshot,
  recorded: ReturnType<typeof recordedScroll>,
) {
  const { cell } = target;
  const { width, height, contentLeft, verticalScrollbarWidth } = editor.getLayoutInfo();
  if (cell && !validEditorCell(editor, cell)) return;

  const top = editor.getScrollTop();
  const y = cell
    ? editor.getTopForPosition(cell.line, cell.offset) +
      cell.dy * editor.getLineHeightForPosition({ lineNumber: cell.line, column: cell.offset })
    : recorded.top + target.y;
  const dy = pan(y - top, 0, height);
  if (dy) editor.setScrollTop(top + dy);

  // A line has a reliable horizontal measurement only once it is in view.
  const left = editor.getScrollLeft();
  const x = cell
    ? editor.getScrolledVisiblePosition({ lineNumber: cell.line, column: cell.offset })?.left
    : target.x + recorded.left - left;
  if (x === undefined || (!cell && target.x < contentLeft)) return;
  const dx = pan(x, contentLeft, width - verticalScrollbarWidth);
  if (dx) editor.setScrollLeft(left + dx);
}

/**
 * The recorded viewport can be larger than the viewer's. Follow only the
 * current sample or the explicit destination of a teaching stroke.
 * Never scroll for a passing hover or over a learner's own caret.
 * A parked pointer doesn't keep pulling the view back on manual scroll.
 */
export function createEditorPointerViewport(samples: readonly MouseCursorPosition[] = []) {
  // When a take has text anchors, a sample over the editor without one is
  // blank space. Crossing it en route to a control must not scroll the
  // lesson away. Only old offset-only takes need the pixel fallback.
  const offsetOnly = !samples.some(
    (sample) => sample.target?.id === EDITOR_POINTER_TARGET && sample.target.cell,
  );
  let lastTarget: CursorTargetSnapshot | undefined;
  let lastLayout: monaco.editor.EditorLayoutInfo | undefined;
  let lastModel: monaco.editor.ITextModel | undefined;

  return (
    cursor: MouseCursorPosition,
    current: CursorTargetSnapshot | undefined,
    editor: Editor | null,
    view: View | undefined,
    destination?: CursorTargetSnapshot,
  ): MouseCursorPosition => {
    // An approaching subject may be just off the edge in a narrow editor.
    // Reveal that one cell at the start of the trip, never the cells crossed.
    if (destination) current = destination;
    if (
      !cursor.visible ||
      !editor ||
      (current?.id !== EDITOR_POINTER_TARGET &&
        cursor.tween?.to.target?.id !== EDITOR_POINTER_TARGET)
    ) {
      lastTarget = undefined;
      return cursor;
    }
    const model = editor.getModel();
    if (!model) {
      lastModel = undefined;
      return cursor;
    }
    const layout = editor.getLayoutInfo();
    const { width, height, contentLeft } = layout;
    if (width <= contentLeft || !height) return cursor;
    const recorded = view
      ? recordedScroll(editor, view)
      : {
          top: editor.getScrollTop(),
          left: editor.getScrollLeft(),
        };

    if (
      current?.id === EDITOR_POINTER_TARGET &&
      (current !== lastTarget || layout !== lastLayout || model !== lastModel) &&
      (cursor.pointing !== "moving" || !!destination) &&
      (current.cell ||
        (offsetOnly && view && (width < current.rect.width || height < current.rect.height))) &&
      !isLearnerCaretHeld(editor)
    ) {
      reveal(editor, current, recorded);
    }
    lastTarget = current;
    lastLayout = layout;
    lastModel = model;

    // Anchored samples already use the live scroll. Offset-only samples
    // need the difference, also on approaches into and out of the editor.
    const shiftX = recorded.left - editor.getScrollLeft();
    const shiftY = recorded.top - editor.getScrollTop();
    const adjust = <T extends CursorTweenEndpoint>(point: T): T => {
      const target = point.target;
      if (target?.id !== EDITOR_POINTER_TARGET || target.cell) return point;
      const x =
        target.x < contentLeft
          ? target.x
          : Math.max(contentLeft, Math.min(width - 1, target.x + shiftX));
      const y = Math.max(0, Math.min(height - 1, target.y + shiftY));
      if (x === target.x && y === target.y) return point;
      return { ...point, target: { ...target, x, y } };
    };
    const tween = cursor.tween;
    if (!tween) return adjust(cursor);
    const from = adjust(tween.from);
    const to = adjust(tween.to);
    return from === tween.from && to === tween.to
      ? cursor
      : { ...cursor, tween: { ...tween, from, to } };
  };
}
