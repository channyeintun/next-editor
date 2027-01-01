import { useEffect, useRef, useState, type Ref } from "react";
import { FileWarning, LoaderCircle } from "lucide-react";
import type { PDFDocumentProxy, PDFDocumentLoadingTask } from "pdfjs-dist";
import {
  PDF_FIT,
  type PdfDocument,
  type PdfHighlight,
  type PdfState,
  type PdfView,
} from "../../core/src/pdf";
import { isImeComposingKey } from "../../utils/keyboardPlatform";
import { notifyCursorLayoutChange } from "../../core/src/utils/cursorLayout";
import LessonBackdrop from "../LessonBackdrop";
import { PdfHeader, PdfToolbar } from "./PdfControls";
import { PdfMarks } from "./PdfMarks";
import { PDF_SHEET_TARGET } from "./pdfAnnotations";
import { PdfTextLayer } from "./PdfTextLayer";
import { clampPan, framedPan } from "./pdfViewport";
import { usePdfAnnotations } from "./usePdfAnnotations";
import { usePdfCanvas } from "./usePdfCanvas";
import "./pdfViewer.css";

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
  passage,
  pick,
  ref,
}: {
  state: PdfState;
  passage?: PdfHighlight;
  change: (state: PdfState) => void;
  pick?: () => void;
  ref: Ref<HTMLDivElement>;
}) {
  const { document: source, page, x } = state;
  const pdf = useDocument(source);
  const area = useRef<HTMLDivElement>(null);
  const drag = useRef<{ left: number; top: number } | null>(null);
  const [expanded, setExpanded] = useState(false);
  // The next replay cue supersedes the reader's manual zoom or drag.
  const [manualView, setManualView] = useState<PdfState>();
  const lesson = !!source.excerpt && state !== manualView;
  const [box, setBox] = useState({ width: 0, height: 0 });
  const { surface, paint, visible, ready, failed } = usePdfCanvas(
    pdf ?? null,
    page,
    box,
    state.zoom,
    lesson,
  );
  const zoom = lesson && visible && paint ? paint.zoom : state.zoom;
  const y = framedPan(state.y, state.zoom, zoom);

  // A seek can land in a reading sweep before PDF.js paints the sheet.
  // Re-anchor the paused word when the page appears or its framing changes.
  useEffect(() => {
    if (surface.current) notifyCursorLayoutChange(surface.current);
  }, [surface, ready, paint, x, y]);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setBox({ width: entry.contentRect.width, height: entry.contentRect.height }),
    );
    observer.observe(area.current!);
    return () => observer.disconnect();
  }, []);

  const update = (patch: Partial<PdfView>) => {
    const next = { ...state, zoom, y, ...patch };
    if (source.excerpt) setManualView(next);
    change(next);
  };
  const tools = usePdfAnnotations(state, !!ready, (marks) => {
    // Marking an excerpt doesn't change its automatic fit or the reader's manual zoom.
    const next = { ...state, ...marks };
    if (source.excerpt && !lesson) setManualView(next);
    change(next);
  });
  const close = () => change({ ...state, isOpen: false, point: undefined });
  const go = (number: number) => {
    if (pdf && Number.isInteger(number) && number > 0 && number <= pdf.numPages && number !== page)
      update({ page: number, point: undefined, ...PDF_FIT });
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
    const nextX = dx > 0 ? clampPan(left / dx) : x;
    const nextY = dy > 0 ? clampPan(top / dy) : y;
    if (nextX !== x || nextY !== y) update({ x: nextX, y: nextY });
  };
  const portrait = !paint || paint.height > paint.width;
  const error =
    pdf === null
      ? "Cannot read this PDF. Choose an unencrypted document."
      : failed
        ? "Cannot display this PDF page."
        : null;

  return (
    <div className="@container-size absolute inset-0 z-40 flex items-center justify-center overscroll-contain text-slate-100">
      <LessonBackdrop onClose={close} />
      <div
        ref={ref}
        role="dialog"
        aria-label="PDF viewer"
        tabIndex={-1}
        className={`@container-size/pdf relative z-100 flex flex-col overflow-hidden focus-visible:-outline-offset-2 motion-safe:animate-[clip-in_200ms_ease-out] ${
          expanded ? "size-full bg-[#11141c]" : "h-[96cqh] w-[94cqw] @3xl:w-[90cqw]"
        }`}
        style={
          expanded
            ? undefined
            : {
                maxWidth: portrait && state.zoom === 1 ? "max(44rem, 96cqh)" : "max(52rem, 148cqh)",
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
            event.preventDefault();
            if (tools.tool) tools.toggle();
            else close();
            return;
          }
          if (event.target instanceof HTMLInputElement) {
            if (event.key === "Enter") event.currentTarget.focus();
            return;
          }
          if (event.metaKey || event.ctrlKey || event.altKey) return;
          if (tools.shortcut(event)) {
            event.stopPropagation();
            event.preventDefault();
            return;
          }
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
          hint={tools.hint}
        />
        <span className="sr-only" aria-live="polite">
          {pdf && `Page ${page} of ${pdf.numPages}, ${Math.round(zoom * 100)}%`}
        </span>
        <div className="flex min-h-0 flex-1 flex-col gap-2 pb-2">
          <div
            className={`relative min-h-0 flex-1 touch-none overflow-hidden select-none ${zoom > 1 && !tools.tool ? "cursor-grab active:cursor-grabbing" : ""}`}
            onPointerDown={(event) => {
              if (tools.tool || zoom <= 1 || !event.isPrimary || event.button !== 0) return;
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
            <div ref={area} className="absolute inset-0" data-pdf-viewport="">
              <div
                hidden={!visible}
                className="relative w-fit transition-none"
                role="img"
                aria-label={`${source.name} · Page ${paint?.page ?? page}`}
                aria-busy={!ready}
                data-pdf-page={ready ? page : undefined}
                data-pdf-zoom={ready ? state.zoom : undefined}
                data-pdf-pan={ready ? `${state.x},${state.y}` : undefined}
                data-pdf-sheet={ready ? "" : undefined}
                data-pdf-tool={tools.tool}
                data-cursor-replay-target={ready ? PDF_SHEET_TARGET : undefined}
                data-cursor-replay-scale="content"
                {...tools.handlers}
                style={{
                  transform: `translate(${Math.round(-dx * (dx > 0 ? x : 0.5))}px,${Math.round(-dy * (dy > 0 ? y : 0.5))}px)`,
                }}
              >
                <div ref={surface} />
                {visible && paint?.page === page && (
                  <>
                    {ready && tools.tool === "highlight" && (
                      <PdfTextLayer sheet={paint.sheet} scale={paint.scale} />
                    )}
                    <PdfMarks
                      view={state}
                      transient={
                        tools.draft ??
                        (!tools.tool && !state.point && passage?.page === page
                          ? passage
                          : undefined)
                      }
                    />
                  </>
                )}
              </div>
            </div>
            {tools.error && (
              <div
                role="alert"
                className="absolute inset-x-2 bottom-2 mx-auto w-fit rounded bg-slate-900 px-3 py-2 text-xs text-white"
              >
                {tools.error}
              </div>
            )}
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
                  <LoaderCircle className="motion-safe:animate-spin" size={18} aria-hidden="true" />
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
            tools={tools}
          />
        </div>
      </div>
    </div>
  );
}
