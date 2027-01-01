import { useEffect, useRef } from "react";
import type { PDFPageProxy, TextLayer } from "pdfjs-dist";

const importPdf = () => import("./loadPdf");

/** Only build selectable text while the highlighter is in use. Scans still support area drags. */
export function PdfTextLayer({ sheet, scale }: { sheet: PDFPageProxy; scale: number }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = root.current!;
    let layer: TextLayer | undefined;
    let current = true;
    void importPdf()
      .then(({ TextLayer }) => {
        if (!current) return;
        const viewport = sheet.getViewport({ scale });
        container.style.setProperty("--total-scale-factor", String(scale * sheet.userUnit));
        layer = new TextLayer({
          container,
          viewport,
          textContentSource: sheet.streamTextContent(),
        });
        return layer.render();
      })
      .catch(() => {
        // Failed text extraction must not block highlighting a region on the canvas.
        if (current) container.replaceChildren();
      });
    return () => {
      current = false;
      layer?.cancel();
      container.replaceChildren();
    };
  }, [sheet, scale]);

  return <div className="pdf-text" ref={root} aria-hidden="true" />;
}
