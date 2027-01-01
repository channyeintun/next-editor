import { sha256Hex } from "../shared/sha256Hex";
import { isPdfDocument } from "../core/src/pdf";
import { pdfObjectId, publishedScriptObjectPath } from "./plans/publishedScripts";
import { isPrivateBook, privateBookPath } from "./plans/privateBooks";
import { selectedBook } from "./localBook";
import { sharedPdfByteLimit, type StudioPdf, type SharedPdf } from "./pdf";
import { isPdfCue, pdfFrames } from "./pdfCues";
import type { PdfDocument, PdfView } from "../core/src/pdf";
import type { LessonScript } from "./script/schema";
import type { StudioPlan } from "./plan";
import type { Recording } from "../core/src/types";
import { recordedPdf } from "../core/src/machine/pdfTrack";
import { firstValueDifference } from "./valueDifference";

function unpack(pin: Extract<StudioPdf, { base64: string }>): PdfDocument {
  return { name: pin.name, bytes: Uint8Array.from(atob(pin.base64), (c) => c.charCodeAt(0)) };
}

// A course can prepare the same book twice per lesson (narration and render).
// Keep just the last verified source for excerpts. Whole documents are handed
// to the recorder, so they always get their own bytes and recording size check.
let sharedBook: { sha256: string; bytes: Uint8Array; etag: string | null } | undefined;

async function fetchPrivateBook(pin: SharedPdf, etag?: string | null) {
  if (!pin.pages) throw new Error(`Private PDF ${pin.asset} requires a page range.`);
  const response = await fetch(privateBookPath(pin.sha256), {
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    headers: etag ? { "If-None-Match": etag } : undefined,
  });
  if (response.status === 401 || response.status === 403 || response.status === 404) {
    if (sharedBook && isPrivateBook(sharedBook.sha256)) sharedBook = undefined;
    throw new Error(
      response.status === 401
        ? `Sign in to Studio to read ${pin.asset}.`
        : `This account does not have access to ${pin.asset}. Sign in with an account that has this book.`,
    );
  }
  return response;
}

async function fetchPdf(pin: SharedPdf): Promise<PdfDocument> {
  const cached = pin.pages && sharedBook?.sha256 === pin.sha256 ? sharedBook : undefined;
  const restricted = isPrivateBook(pin.sha256);
  if (cached && !restricted) return { name: pin.asset, bytes: cached.bytes };
  // The Worker checks access on every private read, including conditional requests.
  const response = restricted
    ? await fetchPrivateBook(pin, cached?.etag)
    : await fetch(publishedScriptObjectPath(pdfObjectId(pin.sha256)), { redirect: "error" });
  if (response.status === 304 && cached?.etag && sharedBook === cached)
    return { name: pin.asset, bytes: cached.bytes };
  if (!response.ok)
    throw new Error(`Cannot load shared PDF ${pin.asset} (HTTP ${response.status})`);
  const limit = sharedPdfByteLimit(pin);
  if (Number(response.headers.get("content-length")) > limit)
    throw new Error(`Shared PDF exceeds ${limit / 1024 / 1024} MiB: ${pin.asset}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const source = { name: pin.asset, bytes };
  if (!isPdfDocument(source, limit) || (await sha256Hex(bytes)) !== pin.sha256)
    throw new Error(`Invalid PDF or digest mismatch: ${pin.asset}`);
  if (pin.pages) sharedBook = { sha256: pin.sha256, bytes, etag: response.headers.get("etag") };
  return source;
}

/** Validate and extract the actual worksheet before any paid synthesis starts. */
export function prepareScriptPdf(script: LessonScript) {
  if (!script.lesson.pdf) return undefined;
  return preparePdf({
    lesson: script.lesson,
    pdf: script.lesson.pdf,
    actions: script.scenes.flatMap((scene) => scene.actions ?? []),
  });
}

export async function preparePdf(plan: {
  lesson: { slug: string };
  pdf?: StudioPdf;
  actions: readonly { type: string; page?: number }[];
}) {
  const pin = plan.pdf;
  if (!pin) return;
  const source: PdfDocument =
    "local" in pin ? selectedBook(pin) : "asset" in pin ? await fetchPdf(pin) : unpack(pin);
  const { loadPdf } = await import("../components/pdf/loadPdf");
  const task = loadPdf(source);
  try {
    const pdf = await task.promise;
    const range = "pages" in pin ? pin.pages : undefined;
    if (range && range[1] > pdf.numPages)
      throw new Error(`PDF range ends past page ${pdf.numPages} of ${source.name}`);
    const total = range ? range[1] - range[0] + 1 : pdf.numPages;
    for (const action of plan.actions) {
      if (action.type === "pdf.show" && (action.page === undefined || action.page > total)) {
        throw new Error(`PDF page ${action.page} exceeds ${total} pages in ${source.name}`);
      }
    }
    if (!range) return source;
    // PDF.js uses inclusive, zero-based ranges. The action and worksheet are both one-based.
    const bytes = await pdf.extractPages([
      { document: null, includePages: [[range[0] - 1, range[1] - 1]] },
    ]);
    const excerpt: PdfDocument = {
      name: plan.lesson.slug + ".pdf",
      bytes,
      ...("sha256" in pin ? { excerpt: { sha256: pin.sha256, pages: range } } : {}),
    };
    if (!isPdfDocument(excerpt)) throw new Error(`Cannot extract pages from ${source.name}`);
    return excerpt;
  } finally {
    await task.destroy();
  }
}

export function pdfMatchesPlan(plan: StudioPlan, recording: Recording, prepared?: PdfDocument) {
  if (!plan.pdf) return false;
  const document = "base64" in plan.pdf ? unpack(plan.pdf) : prepared;
  if (!document) return false;
  const events = recording.pdfEvents ?? [];
  let previous: PdfView | undefined;
  let index = 0;
  // The bytes are pinned once. Compare the resolved document once per
  // source, even when a stroke records many positions over a large excerpt.
  let checked: PdfDocument | undefined;
  for (const action of plan.actions) {
    if (!isPdfCue(action)) continue;
    for (const frame of pdfFrames(previous, action)) {
      const state = recordedPdf(events, index++);
      if (!state) return false;
      const { document: recorded, ...view } = state;
      if (checked !== recorded && firstValueDifference(document, recorded)) return false;
      checked = recorded;
      if (firstValueDifference(frame, view)) return false;
      previous = frame;
    }
  }
  return index === events.length;
}
