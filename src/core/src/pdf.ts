/** A take embeds each newly opened document once. Never dereference a URL from a recording. */
export interface PdfDocument {
  name: string;
  bytes: Uint8Array;
  /** Stable content address and inclusive range for extracts with generated PDF metadata. */
  excerpt?: { sha256: string; pages: [number, number] };
}

export interface PdfView {
  isOpen: boolean;
  /** One-based page, magnification relative to fit, and normalized pan in the overflow. */
  page: number;
  zoom: number;
  x: number;
  y: number;
}

export interface PdfState extends PdfView {
  document: PdfDocument;
}

export interface PdfRecordingEvent extends PdfView {
  timestamp: number;
  /** Index of the event that introduced this document. Cuts retime in place, retakes truncate. */
  sourceIndex: number;
  document?: PdfDocument;
}

export interface PdfChanged {
  type: "PDF_VIEW";
  state: PdfState;
}

export const PDF_BYTE_LIMIT = 16 * 1024 * 1024;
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

export function isPdfView(view: PdfView): boolean {
  return (
    !!view &&
    typeof view.isOpen === "boolean" &&
    Number.isSafeInteger(view.page) &&
    view.page >= 1 &&
    Number.isFinite(view.zoom) &&
    view.zoom >= 1 &&
    view.zoom <= 4 &&
    [view.x, view.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
  );
}
