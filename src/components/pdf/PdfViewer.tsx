import { useEffect, useRef, useState, type Ref } from "react";
import { FileWarning, LoaderCircle } from "lucide-react";
import type { PDFDocumentProxy, PDFDocumentLoadingTask } from "pdfjs-dist";
import { PDF_FIT, type PdfDocument, type PdfState, type PdfView } from "../../core/src/pdf";
import { isImeComposingKey } from "../../utils/keyboardPlatform";
import { PdfHeader, PdfToolbar } from "./PdfControls";
import PdfThumbnails from "./PdfThumbnails";
import { usePdfCanvas } from "./usePdfCanvas";
import "./pdfViewer.css";

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const importPdf = () => import("./loadPdf");

function useDocument(source: PdfDocument) {
  const [loaded, setLoaded] = useState<{ source: PdfDocument; pdf: PDFDocumentProxy | null }>();
  useEffect(() => {
    let task: PDFDocumentLoadingTask | undefined;
    let current = true;
    void importPdf()
      .then(async ({ loadPdf }) => {
        if (!current) return;
        task = loadPdf(source);
        const pdf = await task.promise;
        if (current) setLoaded({ source, pdf });
      })
      .catch(() => {
        if (current) setLoaded({ source, pdf: null });
      });
    return () => {
      current = false;
      void task?.destroy();
    };
  }, [source]);
  return loaded?.source === source ? loaded.pdf : undefined;
}

