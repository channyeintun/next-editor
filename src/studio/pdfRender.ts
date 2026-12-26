import type * as z from "zod";
import type { studioPdfSchema } from "./pdf";
import type { PdfDocument } from "../core/src/pdf";
import type { StudioPlan } from "./plan";
import type { Recording } from "../core/src/types";
import { recordedPdf } from "../core/src/machine/pdfTrack";
import { firstValueDifference } from "./valueDifference";

function unpack(pin: z.infer<typeof studioPdfSchema>): PdfDocument {
  return { name: pin.name, bytes: Uint8Array.from(atob(pin.base64), (c) => c.charCodeAt(0)) };
}

export async function preparePdf(plan: StudioPlan) {
  if (!plan.pdf) return;
  const source = unpack(plan.pdf);
  const { loadPdf } = await import("../components/pdf/loadPdf");
  const task = loadPdf(source);
  try {
    const pdf = await task.promise;
    for (const action of plan.actions) {
      if (action.type === "pdf.show" && action.page > pdf.numPages) {
        throw new Error(`PDF page ${action.page} exceeds ${pdf.numPages} pages in ${source.name}`);
      }
    }
    return source;
  } finally {
    await task.destroy();
  }
}

export function pdfMatchesPlan(plan: StudioPlan, recording: Recording) {
  if (!plan.pdf) return false;
  const document = unpack(plan.pdf);
  const events = recording.pdfEvents ?? [];
  let previous = { page: 1, zoom: 1, x: 0.5, y: 0.5, isOpen: false };
  let index = 0;
  for (const action of plan.actions) {
    if (action.type === "pdf.show") {
      const { page, zoom, x, y } = action;
      previous = { page, zoom, x, y, isOpen: true };
    } else if (action.type === "pdf.close") previous = { ...previous, isOpen: false };
    else continue;
    const state = recordedPdf(events, index++);
    if (!state || firstValueDifference({ ...previous, document }, state)) return false;
  }
  return index === events.length;
}
