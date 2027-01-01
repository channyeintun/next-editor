import type { ComponentProps } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FolderOpen,
  Highlighter,
  Eraser,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Laser,
  Scan,
  Undo2,
  X,
} from "lucide-react";
import type { PdfDocument } from "../../core/src/pdf";
import HoverRing from "../hoverRing/HoverRing";
import type { usePdfAnnotations } from "./usePdfAnnotations";

function Control({
  children,
  className = "size-9",
  title,
  ...props
}: ComponentProps<"button"> & { "aria-label": string }) {
  return (
    <button
      type="button"
      title={title ?? props["aria-label"]}
      className={`inline-flex shrink-0 touch-manipulation items-center justify-center gap-2 rounded-sm text-xs font-medium text-slate-300 transition-colors enabled:hover:bg-white/10 enabled:hover:text-white disabled:opacity-30 ${className}`}
      {...props}
    >
      {children}
      <HoverRing gap={0} />
    </button>
  );
}

function download(pdf: PdfDocument) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([pdf.bytes.slice()], { type: "application/pdf" }));
  link.download = pdf.name.replace(/\.pdf$/i, "") + ".pdf";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
}

export function PdfHeader({
  source,
  total,
  pick,
  expanded,
  toggleExpanded,
  close,
  hint,
}: {
  source: PdfDocument;
  total?: number;
  pick?: () => void;
  expanded: boolean;
  toggleExpanded: () => void;
  close: () => void;
  hint?: string;
}) {
  return (
    <header className="pdf-header flex shrink-0 items-center gap-1 py-2 @lg:gap-2 @lg:px-2">
      <svg aria-hidden="true" className="mx-1 shrink-0" width="30" height="36" viewBox="0 0 30 36">
        <path fill="#ff7474" d="M1 5a4 4 0 0 1 4-4h14l10 10v20a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4Z" />
        <path fill="#ffb9b9" d="M19 1v7a3 3 0 0 0 3 3h7Z" />
        <text x="15" y="27" textAnchor="middle" fontWeight="800" fontSize="10" fill="#4a111d">
          PDF
        </text>
      </svg>
      <div className="pdf-title min-w-0 flex-1 px-1">
        <h2 title={source.name} className="truncate text-sm font-semibold text-slate-50">
          {source.name}
        </h2>
        <p
          className="truncate text-[11px] leading-4 text-slate-400 tabular-nums @lg:text-xs"
          title={hint}
        >
          {hint ?? (total ? `${total} ${total === 1 ? "page" : "pages"}` : "PDF document")}
          {pick && !hint && (
            <span className="hidden @2xl:inline"> · Recordings include the whole PDF</span>
          )}
        </p>
      </div>
      {pick && (
        <Control
          aria-label="Choose another PDF"
          data-cursor-replay-target="pdf-replace"
          onClick={pick}
          className="size-9 @2xl:w-auto @2xl:px-3"
        >
          <FolderOpen size={16} aria-hidden="true" />
          <span className="hidden @2xl:inline">Replace</span>
        </Control>
      )}
      <Control
        aria-label="Download PDF"
        data-cursor-replay-target="pdf-download"
        title="Download the original PDF without lesson marks"
        onClick={() => download(source)}
        className="size-9 @lg:w-auto @lg:px-3"
      >
        <Download size={16} aria-hidden="true" />
        <span className="hidden @lg:inline">Download</span>
      </Control>
      <span className="mx-1 hidden h-5 w-px bg-white/12 @lg:block" />
      <Control
        aria-label="Maximize PDF"
        data-cursor-replay-target="pdf-maximize"
        title={expanded ? "Restore PDF" : "Maximize PDF"}
        aria-pressed={expanded}
        onClick={toggleExpanded}
      >
        {expanded ? (
          <Minimize2 size={16} aria-hidden="true" />
        ) : (
          <Maximize2 size={16} aria-hidden="true" />
        )}
      </Control>
      <Control
        aria-label="Close PDF"
        data-cursor-replay-target="pdf-close"
        title="Close PDF (Esc)"
        onClick={close}
      >
        <X size={19} aria-hidden="true" />
      </Control>
    </header>
  );
}

