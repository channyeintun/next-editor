import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";

interface Size {
  width: number;
  height: number;
}

/** Keep the previous sheet of this document visible until the next frame is painted. */
export function usePdfCanvas(pdf: PDFDocumentProxy | null, page: number, box: Size, zoom = 1) {
  const surface = useRef<HTMLDivElement>(null);
  const [paint, setPaint] = useState<{
    pdf: PDFDocumentProxy;
    page: number;
    zoom: number;
    box: Size;
    width: number;
    height: number;
  }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const container = surface.current!;
    let task: RenderTask | undefined;
    let current = true;
    setFailed(false);
    if (!pdf || !box.width || !box.height) return;
    void pdf
      .getPage(page)
      .then(async (sheet) => {
        if (!current) return;
        const base = sheet.getViewport({ scale: 1 });
        const scale = zoom * Math.min(box.width / base.width, box.height / base.height);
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
        container.replaceChildren(canvas);
        setPaint({ width, height, page, pdf, zoom, box });
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
      task?.cancel();
    };
  }, [pdf, page, zoom, box]);

  const visible = paint && paint.pdf === pdf && !failed;
  const ready = visible && paint.page === page && paint.zoom === zoom && paint.box === box;
  return { surface, paint, visible, ready, failed };
}
