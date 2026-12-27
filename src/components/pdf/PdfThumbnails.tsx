import { useLayoutEffect, useRef, useState } from "react";
import { FileText } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { usePdfCanvas } from "./usePdfCanvas";

const rowPadding = 52;
const portraitBox = { width: 88, height: 116 };
const landscapeBox = { width: 102, height: 64 };

function Thumbnail({
  pdf,
  number,
  selected,
  box,
  go,
}: {
  pdf: PDFDocumentProxy;
  number: number;
  selected: boolean;
  box: typeof portraitBox;
  go: (page: number) => void;
}) {
  const { surface, visible, failed } = usePdfCanvas(pdf, number, box);
  return (
    <button
      type="button"
      aria-label={`Go to page ${number}`}
      aria-current={selected ? "page" : undefined}
      tabIndex={selected ? 0 : -1}
      onClick={() => go(number)}
      className="group flex w-full flex-col items-center justify-center gap-2.5 rounded-lg text-xs font-medium tabular-nums outline-offset-[-3px]"
      style={{ height: box.height + rowPadding }}
    >
      <div
        ref={surface}
        aria-hidden="true"
        className={`overflow-hidden rounded-[3px] bg-white/6 shadow-md transition-[opacity,box-shadow] ${
          selected
            ? "ring-2 ring-indigo-400 ring-offset-[3px] ring-offset-[#171a23]"
            : "opacity-70 group-hover:opacity-100 group-focus-visible:opacity-100"
        }`}
        style={visible ? undefined : box}
      />
      {failed && <FileText aria-hidden="true" size={18} className="absolute mb-6 text-slate-400" />}
      <span className={selected ? "text-indigo-300" : "text-slate-400 group-hover:text-white"}>
        {number}
      </span>
    </button>
  );
}

/** Only mount the visible rows and one neighbour on either side, even for long textbooks. */
export default function PdfThumbnails({
  pdf,
  page,
  portrait,
  go,
}: {
  pdf: PDFDocumentProxy;
  page: number;
  portrait: boolean;
  go: (page: number) => void;
}) {
  const rail = useRef<HTMLElement>(null);
  const box = portrait ? portraitBox : landscapeBox;
  const rowHeight = box.height + rowPadding;
  const [range, setRange] = useState({ start: 0, end: 0 });

  useLayoutEffect(() => {
    const node = rail.current!;
    const measure = () => {
      const { scrollTop, clientHeight } = node;
      const start = Math.max(0, Math.floor(scrollTop / rowHeight) - 1);
      const end = clientHeight
        ? Math.min(pdf.numPages, Math.ceil((scrollTop + clientHeight) / rowHeight) + 1)
        : start;
      setRange((old) => (old.start === start && old.end === end ? old : { start, end }));
    };
    const reveal = () => {
      const top = (page - 1) * rowHeight;
      if (top < node.scrollTop) node.scrollTop = top;
      else if (top + rowHeight > node.scrollTop + node.clientHeight)
        node.scrollTop = top + rowHeight - node.clientHeight;
      measure();
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(node);
    node.addEventListener("scroll", measure);
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", measure);
    };
  }, [page, rowHeight, pdf]);

  return (
    <nav
      ref={rail}
      aria-label="Page thumbnails"
      className="pdf-rail hidden w-36 shrink-0 overflow-x-hidden overflow-y-auto overscroll-contain border-r border-white/8 bg-[#151821] [scrollbar-color:#414654_transparent] scrollbar-thin @2xl:block"
    >
      <div style={{ height: pdf.numPages * rowHeight, paddingTop: range.start * rowHeight }}>
        {Array.from({ length: range.end - range.start }, (_, i) => {
          const number = range.start + i + 1;
          return (
            <Thumbnail
              key={number}
              pdf={pdf}
              number={number}
              selected={number === page}
              box={box}
              go={go}
            />
          );
        })}
      </div>
    </nav>
  );
}
