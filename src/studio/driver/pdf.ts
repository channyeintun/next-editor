import type { PdfView } from "../../core/src/pdf";
import { pointerAimDurationMs } from "../../core/src/utils/pointerMotion";
import { StudioActionError, throwIfAborted, waitUntil } from "../async";
import { pdfFrames, type PdfCue } from "../pdfCues";
import { createStepSeries } from "../renderClock";
import type { StudioDriverDeps } from "./index";
import type { StudioPointer } from "./pointer";

export const PDF_PAINT_TIMEOUT_MS = 8_000;

// The viewport can resize after the first paint. At full speed even an
// explanation several seconds long may amount to a single animation frame.
async function paintedPage({ page, zoom, x, y }: PdfView, signal: AbortSignal) {
  const selector = `[data-pdf-sheet][data-pdf-page="${page}"][data-pdf-zoom="${zoom}"][data-pdf-pan="${x},${y}"]`;
  let bounds: { page: DOMRect; clip: DOMRect } | undefined;
  await waitUntil(
    () => {
      const sheet = document.querySelector(selector);
      const rect = sheet?.getBoundingClientRect();
      const clip = sheet?.closest("[data-pdf-viewport]")?.getBoundingClientRect();
      if (
        !rect?.width ||
        !rect.height ||
        !clip?.width ||
        !clip.height ||
        !sheet?.querySelector("canvas")
      )
        return false;
      bounds = { page: rect, clip };
      return true;
    },
    { timeoutMs: PDF_PAINT_TIMEOUT_MS, signal, description: `PDF page ${page} to paint` },
  );
  return bounds!;
}

/** A stroke must fit the visible sheet all the way to its far edge. */
export function assertPdfRegionVisible(
  page: DOMRect,
  clip: DOMRect,
  region: { x: number; y: number; width?: number; height?: number },
  description: string,
) {
  const left = page.left + region.x * page.width;
  const top = page.top + region.y * page.height;
  if (
    left < clip.left - 1 ||
    top < clip.top - 1 ||
    left + (region.width ?? 0) * page.width > clip.right + 1 ||
    top + (region.height ?? 0) * page.height > clip.bottom + 1
  )
    throw new StudioActionError(
      `${description} falls outside the visible page. Reframe it with pdf.show first.`,
    );
}

async function travelTime(
  action: PdfCue,
  previous: PdfView | undefined,
  signal: AbortSignal,
): Promise<number> {
  if (!previous || (action.type !== "pdf.point" && action.type !== "pdf.highlight")) return 0;
  const { page, clip } = await paintedPage(previous, signal);
  const { x, y } = action.target;
  assertPdfRegionVisible(page, clip, action.target, `${action.type} "${action.id}"`);
  if (action.type !== "pdf.point" || !previous?.point) return 0;
  const distance = Math.hypot(
    (x - previous.point.x) * page.width,
    (y - previous.point.y) * page.height,
  );
  return Math.min(action.durationMs, pointerAimDurationMs(distance));
}

export function pdfCommands(
  {
    pdfActor: actor,
    pdfSource: source,
    clock,
    signal,
  }: Pick<StudioDriverDeps, "pdfActor" | "pdfSource" | "clock" | "signal">,
  pointer: StudioPointer,
) {
  return {
    async applyPdf(action: PdfCue) {
      if (!actor || !source) throw new StudioActionError("No PDF pinned for this lesson");
      const state = actor.getSnapshot().context.pdf;
      const previous = state?.document === source ? state : undefined;
      const frames = pdfFrames(previous, action);
      const travelMs = await travelTime(action, previous, signal);
      pointer.hide();
      const series = createStepSeries(clock);
      for (const frame of frames) {
        if (travelMs) await series.next(travelMs / frames.length, signal);
        throwIfAborted(signal);
        actor.send({ type: "PDF_VIEW", state: { ...frame, document: source } });
      }
      if (action.type === "pdf.show") {
        const { page, zoom, x, y } = action;
        await paintedPage(frames[0], signal);
        return { page, zoom, x, y };
      }
      return { page: previous?.page, travelMs };
    },
  };
}
