import { monaco } from "../../monaco";
import {
  registerCursorCellAnchor,
  unregisterCursorCellAnchor,
  type CursorCellAnchorProvider,
} from "../../core/src/utils/cursorCellAnchors";
import { CURSOR_REPLAY_TARGET_ATTRIBUTE } from "../../core/src/utils/cursorCoordinates";
import { notifyCursorLayoutChange } from "../../core/src/utils/cursorLayout";
import { validEditorCell } from "./replayPointerViewport";

type Editor = monaco.editor.IStandaloneCodeEditor;

// Monaco hit-tests in client pixels, but returns positions in editor CSS pixels.
// The nearest caret accounts for tabs, wide glyphs, variable-width text and
// wrapping. Keep the signed distance to that caret in units of the text grid.
function editorCells(editor: Editor): CursorCellAnchorProvider {
  const metrics = () => {
    // Switching to a playback model replaces Monaco's inner DOM node.
    const rect = editor.getDomNode()?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return null;
    const { width, height } = editor.getLayoutInfo();
    const advance = editor.getOption(
      monaco.editor.EditorOption.fontInfo,
    ).typicalHalfwidthCharacterWidth;
    if (!width || !height || !advance) return null;
    return { rect, sx: rect.width / width, sy: rect.height / height, advance };
  };

  return {
    hideWhenUnresolved: true,
    toCell(x, y) {
      const hit = editor.getTargetAtClientPoint(x, y);
      const { CONTENT_TEXT, CONTENT_EMPTY } = monaco.editor.MouseTargetType;
      if (!hit || (hit.type !== CONTENT_TEXT && hit.type !== CONTENT_EMPTY)) return null;
      const grid = metrics();
      const caret = editor.getScrolledVisiblePosition(hit.position);
      if (!grid || !caret || !caret.height) return null;
      const dx = ((x - grid.rect.left) / grid.sx - caret.left) / grid.advance;
      const dy = ((y - grid.rect.top) / grid.sy - caret.top) / caret.height;
      // A drag can finish just after the last character. Open space farther
      // away isn't part of that word and shouldn't pull it into view.
      if (dy < 0 || dy >= 1 || (hit.type === CONTENT_EMPTY && Math.abs(dx) > 1)) return null;
      return { line: hit.position.lineNumber, offset: hit.position.column, dx, dy };
    },
    toClient(cell, emphasize, reading) {
      if (!validEditorCell(editor, cell)) return null;
      const { line, offset, dx, dy } = cell;
      const grid = metrics();
      if (!grid) return null;
      const caret = editor.getScrolledVisiblePosition({ lineNumber: line, column: offset });
      if (!caret) return null;
      const { contentLeft, width, height } = editor.getLayoutInfo();
      // Monaco returns -1 for an unrendered column before adding the gutter.
      if (caret.left + editor.getScrollLeft() < contentLeft) return null;
      const left = caret.left + dx * grid.advance;
      const top = caret.top + dy * caret.height;
      if (left < contentLeft - 1 || left >= width || top < 0 || top >= height) return null;
      const point = { x: grid.rect.left + left * grid.sx, y: grid.rect.top + top * grid.sy };
      if (!emphasize) return point;

      // Emphasize the word starting at the tip. Match context after the
      // token disambiguates the target and should never light up a paragraph.
      const model = editor.getModel()!;
      if (offset >= model.getLineMaxColumn(line)) return point;
      const word = model.getWordAtPosition({ lineNumber: line, column: offset });
      if (
        reading &&
        (!Number.isInteger(reading.characters) ||
          !reading.characters ||
          reading.characters < 1 ||
          offset + reading.characters > model.getLineMaxColumn(line))
      )
        return null;
      const end = editor.getScrolledVisiblePosition({
        lineNumber: line,
        column: reading?.characters
          ? offset + reading.characters
          : word?.startColumn === offset
            ? word.endColumn
            : offset + 1,
      });
      // A wrapped or clipped phrase no longer has one honest horizontal
      // extent on this display. Never sweep through the adjacent row.
      if (reading && (!end || end.top !== caret.top || end.left <= caret.left || end.left > width))
        return null;
      const right =
        end && end.top === caret.top && end.left > caret.left
          ? end.left
          : caret.left + grid.advance;
      return {
        ...point,
        emphasis: {
          left: (caret.left - left) * grid.sx,
          top: (caret.top - top) * grid.sy,
          width: (Math.min(width, right) - caret.left) * grid.sx,
          height: caret.height * grid.sy,
        },
      };
    },
  };
}

export function attachEditorPointer(editor: Editor) {
  const surface = editor.getDomNode()?.closest(`[${CURSOR_REPLAY_TARGET_ATTRIBUTE}]`);
  if (!surface) return;
  const provider = editorCells(editor);
  registerCursorCellAnchor(surface, provider);
  // Monaco scrolls virtual lines without necessarily firing a DOM scroll.
  const refresh = () => notifyCursorLayoutChange(surface);
  const scroll = editor.onDidScrollChange(refresh);
  const layout = editor.onDidLayoutChange(refresh);
  const model = editor.onDidChangeModel(refresh);
  const content = editor.onDidChangeModelContent(refresh);
  return () => {
    scroll.dispose();
    layout.dispose();
    model.dispose();
    content.dispose();
    unregisterCursorCellAnchor(surface, provider);
  };
}
