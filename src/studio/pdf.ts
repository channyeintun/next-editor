import * as z from "zod";
import { PDF_BYTE_LIMIT, PDF_FIT } from "../core/src/pdf";

const inlinePdfSchema = z.strictObject({
  name: z.string().min(1).max(255),
  base64: z
    .base64()
    .startsWith("JVBERi0")
    .max(Math.ceil(PDF_BYTE_LIMIT / 3) * 4),
});

const pageNumber = z.number().int().positive();

const fileName = z
  .string()
  .max(255)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.pdf$/);
const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
const range = z
  .tuple([pageNumber, pageNumber])
  .refine(([start, end]) => start <= end, "Reversed PDF page range");
const sharedPdfSchema = z.strictObject({ asset: fileName, sha256, pages: range.optional() });
// A file selected by the instructor. Only an excerpt may enter a recording.
const localPdfSchema = z.strictObject({ local: fileName, sha256, pages: range });
export type LocalPdf = z.infer<typeof localPdfSchema>;

export const studioPdfSchema = z.union([sharedPdfSchema, localPdfSchema, inlinePdfSchema]);
export type StudioPdf = z.infer<typeof studioPdfSchema>;
export type SharedPdf = z.infer<typeof sharedPdfSchema>;

/** A larger source is safe only when Studio extracts a range before recording. */
export function sharedPdfByteLimit(pin: SharedPdf) {
  return pin.pages ? 32 * 1024 * 1024 : PDF_BYTE_LIMIT;
}

export const pdfActionFields = {
  "pdf.show": {
    page: pageNumber,
    zoom: z.number().min(1).max(4).default(PDF_FIT.zoom),
    x: z.number().min(0).max(1).default(PDF_FIT.x),
    y: z.number().min(0).max(1).default(PDF_FIT.y),
  },
  "pdf.close": {},
};

export function usesPdf(actions: readonly { type: string }[]) {
  return actions.some((action) => action.type === "pdf.show" || action.type === "pdf.close");
}
