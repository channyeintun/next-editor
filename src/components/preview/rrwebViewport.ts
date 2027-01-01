import { IncrementalSource, type eventWithTime, type viewportResizeDimension } from "@rrweb/types";
import { RRWEB_EVENT_TYPE } from "../../core/src/preview";
import {
  CURSOR_REPLAY_SCALE_ATTRIBUTE,
  CURSOR_REPLAY_TARGET_ATTRIBUTE,
} from "../../core/src/utils/cursorCoordinates";
import { notifyCursorLayoutChange } from "../../core/src/utils/cursorLayout";

export const PREVIEW_FRAME_TARGET = "preview-frame";

// Keep the page's layout viewport in recorded CSS pixels. If the iframe fills
// the viewer's panel directly, its media queries, fixed offsets and scroll
// limits change even though the replay cursor is scaling the original points.
// The transformed frame itself is the cursor target, excluding any letterbox.
export function createRrwebViewport(root: HTMLElement) {
  let frame: HTMLIFrameElement;
  let panel: viewportResizeDimension;
  let viewport: viewportResizeDimension | undefined;

  const fit = () => {
    const scale = viewport
      ? Math.min(panel.width / viewport.width, panel.height / viewport.height)
      : 1;
    frame.style.transform = `translate(-50%, -50%) scale(${scale})`;
    notifyCursorLayoutChange(frame);
  };

  const setViewport = (size?: viewportResizeDimension) => {
    viewport =
      size &&
      Number.isFinite(size.width) &&
      size.width > 0 &&
      Number.isFinite(size.height) &&
      size.height > 0
        ? size
        : undefined;
    frame.style.width = viewport ? `${viewport.width}px` : "100%";
    frame.style.height = viewport ? `${viewport.height}px` : "100%";
    fit();
  };

  return {
    // rrweb also writes the first Meta dimensions to the width/height
    // attributes on a timer, even after a seek. Follow the cast events
    // instead so that late seed cannot undo a later recorded resize.
    plugin: {
      handler(event: eventWithTime) {
        if (event.type === RRWEB_EVENT_TYPE.Meta) {
          setViewport(event.data);
        } else if (
          event.type === RRWEB_EVENT_TYPE.IncrementalSnapshot &&
          event.data.source === IncrementalSource.ViewportResize
        ) {
          setViewport(event.data);
        }
      },
    },
    mount(iframe: HTMLIFrameElement, events: readonly eventWithTime[]) {
      frame = iframe;
      frame.setAttribute(CURSOR_REPLAY_TARGET_ATTRIBUTE, PREVIEW_FRAME_TARGET);
      frame.setAttribute(CURSOR_REPLAY_SCALE_ATTRIBUTE, "content");
      frame.style.position = "absolute";
      frame.style.left = "50%";
      frame.style.top = "50%";
      panel = { width: root.clientWidth, height: root.clientHeight };
      // Offset zero is painted by rrweb without casting the seed's events.
      setViewport(events.find((event) => event.type === RRWEB_EVENT_TYPE.Meta)?.data);
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(([entry]) => {
        panel = entry.contentRect;
        fit();
      });
      observer.observe(root);
      return () => observer.disconnect();
    },
  };
}
