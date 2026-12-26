import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, FolderOpen, Minus, Plus, X } from "lucide-react";
import type { PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask } from "pdfjs-dist";
import { PDF_FIT, type PdfDocument, type PdfState, type PdfView } from "../../core/src/pdf";

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const button =
  "inline-flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-slate-700 disabled:opacity-30";
function download(pdf: PdfDocument) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([pdf.bytes.slice()], { type: "application/pdf" }));
  link.download = pdf.name.replace(/\.pdf$/i, "") + ".pdf";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
}

export default function PdfViewer({
  state,
  change,
  pick,
}: {
  state: PdfState;
  change: (state: PdfState) => void;
  pick?: () => void;
}) {
  const { document: source, page, zoom, x, y } = state;
  const [loaded, setLoaded] = useState<{ source: PdfDocument; pdf: PDFDocumentProxy }>();
  const pdf = loaded?.source === source ? loaded.pdf : null;
  const [error, setError] = useState("");
  const area = useRef<HTMLDivElement>(null);
  const drag = useRef<{ left: number; top: number } | null>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [paint, setPaint] = useState<{
    width: number;
    height: number;
    page: number;
    pdf: PDFDocumentProxy;
    zoom: number;
  }>();
  const update = (patch: Partial<PdfView>) => change({ ...state, ...patch });
  const go = (number: number) => {
    if (pdf && Number.isInteger(number) && number > 0 && number <= pdf.numPages)
      update({ page: number, ...PDF_FIT });
  };
  useEffect(() => {
    let task: PDFDocumentLoadingTask | undefined;
    let current = true;
    void import("./loadPdf")
      .then(async ({ loadPdf }) => {
        if (!current) return;
        task = loadPdf(source);
        const doc = await task.promise;
        if (current) setLoaded({ source, pdf: doc });
      })
      .catch(() => {
        if (current) setError("Cannot read this PDF. Choose an unencrypted document.");
      });
    return () => {
      current = false;
      void task?.destroy();
    };
  }, [source]);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setBox({ width: entry.contentRect.width, height: entry.contentRect.height }),
    );
    observer.observe(area.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const container = area.current!;
    let task: RenderTask | undefined;
    let current = true;
    setError("");
    container.replaceChildren();
    if (!pdf || !box.width || !box.height) return;
    void pdf
      .getPage(page)
      .then(async (sheet) => {
        if (!current) return;
        const base = sheet.getViewport({ scale: 1 });
        const scale = zoom * Math.min(box.width / base.width, box.height / base.height);
        const width = base.width * scale,
          height = base.height * scale;
        // Bound the backing store on high DPI displays. Panning only changes CSS.
        const ratio = Math.min(
          window.devicePixelRatio || 1,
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
        setPaint({ width, height, page, pdf, zoom });
      })
      .catch(() => {
        if (current) setError("Cannot display this PDF page.");
      });
    return () => {
      current = false;
      task?.cancel();
    };
  }, [pdf, page, zoom, box]);
  const dx = (paint?.width ?? 0) - box.width,
    dy = (paint?.height ?? 0) - box.height;
  const ready = paint && paint.pdf === pdf && paint.page === page && paint.zoom === zoom;
  return (
    <section
      aria-label="PDF viewer"
      className="absolute inset-0 z-40 flex flex-col bg-[#10151f] text-slate-100"
      onKeyDown={(event) => {
        if (event.key === "Escape") update({ isOpen: false });
      }}
    >
      <div className="flex flex-wrap items-center justify-center gap-1 border-b border-slate-700 bg-[#171f2c] px-2 py-1.5 text-xs">
        <span className="hidden flex-1 truncate px-2 sm:block">{source.name}</span>
        <button
          className={button}
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => go(page - 1)}
        >
          <ChevronLeft size={17} />
        </button>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            go(Number(new FormData(event.currentTarget).get("page")));
          }}
        >
          <input
            key={page}
            aria-label="Page number"
            type="number"
            className="w-14 rounded border border-slate-600 bg-slate-900 p-1 text-center"
            name="page"
            min={1}
            max={pdf?.numPages}
            defaultValue={page}
            onBlur={(event) => {
              if (event.currentTarget.valueAsNumber !== page) go(event.currentTarget.valueAsNumber);
              event.currentTarget.value = String(page);
            }}
          />
          <span className="ml-2 tabular-nums text-slate-300">/ {pdf?.numPages ?? "…"}</span>
        </form>
        <button
          className={button}
          aria-label="Next page"
          disabled={!pdf || page >= pdf.numPages}
          onClick={() => go(page + 1)}
        >
          <ChevronRight size={17} />
        </button>
        <button
          className={button}
          aria-label="Zoom out"
          disabled={zoom <= 1}
          onClick={() => update({ zoom: Math.max(1, zoom - 0.25) })}
        >
          <Minus size={16} />
        </button>
        <button
          className="w-12 tabular-nums"
          aria-label="Fit page"
          title="Fit page"
          onClick={() => update(PDF_FIT)}
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          className={button}
          aria-label="Zoom in"
          disabled={zoom >= 4}
          onClick={() => update({ zoom: Math.min(4, zoom + 0.25) })}
        >
          <Plus size={16} />
        </button>
        <span className="hidden flex-1 px-2 text-right text-slate-400 sm:block">
          {pick ? "Recordings include the whole PDF" : ""}
        </span>
        {pick && (
          <button
            className={button}
            aria-label="Choose another PDF"
            title="Choose another PDF"
            onClick={pick}
          >
            <FolderOpen size={16} />
          </button>
        )}
        <button
          className={button}
          aria-label="Download PDF"
          title="Download PDF"
          onClick={() => download(source)}
        >
          <Download size={16} />
        </button>
        <button className={button} aria-label="Close PDF" onClick={() => update({ isOpen: false })}>
          <X size={18} />
        </button>
      </div>
      <div
        className="relative m-2 flex-1 touch-none overflow-hidden"
        style={{ cursor: zoom > 1 ? "grab" : "auto" }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { left: event.clientX + x * dx, top: event.clientY + y * dy };
        }}
        onPointerMove={(event) => {
          if (drag.current && zoom > 1)
            update({
              x: dx > 0 ? clamp((drag.current.left - event.clientX) / dx) : x,
              y: dy > 0 ? clamp((drag.current.top - event.clientY) / dy) : y,
            });
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      >
        <div
          ref={area}
          className="absolute inset-0"
          role="img"
          aria-label={source.name + " · " + page}
          data-pdf-page={ready ? page : undefined}
          data-pdf-zoom={ready ? zoom : undefined}
          style={{
            transform: `translate(${-dx * (dx > 0 ? x : 0.5)}px,${-dy * (dy > 0 ? y : 0.5)}px)`,
          }}
        />
        {error ? (
          <p role="alert" className="p-8 text-center">
            {error}
          </p>
        ) : (
          !ready && (
            <p role="status" className="p-8 text-center">
              Loading PDF…
            </p>
          )
        )}
      </div>
    </section>
  );
}
