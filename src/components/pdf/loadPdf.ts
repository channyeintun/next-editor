import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { PdfDocument } from "../../core/src/pdf";

export { TextLayer } from "pdfjs-dist";

GlobalWorkerOptions.workerSrc = workerUrl;

export function loadPdf(document: PdfDocument) {
  // PDF.js transfers its buffer to the worker. The original belongs to the take.
  return getDocument({ data: document.bytes.slice(), maxImageSize: 24_000_000 });
}
