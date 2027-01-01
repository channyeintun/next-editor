import { PDF_SHEET_TARGET } from "../../core/src/pdf";
import { assertPdfRegionVisible, PDF_PAINT_TIMEOUT_MS } from "./pdf";
import { findCursorReplayRoot, findReplayTargetById } from "../../core/src/utils/cursorCoordinates";
import { resolveTeachingArea } from "../../core/src/utils/teachingPointer";
import { StudioActionError, waitUntil } from "../async";
import { focusArea } from "../focusArea";
import type { StudioDriver, StudioDriverDeps } from "./index";
import { areaAim, pointAndRest, type StudioPointer } from "./pointer";

/** One registered element in the app, never an arbitrary selector or a
 * screen coordinate. The recorder controls live outside the lesson. */
export function surfaceCommands(
  { clock, signal }: Pick<StudioDriverDeps, "clock" | "signal">,
  pointer: StudioPointer,
): Pick<StudioDriver, "pointSurface"> {
  return {
    async pointSurface({ target, reading, durationMs }) {
      const { id, region } = target;
      const area = region ? focusArea(region) : { left: 0, top: 0, width: 1, height: 1 };
      const lookup = () => {
        const element = findReplayTargetById(id, document);
        const root = findCursorReplayRoot(document);
        const lesson = root?.querySelector('[data-cursor-replay-target="editor-surface"]') ?? root;
        if (!element || !lesson?.contains(element)) return null;
        // Opening a page can resize the dialog after the first canvas
        // swap. Wait for that paint before anchoring a phrase to the sheet.
        if (id === PDF_SHEET_TARGET && !element.hasAttribute("data-pdf-sheet")) return null;
        const point = resolveTeachingArea(element.getBoundingClientRect(), area);
        return point ? element : null;
      };
      await waitUntil(() => !!lookup(), {
        timeoutMs: id === PDF_SHEET_TARGET ? PDF_PAINT_TIMEOUT_MS : 500,
        signal,
        description: `visible lesson surface "${id}"`,
      });
      const surface = lookup();
      if (!surface) throw new StudioActionError(`Missing lesson surface "${id}"`);
      const lead = areaAim(surface, area, `Lesson surface "${id}"`);
      const aim = () => {
        if (id === PDF_SHEET_TARGET && region) {
          const clip = surface.closest("[data-pdf-viewport]")?.getBoundingClientRect();
          if (!clip || !surface.querySelector("canvas"))
            throw new StudioActionError("Wait for the PDF page to paint before reading it.");
          assertPdfRegionVisible(surface.getBoundingClientRect(), clip, region, "This phrase");
        }
        return lead();
      };
      const { travelMs } = await pointAndRest(pointer, {
        reading,
        aim,
        surface,
        durationMs,
        signal,
        clock,
        area,
        exact: true,
      });
      return { surface: id, travelMs };
    },
  };
}
