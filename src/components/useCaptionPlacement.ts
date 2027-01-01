import { useLayoutEffect, useRef } from "react";
import type { CaptionCue } from "../core/src/types";

interface VerticalBand {
  top: number;
  bottom: number;
}

const EDGE = 12;
const CLEARANCE = 28;

/** Protect the whole row. A console point sits after the text, so the
 * bubble can obscure the answer without touching the pointer itself. */
export function captionShift(surface: VerticalBand, caption: VerticalBand, focus: VerticalBand) {
  const height = caption.bottom - caption.top;
  const below = surface.bottom - EDGE - height;
  const above = surface.top + EDGE;
  if (caption.bottom <= focus.top - CLEARANCE || caption.top >= focus.bottom + CLEARANCE) return 0;
  const moreBelow = surface.bottom - focus.bottom >= focus.top - surface.top;
  const top =
    below >= focus.bottom + CLEARANCE || (above + height > focus.top - CLEARANCE && moreBelow)
      ? below
      : above;
  return top - caption.top;
}

/** A fitted PDF may leave enough space beside the toolbar to keep the
 * entire handout readable. Use it throughout the page, even between points. */
export function pdfCaptionShift(
  surface: VerticalBand,
  caption: VerticalBand,
  sheet: VerticalBand,
  toolbar: VerticalBand,
) {
  const height = caption.bottom - caption.top;
  if (surface.bottom - toolbar.bottom >= height + 2 * EDGE) {
    return surface.bottom - EDGE - caption.bottom;
  }
  if (toolbar.top - sheet.bottom >= height + 4) {
    return (toolbar.top + sheet.bottom - height) / 2 - caption.top;
  }
  return null;
}

/** Re-evaluate at a caption boundary, a deliberate landing, or a resize.
 * A travelling cursor and ordinary mouse activity never chase the text. */
export function useCaptionPlacement(cue: CaptionCue | null) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const bubble = ref.current;
    const row = bubble?.parentElement;
    const surface = row?.parentElement;
    if (!cue || !bubble || !row || !surface) return;
    const place = () => {
      const sheet = surface.querySelector("[data-pdf-sheet]");
      const toolbar = sheet && surface.querySelector(".pdf-toolbar");
      const clearOfPage =
        sheet &&
        toolbar &&
        pdfCaptionShift(
          surface.getBoundingClientRect(),
          row.getBoundingClientRect(),
          sheet.getBoundingClientRect(),
          toolbar.getBoundingClientRect(),
        );
      const focus =
        surface.querySelector(
          '[data-pointing="reading"] .teaching-text, [data-pointing="area"] .teaching-text, [data-pointing="line"] .teaching-mark, [data-pointing="code"] .teaching-mark, [data-pointing="spot"] .teaching-mark, [data-pdf-focus] .pdf-point',
        ) ?? surface.querySelector("[data-pdf-focus] .pdf-highlight:last-child");
      // The row stays in its natural position. Translate only its child so
      // measuring again cannot toggle it between two positions.
      const shift =
        clearOfPage ??
        (focus
          ? captionShift(
              surface.getBoundingClientRect(),
              row.getBoundingClientRect(),
              focus.getBoundingClientRect(),
            )
          : 0);
      bubble.style.transform = shift ? `translateY(${shift}px)` : "";
    };
    place();
    const observer = new MutationObserver(place);
    observer.observe(surface, {
      subtree: true,
      attributes: true,
      attributeFilter: [
        "data-pointing",
        "data-pdf-focus",
        "data-pdf-sheet",
        "data-pdf-zoom",
        "data-pdf-pan",
      ],
    });
    const size = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(place);
    size?.observe(surface);
    size?.observe(row);
    return () => {
      size?.disconnect();
      observer.disconnect();
    };
  }, [cue]);
  return ref;
}
