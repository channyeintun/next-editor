/** Recorded positions are fractions of the whole painted sheet, before pan or zoom. */
export const PDF_SHEET_TARGET = "pdf-sheet";

/** A take embeds each newly opened document once. Never dereference a URL from a recording. */
export interface PdfDocument {
  name: string;
  bytes: Uint8Array;
  /** Stable content address and inclusive range for extracts with generated PDF metadata. */
  excerpt?: { sha256: string; pages: [number, number] };
}

/** Fractions of the full displayed page, measured from the top left before pan or zoom. */
export interface PdfPoint {
  x: number;
  y: number;
}

export interface PdfHighlight extends PdfPoint {
  page: number;
  width: number;
  height: number;
  /** A wrapped text selection has one rectangle per line and one undo step. */
  partOfPrevious?: true;
}

export interface PdfView {
  isOpen: boolean;
  /** One-based page, magnification relative to fit, and normalized pan in the overflow. */
  page: number;
  zoom: number;
  x: number;
  y: number;
  /** The pointer belongs to the current page. Highlights stay with their own pages. */
  point?: PdfPoint;
  highlights?: PdfHighlight[];
}

export interface PdfState extends PdfView {
  document: PdfDocument;
}

export interface PdfRecordingEvent extends PdfView {
  timestamp: number;
  /** Index of the event that introduced this document. Cuts retime in place, retakes truncate. */
  sourceIndex: number;
  document?: PdfDocument;
  /** Direct index of the unchanged highlights snapshot, to avoid copying it per pointer sample. */
  highlightsIndex?: number;
}

export interface PdfChanged {
  type: "PDF_VIEW";
  state: PdfState;
}

export const PDF_BYTE_LIMIT = 16 * 1024 * 1024;
export const PDF_HIGHLIGHT_LIMIT = 256;
export const PDF_FIT = { zoom: 1, x: 0.5, y: 0.5 } as const;

export function isPdfDocument(
  value: PdfDocument | undefined,
  byteLimit = PDF_BYTE_LIMIT,
): value is PdfDocument {
  return (
    !!value &&
    typeof value.name === "string" &&
    value.name.length <= 255 &&
    value.bytes instanceof Uint8Array &&
    value.bytes.length <= byteLimit &&
    new TextDecoder().decode(value.bytes.subarray(0, 1024)).includes("%PDF-")
  );
}

const fraction = (n: number) => Number.isFinite(n) && n >= 0 && n <= 1;
const pageNumber = (n: number) => Number.isSafeInteger(n) && n >= 1;

export function isPdfPoint(point: PdfPoint): boolean {
  return !!point && fraction(point.x) && fraction(point.y);
}

export function isPdfHighlight(mark: PdfHighlight): boolean {
  return (
    isPdfPoint(mark) &&
    pageNumber(mark.page) &&
    Number.isFinite(mark.width) &&
    mark.width > 0 &&
    mark.x + mark.width <= 1 &&
    Number.isFinite(mark.height) &&
    mark.height > 0 &&
    mark.y + mark.height <= 1 &&
    (mark.partOfPrevious === undefined || mark.partOfPrevious === true)
  );
}

function isPdfHighlights(marks: PdfHighlight[]): boolean {
  if (!Array.isArray(marks) || marks.length > PDF_HIGHLIGHT_LIMIT) return false;
  for (const [i, mark] of marks.entries()) {
    if (!isPdfHighlight(mark) || (mark.partOfPrevious && marks[i - 1]?.page !== mark.page))
      return false;
  }
  return true;
}

export function isPdfView(view: PdfView): boolean {
  return (
    isPdfPoint(view) &&
    typeof view.isOpen === "boolean" &&
    pageNumber(view.page) &&
    Number.isFinite(view.zoom) &&
    view.zoom >= 1 &&
    view.zoom <= 4 &&
    (view.point === undefined || isPdfPoint(view.point)) &&
    (view.highlights === undefined || isPdfHighlights(view.highlights))
  );
}
