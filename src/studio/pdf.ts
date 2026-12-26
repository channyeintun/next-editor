import * as z from "zod";
import { PDF_BYTE_LIMIT, PDF_FIT } from "../core/src/pdf";

export const studioPdfSchema = z.strictObject({
  name: z.string().min(1).max(255),
  base64: z
    .base64()
    .startsWith("JVBERi0")
    .max(Math.ceil(PDF_BYTE_LIMIT / 3) * 4),
});

export const pdfActionFields = {
  "pdf.show": {
    page: z.number().int().positive(),
    zoom: z.number().min(1).max(4).default(PDF_FIT.zoom),
    x: z.number().min(0).max(1).default(PDF_FIT.x),
    y: z.number().min(0).max(1).default(PDF_FIT.y),
  },
  "pdf.close": {},
};

export function usesPdf(actions: readonly { type: string }[]) {
  return actions.some((action) => action.type === "pdf.show" || action.type === "pdf.close");
}
