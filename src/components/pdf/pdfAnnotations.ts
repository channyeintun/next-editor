import {
  PDF_SHEET_TARGET,
  type PdfHighlight,
  type PdfPoint,
  type PdfView,
} from "../../core/src/pdf";
import { clampPan, type PdfSize } from "./pdfViewport";

export { PDF_SHEET_TARGET };

/** Keep the replay arrow over controls, but avoid a second pointer on the page. */
export function hasPdfPointer(view: PdfView | null, target?: string) {
  return view?.isOpen && view.point && target === PDF_SHEET_TARGET;
}

export function sheetPoint(sheet: DOMRect, clientX: number, clientY: number): PdfPoint {
  return {
    x: clampPan((clientX - sheet.left) / sheet.width),
    y: clampPan((clientY - sheet.top) / sheet.height),
  };
}

export function areaHighlight(page: number, from: PdfPoint, to: PdfPoint, size: PdfSize) {
  const x = Math.min(from.x, to.x);
  const width = Math.abs(to.x - from.x);
  if (width * size.width < 3) return;
  // A horizontal stroke should mark a line even when both ends have exactly the same y.
  const halfHeight = Math.max(5 / size.height, Math.abs(to.y - from.y) / 2);
  const center = (from.y + to.y) / 2;
  const y = clampPan(center - halfHeight);
  const height = clampPan(center + halfHeight) - y;
  return { page, x, y, width, height };
}

export function textHighlights(page: number, sheet: DOMRect, rects: DOMRectList) {
  const marks: PdfHighlight[] = [];
  for (const rect of rects) {
    const { x, y } = sheetPoint(sheet, rect.left, rect.top);
    const end = sheetPoint(sheet, rect.right, rect.bottom);
    if (end.x <= x || end.y <= y) continue;
    const height = end.y - y;
    const last = marks.at(-1);
    // Ranges can include both a span and its text, or split one line by font.
    // Combine adjacent fragments without bridging columns or the next line.
    if (
      last &&
      Math.min(last.y + last.height, end.y) - Math.max(last.y, y) >=
        Math.max(last.height, height) * 0.6 &&
      Math.max(last.x, x) - Math.min(last.x + last.width, end.x) <= 2 / sheet.width
    ) {
      const left = Math.min(last.x, x);
      const top = Math.min(last.y, y);
      last.width = Math.max(last.x + last.width, end.x) - left;
      last.height = Math.max(last.y + last.height, end.y) - top;
      last.x = left;
      last.y = top;
    } else {
      marks.push({ page, x, y, width: end.x - x, height, ...(last && { partOfPrevious: true }) });
    }
  }
  return marks;
}

export function undoHighlight(marks: PdfHighlight[], page: number) {
  const end = marks.findLastIndex((mark) => mark.page === page);
  if (end === -1) return marks;
  let start = end;
  while (start > 0 && marks[start].partOfPrevious) start--;
  return [...marks.slice(0, start), ...marks.slice(end + 1)];
}
