import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from "pdfjs-dist";
import { pageScale, type PdfSize } from "./pdfViewport";

/** Keep the previous sheet of this document visible until the next frame is painted. */
export function usePdfCanvas(
  pdf: PDFDocumentProxy | null,
  page: number,
  box: PdfSize,
  requestedZoom: number,
  lesson: boolean,
) {
  const surface = useRef<HTMLDivElement>(null);
  const [paint, setPaint] = useState<{
    pdf: PDFDocumentProxy;
    sheet: PDFPageProxy;
    scale: number;
    page: number;
    zoom: number;
    requestedZoom: number;
    lesson: boolean;
    box: PdfSize;
    canvas: HTMLCanvasElement;
    width: number;
    height: number;
  }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let task: RenderTask | undefined;
    let current = true;
    setFailed(false);
    if (!pdf || !box.width || !box.height) return;
    void pdf
      .getPage(page)
      .then(async (sheet) => {
        if (!current) return;
        const base = sheet.getViewport({ scale: 1 });
        const { scale, zoom } = pageScale(base, box, requestedZoom, lesson);
        const width = base.width * scale;
        const height = base.height * scale;
        // Bound the backing store on high DPI displays. Panning only changes CSS.
        const ratio = Math.min(
          Math.max(window.devicePixelRatio || 1, 1.5),
          Math.sqrt(12_000_000 / (width * height)),
          8192 / Math.max(width, height),
        );
        const viewport = sheet.getViewport({ scale: scale * ratio });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        canvas.style.cssText = `width:${width}px;height:${height}px;max-width:none`;
        task = sheet.render({ canvas, viewport });
        await task.promise;
        if (!current) return;
        setPaint({
          canvas,
          width,
          height,
          page,
          pdf,
          sheet,
          scale,
          zoom,
          requestedZoom,
          lesson,
          box,
        });
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
      task?.cancel();
    };
  }, [pdf, page, requestedZoom, lesson, box]);

  // Swap the bitmap in the same commit as its size and pan.
  useLayoutEffect(() => {
    if (paint) surface.current!.replaceChildren(paint.canvas);
  }, [paint]);

  const visible = paint && paint.pdf === pdf && !failed;
  const ready =
    visible &&
    paint.page === page &&
    paint.requestedZoom === requestedZoom &&
    paint.lesson === lesson &&
    paint.box === box;
  return { surface, paint, visible, ready, failed };
}
