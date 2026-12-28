import type { MouseCursorPosition } from "../../core/src/cursor";
import type { CursorViewportPosition } from "../../core/src/utils/cursorCoordinates";

// A shorter tree may need extra scrolling during replay. Keep that local to
// the viewer. Writing it back to the workspace would pause the lesson.
const pointerScrolls = new WeakMap<HTMLElement, number>();

export function consumeSidebarPointerScroll(container: HTMLElement, scrollTop: number) {
  const expected = pointerScrolls.get(container);
  pointerScrolls.delete(container);
  return expected === scrollTop;
}

export function fitSidebarPointer(
  point: CursorViewportPosition | null,
  cursor: MouseCursorPosition,
): CursorViewportPosition | null {
  if (!point) return null;
  const tween = cursor.tween;
  const id = tween ? (tween.progress >= 1 ? tween.to : tween.from).target?.id : cursor.target?.id;
  const legacy = id === "file-sidebar";
  const row = /^(?:label:)?(?:file|folder):/.test(id ?? "");
  if (!legacy && !row && !id?.startsWith("file-sidebar-")) return point;
  // Let the arrow travel freely between the tree and the rest of the app.
  if (tween && tween.progress > 0 && tween.progress < 1 && id !== tween.to.target?.id) {
    return point;
  }
  const container = document.querySelector<HTMLElement>("[data-sidebar-scroll-top]");
  // Narrow viewports start with the tree collapsed. Don't place a click
  // on the editor in its place or override the viewer's sidebar preference.
  if (!container || container.closest("[inert]")) return null;
  if (!legacy && !row) return point;
  const { top, bottom, height } = container.getBoundingClientRect();
  if (!height) return null;
  if (legacy && point.y < top) return point; // Fixed header.

  // Old samples refer to the whole sidebar. A file or label target already
  // resolves against its row at the viewer's actual scroll position.
  const before = container.scrollTop;
  let y = legacy ? point.y + Number(container.dataset.sidebarScrollTop) - before : point.y;
  if (y < top || y >= bottom) {
    const margin = Math.min(height / 4, 24);
    container.scrollTop = before + y - (y < top ? top + margin : bottom - margin);
    const after = container.scrollTop;
    if (after !== before) pointerScrolls.set(container, after);
    y -= after - before;
  }
  return { x: point.x, y: Math.max(top, Math.min(y, bottom - 1)) };
}