export default function PdfViewer({
  state,
  change,
  pick,
  ref,
}: {
  state: PdfState;
  change: (state: PdfState) => void;
  pick?: () => void;
  ref: Ref<HTMLDivElement>;
}) {
  const { document: source, page, zoom, x, y } = state;
  const pdf = useDocument(source);
  const area = useRef<HTMLDivElement>(null);
  const drag = useRef<{ left: number; top: number } | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [thumbnails, setThumbnails] = useState(true);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const { surface, paint, visible, ready, failed } = usePdfCanvas(pdf ?? null, page, box, zoom);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setBox({ width: entry.contentRect.width, height: entry.contentRect.height }),
    );
    observer.observe(area.current!);
    return () => observer.disconnect();
  }, []);

  const update = (patch: Partial<PdfView>) => change({ ...state, ...patch });
  const close = () => update({ isOpen: false });
  const go = (number: number) => {
    if (pdf && Number.isInteger(number) && number > 0 && number <= pdf.numPages && number !== page)
      update({ page: number, ...PDF_FIT });
  };
  const fit = () => {
    if (pdf && zoom !== 1) update(PDF_FIT);
  };
  const zoomBy = (direction: number) => {
    const next = Math.max(1, Math.min(4, zoom + direction * 0.25));
    if (pdf && next !== zoom) update(next === 1 ? PDF_FIT : { zoom: next });
  };
  const dx = (paint?.width ?? 0) - box.width;
  const dy = (paint?.height ?? 0) - box.height;
  const pan = (left: number, top: number) => {
    const nextX = dx > 0 ? clamp(left / dx) : x;
    const nextY = dy > 0 ? clamp(top / dy) : y;
    if (nextX !== x || nextY !== y) update({ x: nextX, y: nextY });
  };
  const portrait = !!paint && paint.height > paint.width;
  const error =
    pdf === null
      ? "Cannot read this PDF. Choose an unencrypted document."
      : failed
        ? "Cannot display this PDF page."
        : null;

  return (
    <div className="@container-size absolute inset-0 z-40 flex items-center justify-center overscroll-contain text-slate-100">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[#060810]/65 backdrop-blur-[4px] motion-safe:animate-[fade-in_180ms_ease-out]"
        onClick={close}
      />
      <div
        ref={ref}
        role="dialog"
        aria-label="PDF viewer"
        tabIndex={-1}
        className={`@container-size/pdf relative flex flex-col overflow-hidden border border-white/15 bg-[#20242e] shadow-[0_30px_100px_-15px_rgba(0,0,0,0.85)] outline-none focus-visible:border-indigo-300/50 motion-safe:animate-[clip-in_200ms_ease-out] ${
          expanded
            ? "size-[calc(100%-8px)] rounded-xl"
            : "h-[92cqh] w-[94cqw] rounded-2xl @3xl:h-[91cqh] @3xl:w-[90cqw] @3xl:rounded-[20px]"
        }`}
        style={
          expanded
            ? undefined
            : {
                maxWidth: portrait ? "max(50rem, 104cqh)" : "max(52rem, 148cqh)",
                maxHeight: portrait ? "calc(130cqw + 10rem)" : "calc(55cqw + 9rem)",
              }
        }
        onBlur={(event) => {
          // A button can disable itself at a page or zoom limit. Keep shortcuts
          // in the reader when the browser drops that button's focus.
          if (event.target instanceof HTMLButtonElement && event.target.disabled)
            event.currentTarget.focus({ preventScroll: true });
        }}
        onKeyDown={(event) => {
          if (event.defaultPrevented || isImeComposingKey(event.nativeEvent)) return;
          if (event.key === "Escape") {
            event.stopPropagation();
            close();
            return;
          }
          if (event.target instanceof HTMLInputElement) {
            if (event.key === "Enter") event.currentTarget.focus();
            return;
          }
          if (event.metaKey || event.ctrlKey || event.altKey) return;
          if (zoom > 1 && event.key.startsWith("Arrow")) {
            event.preventDefault();
            const horizontal =
              Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft");
            const vertical = Number(event.key === "ArrowDown") - Number(event.key === "ArrowUp");
            pan(x * dx + horizontal * 48, y * dy + vertical * 48);
            return;
          }
          switch (event.key) {
            case "ArrowLeft":
            case "PageUp":
              go(page - 1);
              break;
            case "ArrowRight":
            case "PageDown":
              go(page + 1);
              break;
            case "Home":
              go(1);
              break;
            case "End":
              if (pdf) go(pdf.numPages);
              break;
            case "+":
            case "=":
              zoomBy(1);
              break;
            case "-":
              zoomBy(-1);
              break;
            case "0":
              fit();
              break;
            default:
              return;
          }
          // A large jump can unmount the focused thumbnail.
          if (event.target instanceof Element && event.target.closest("nav"))
            event.currentTarget.focus({ preventScroll: true });
          event.preventDefault();
        }}
      >
        <PdfHeader
          source={source}
          total={pdf?.numPages}
          pick={pick}
          expanded={expanded}
          toggleExpanded={() => setExpanded(!expanded)}
          close={close}
        />
        <span className="sr-only" aria-live="polite">
          {pdf && `Page ${page} of ${pdf.numPages}, ${Math.round(zoom * 100)}%`}
        </span>
        <div className="flex min-h-0 flex-1">
          {thumbnails && pdf && pdf.numPages > 1 && (
            <PdfThumbnails pdf={pdf} page={page} portrait={portrait} go={go} />
          )}
          <div className="pdf-stage flex min-w-0 flex-1 flex-col bg-[radial-gradient(ellipse_at_top,#303542,#20232d_80%)] gap-3 pb-3 @lg:gap-4 @lg:pb-4">
            <div
              className={`relative min-h-0 flex-1 touch-none overflow-hidden select-none ${zoom > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
              onPointerDown={(event) => {
                if (zoom <= 1 || !event.isPrimary || event.button !== 0) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                drag.current = { left: event.clientX + x * dx, top: event.clientY + y * dy };
              }}
              onPointerMove={(event) => {
                if (drag.current && event.isPrimary && zoom > 1)
                  pan(drag.current.left - event.clientX, drag.current.top - event.clientY);
              }}
              onLostPointerCapture={() => {
                drag.current = null;
              }}
              onWheel={(event) => {
                if (zoom > 1 && !event.ctrlKey) pan(x * dx + event.deltaX, y * dy + event.deltaY);
              }}
            >
              <div
                ref={area}
                className="pdf-sheet absolute inset-x-3 top-3 bottom-0 @lg:inset-x-5 @lg:top-5 @3xl:inset-x-6 @3xl:top-6"
              >
                <div
                  ref={surface}
                  hidden={!visible}
                  className="w-fit rounded-[3px] shadow-[0_6px_22px_rgba(0,0,0,0.35)] [&>canvas]:rounded-[inherit]"
                  role="img"
                  aria-label={`${source.name} · Page ${paint?.page ?? page}`}
                  aria-busy={!ready}
                  data-pdf-page={ready ? page : undefined}
                  data-pdf-zoom={ready ? zoom : undefined}
                  style={{
                    transform: `translate(${Math.round(-dx * (dx > 0 ? x : 0.5))}px,${Math.round(-dy * (dy > 0 ? y : 0.5))}px)`,
                  }}
                />
              </div>
              {error ? (
                <div
                  role="alert"
                  className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-5 text-center text-sm text-slate-200"
                >
                  <FileWarning size={28} className="text-rose-300" aria-hidden="true" />
                  {error}
                </div>
              ) : (
                !visible && (
                  <div
                    role="status"
                    className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-slate-300"
                  >
                    <LoaderCircle
                      className="motion-safe:animate-spin"
                      size={18}
                      aria-hidden="true"
                    />
                    Loading PDF…
                  </div>
                )
              )}
            </div>
            <PdfToolbar
              page={page}
              total={pdf?.numPages}
              zoom={zoom}
              go={go}
              zoomBy={zoomBy}
              fit={fit}
              thumbnails={thumbnails}
              toggleThumbnails={() => setThumbnails(!thumbnails)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