export function PdfToolbar({
  page,
  total,
  zoom,
  go,
  zoomBy,
  fit,
  tools,
}: {
  page: number;
  total?: number;
  zoom: number;
  go: (page: number) => void;
  zoomBy: (direction: number) => void;
  fit: () => void;
  tools: ReturnType<typeof usePdfAnnotations>;
}) {
  return (
    <div
      role="group"
      aria-label="PDF controls"
      className="pdf-toolbar flex shrink-0 flex-wrap items-center justify-center self-center text-[13px] tabular-nums @md:gap-1 @md:px-2"
    >
      <div className="flex items-center @md:gap-1">
        <Control
          aria-label="Previous page"
          data-cursor-replay-target="pdf-previous"
          title={zoom > 1 ? "Previous page (Page Up)" : "Previous page (←)"}
          disabled={!total || page <= 1}
          onClick={() => go(page - 1)}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </Control>
        <input
          key={page}
          aria-label="Page number"
          data-cursor-replay-target="pdf-page"
          type="number"
          inputMode="numeric"
          autoComplete="off"
          className="h-7 w-10 rounded-sm bg-white/10 text-center font-medium text-white [appearance:textfield] @md:w-12 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          name="page"
          min={1}
          max={total}
          disabled={!total}
          defaultValue={page}
          onFocus={(event) => event.currentTarget.select()}
          onBlur={(event) => {
            if (event.currentTarget.valueAsNumber !== page) go(event.currentTarget.valueAsNumber);
            event.currentTarget.value = String(page);
          }}
        />
        <span className="mx-1.5 text-slate-500">/</span>
        <span className="pr-1 text-slate-300">{total ?? "…"}</span>
        <Control
          aria-label="Next page"
          data-cursor-replay-target="pdf-next"
          title={zoom > 1 ? "Next page (Page Down)" : "Next page (→)"}
          disabled={!total || page >= total}
          onClick={() => go(page + 1)}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </Control>
        <span className="mx-1 h-5 w-px bg-white/12" />
        <Control
          aria-label="Zoom out"
          data-cursor-replay-target="pdf-zoom-out"
          title="Zoom out (−)"
          disabled={!total || zoom <= 1}
          onClick={() => zoomBy(-1)}
        >
          <Minus size={16} aria-hidden="true" />
        </Control>
        <span className="w-11 text-center font-medium">{Math.round(zoom * 100)}%</span>
        <Control
          aria-label="Zoom in"
          data-cursor-replay-target="pdf-zoom-in"
          title="Zoom in (+)"
          disabled={!total || zoom >= 4}
          onClick={() => zoomBy(1)}
        >
          <Plus size={16} aria-hidden="true" />
        </Control>
        <span className="mx-1 h-5 w-px bg-white/12" />
        <Control
          aria-label="Fit page"
          data-cursor-replay-target="pdf-fit"
          title="Fit page (0)"
          disabled={!total}
          onClick={fit}
        >
          <Scan size={17} aria-hidden="true" />
        </Control>
      </div>
      <div
        className="pdf-mark-tools flex items-center @md:gap-1"
        role="group"
        aria-label="PDF annotations"
      >
        <Control
          aria-label="Highlight"
          data-cursor-replay-target="pdf-highlight"
          aria-keyshortcuts="H"
          title="Highlight (H) · Drag over text or Alt-drag a rectangle"
          disabled={!total}
          aria-pressed={tools.tool === "highlight"}
          onClick={() => tools.toggle("highlight")}
          className="size-9 aria-pressed:bg-amber-300/20 aria-pressed:text-amber-200"
        >
          <Highlighter size={17} aria-hidden="true" />
        </Control>
        <Control
          aria-label="Point"
          data-cursor-replay-target="pdf-point"
          aria-keyshortcuts="P"
          title="Point (P) · Move, touch or use the arrows. Hold Shift for fine adjustments. Esc to stop."
          disabled={!total}
          aria-pressed={tools.tool === "point"}
          onClick={() => tools.toggle("point")}
          className="size-9 aria-pressed:bg-rose-400/20 aria-pressed:text-rose-200"
        >
          <Laser size={17} aria-hidden="true" />
        </Control>
        <Control
          aria-label="Undo highlight"
          data-cursor-replay-target="pdf-undo"
          title="Undo the last highlight on this page"
          disabled={!tools.canUndo}
          onClick={tools.undo}
        >
          <Undo2 size={16} aria-hidden="true" />
        </Control>
        <Control
          aria-label="Clear page marks"
          data-cursor-replay-target="pdf-clear"
          title="Clear this page's highlights and pointer"
          disabled={!tools.canClear}
          onClick={tools.clear}
        >
          <Eraser size={16} aria-hidden="true" />
        </Control>
      </div>
    </div>
  );
}
