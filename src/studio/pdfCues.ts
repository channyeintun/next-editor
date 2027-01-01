import { PDF_HIGHLIGHT_LIMIT, PDF_SHEET_TARGET, type PdfView } from "../core/src/pdf";
import { easePointerAim } from "../core/src/utils/pointerMotion";
import { isPdfSurface } from "./pdf";
import type { StudioPlanAction } from "./plan";

export type PdfCue = Extract<StudioPlanAction, { type: `pdf.${string}` }>;

export function isPdfCue(action: StudioPlanAction): action is PdfCue {
  return action.type.startsWith("pdf.");
}

/** One rule for the performer, the reader's stops and the recording gate.
 * Turning a page lifts the pointer. Ink belongs to the sheet until cleared. */
export function pdfViewAfter(previous: PdfView | undefined, action: PdfCue): PdfView {
  if (action.type === "pdf.show") {
    const { page, zoom, x, y } = action;
    return { page, zoom, x, y, isOpen: true, highlights: previous?.highlights };
  }
  if (!previous?.isOpen)
    throw new Error(`${action.type} "${action.id}" needs an open PDF. Use pdf.show first.`);
  switch (action.type) {
    case "pdf.point":
      return { ...previous, point: action.target };
    case "pdf.highlight": {
      const marks = previous.highlights ?? [];
      if (marks.length >= PDF_HIGHLIGHT_LIMIT)
        throw new Error(
          `pdf.highlight "${action.id}" exceeds ${PDF_HIGHLIGHT_LIMIT} highlights. Clear old marks with pdf.clear.`,
        );
      return {
        ...previous,
        point: undefined,
        highlights: [...marks, { page: previous.page, ...action.target }],
      };
    }
    case "pdf.clear":
      return {
        ...previous,
        point: action.what === "highlights" ? previous.point : undefined,
        highlights:
          action.what === "point"
            ? previous.highlights
            : previous.highlights?.filter((mark) => mark.page !== previous.page),
      };
    case "pdf.close":
      return { ...previous, isOpen: false, point: undefined };
  }
}

/** Fixed sample count keeps virtual and wall-clock takes comparable. The
 * performer measures the actual distance on the page to time the stroke. */
export function pdfFrames(previous: PdfView | undefined, action: PdfCue): PdfView[] {
  const next = pdfViewAfter(previous, action);
  const from = previous?.point;
  const to = next.point;
  if (action.type !== "pdf.point" || !from || !to || (from.x === to.x && from.y === to.y))
    return [next];
  const steps = 16;
  const frames: PdfView[] = [];
  for (let i = 1; i < steps; i++) {
    const t = easePointerAim(i / steps);
    frames.push({
      ...next,
      point: { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t },
    });
  }
  frames.push(next);
  return frames;
}

/** Check resolved performance order, which can differ from YAML order. */
export function pdfSequenceIssue(actions: readonly StudioPlanAction[]): string | undefined {
  let view: PdfView | undefined;
  let slide = false;
  let board = false;
  for (const action of actions) {
    if (isPdfCue(action)) {
      if (slide || board)
        return `Close the slide or whiteboard before ${action.type} "${action.id}".`;
      try {
        view = pdfViewAfter(view, action);
      } catch (error) {
        return (error as Error).message;
      }
    } else if (action.type === "surface.point" && isPdfSurface(action)) {
      if (!view?.isOpen) return `Use pdf.show before pointing at "${action.target.id}".`;
      if (view.point) return `Clear the PDF pointer with pdf.clear before "${action.id}".`;
      if (action.target.id === PDF_SHEET_TARGET && !action.target.region)
        return `Give "${action.id}" a region on the PDF page or use pdf.point to point at one spot.`;
    } else if (
      view?.isOpen &&
      !action.type.startsWith("expect.") &&
      action.type !== "runtime.start" &&
      action.type !== "runtime.waitForReady"
    ) {
      return `The PDF covers the workspace. Use pdf.close before ${action.type} "${action.id}".`;
    }
    if (action.type === "slide.show") slide = true;
    if (action.type === "slide.close") slide = false;
    if (action.type === "whiteboard.apply") board = action.open ?? board;
  }
  return undefined;
}
