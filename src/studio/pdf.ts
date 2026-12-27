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

const sharedPdfSchema = z.strictObject({
  asset: z
    .string()
    .max(255)
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.pdf$/),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  pages: z
    .tuple([pageNumber, pageNumber])
    .refine(([start, end]) => start <= end, "Reversed PDF page range")
    .optional(),
});

export const studioPdfSchema = z.union([sharedPdfSchema, inlinePdfSchema]);
export type StudioPdf = z.infer<typeof studioPdfSchema>;
export type SharedPdf = z.infer<typeof sharedPdfSchema>;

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
