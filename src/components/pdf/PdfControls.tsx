import type { ComponentProps } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FolderOpen,
  Maximize2,
  Minimize2,
  Minus,
  PanelLeft,
  Plus,
  Scan,
  X,
} from "lucide-react";
import type { PdfDocument } from "../../core/src/pdf";
import HoverRing from "../hoverRing/HoverRing";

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
      className={`inline-flex shrink-0 touch-manipulation items-center justify-center gap-2 rounded-lg text-xs font-medium text-slate-300 transition-colors enabled:hover:bg-white/10 enabled:hover:text-white disabled:opacity-30 ${className}`}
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
}: {
  source: PdfDocument;
  total?: number;
  pick?: () => void;
  expanded: boolean;
  toggleExpanded: () => void;
  close: () => void;
}) {
  return (
    <header className="pdf-header flex shrink-0 items-center gap-1 border-b border-white/10 bg-[#191c25] p-2 @lg:gap-2 @lg:px-4 @lg:py-3">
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
        <p className="truncate text-[11px] leading-4 text-slate-400 @lg:text-xs">
          {total ? `${total} ${total === 1 ? "page" : "pages"}` : "PDF document"}
          {pick && <span className="hidden @2xl:inline"> · Recordings include the whole PDF</span>}
        </p>
      </div>
      {pick && (
        <Control
          aria-label="Choose another PDF"
          onClick={pick}
          className="size-9 @2xl:w-auto @2xl:px-3"
        >
          <FolderOpen size={16} aria-hidden="true" />
          <span className="hidden @2xl:inline">Replace</span>
        </Control>
      )}
      <Control
        aria-label="Download PDF"
        onClick={() => download(source)}
        className="size-9 @lg:w-auto @lg:border @lg:border-white/10 @lg:bg-white/6 @lg:px-3"
      >
        <Download size={16} aria-hidden="true" />
        <span className="hidden @lg:inline">Download</span>
      </Control>
      <span className="mx-1 hidden h-5 w-px bg-white/12 @lg:block" />
      <Control
        aria-label="Maximize PDF"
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
      <Control aria-label="Close PDF" title="Close PDF (Esc)" onClick={close}>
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
  thumbnails,
  toggleThumbnails,
}: {
  page: number;
  total?: number;
  zoom: number;
  go: (page: number) => void;
  zoomBy: (direction: number) => void;
  fit: () => void;
  thumbnails: boolean;
  toggleThumbnails: () => void;
}) {
  return (
    <div
      role="group"
      aria-label="PDF controls"
      className="pdf-toolbar flex shrink-0 items-center self-center rounded-2xl border border-white/12 bg-[#191c25] p-1 text-[13px] tabular-nums shadow-[0_6px_18px_-6px_rgba(0,0,0,0.55)] @md:gap-1 @md:px-2"
    >
      {total && total > 1 && (
        <div className="pdf-toggle hidden items-center @2xl:flex">
          <Control
            aria-label="Page thumbnails"
            aria-pressed={thumbnails}
            title={thumbnails ? "Hide thumbnails" : "Show thumbnails"}
            onClick={toggleThumbnails}
            className="size-9 aria-pressed:bg-indigo-400/15 aria-pressed:text-indigo-300"
          >
            <PanelLeft size={17} aria-hidden="true" />
          </Control>
          <span className="ml-3 mr-1 h-5 w-px bg-white/12" />
        </div>
      )}
      <Control
        aria-label="Previous page"
        title={zoom > 1 ? "Previous page (Page Up)" : "Previous page (←)"}
        disabled={!total || page <= 1}
        onClick={() => go(page - 1)}
      >
        <ChevronLeft size={18} aria-hidden="true" />
      </Control>
      <input
        key={page}
        aria-label="Page number"
        type="number"
        inputMode="numeric"
        autoComplete="off"
        className="h-7 w-10 rounded-md border border-white/12 bg-black/25 text-center font-medium text-white [appearance:textfield] focus:border-indigo-400 @md:w-12 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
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
        title={zoom > 1 ? "Next page (Page Down)" : "Next page (→)"}
        disabled={!total || page >= total}
        onClick={() => go(page + 1)}
      >
        <ChevronRight size={18} aria-hidden="true" />
      </Control>
      <span className="mx-1 h-5 w-px bg-white/12" />
      <Control
        aria-label="Zoom out"
        title="Zoom out (−)"
        disabled={!total || zoom <= 1}
        onClick={() => zoomBy(-1)}
      >
        <Minus size={16} aria-hidden="true" />
      </Control>
      <span className="w-11 text-center font-medium">{Math.round(zoom * 100)}%</span>
      <Control
        aria-label="Zoom in"
        title="Zoom in (+)"
        disabled={!total || zoom >= 4}
        onClick={() => zoomBy(1)}
      >
        <Plus size={16} aria-hidden="true" />
      </Control>
      <span className="mx-1 h-5 w-px bg-white/12" />
      <Control aria-label="Fit page" title="Fit page (0)" disabled={!total} onClick={fit}>
        <Scan size={17} aria-hidden="true" />
      </Control>
    </div>
  );
}
