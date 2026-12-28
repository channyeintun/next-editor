// Virtual scrollers can move content under a stationary pointer without
// emitting a native scroll event. Notify the recording actor the same way.
export const CURSOR_LAYOUT_CHANGE = "next-editor:cursor-layout-change";

export function notifyCursorLayoutChange(surface: Element) {
  surface.dispatchEvent(new Event(CURSOR_LAYOUT_CHANGE, { bubbles: true }));
}
