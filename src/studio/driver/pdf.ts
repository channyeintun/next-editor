import type { PdfDocument, PdfView } from "../../core/src/pdf";
import type { EditorActorRef } from "../../core/src/useNextEditor";
import { StudioActionError, waitUntil } from "../async";
import type { StudioPointer } from "./pointer";

export function pdfCommands(
  actor: EditorActorRef | undefined,
  source: PdfDocument | undefined,
  pointer: StudioPointer,
  signal: AbortSignal,
) {
  return {
    async showPdf({ page, zoom, x, y }: Omit<PdfView, "isOpen">) {
      if (!actor || !source) throw new StudioActionError("No PDF pinned for this lesson");
      pointer.hide();
      actor.send({ type: "PDF_VIEW", state: { document: source, isOpen: true, page, zoom, x, y } });
      // Consecutive cues can move within the same page at the same zoom.
      const view = `[data-pdf-page="${page}"][data-pdf-zoom="${zoom}"][data-pdf-pan="${x},${y}"]`;
      await waitUntil(() => !!document.querySelector(`${view} canvas`), {
        timeoutMs: 8000,
        signal,
        description: `PDF page ${page} to paint`,
      });
      return { page, zoom, x, y };
    },
    async closePdf() {
      const state = actor?.getSnapshot().context.pdf;
      if (!actor || !state?.isOpen) throw new StudioActionError("pdf.close requires an open PDF");
      actor.send({ type: "PDF_VIEW", state: { ...state, isOpen: false } });
      return { page: state.page };
    },
  };
}
