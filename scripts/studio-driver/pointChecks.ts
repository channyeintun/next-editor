import type { CursorTargetRect, CursorTargetSnapshot } from "../../src/core/src/cursor";
import type { PdfHighlight, PdfPoint } from "../../src/core/src/pdf";
import type { Recording } from "../../src/core/src/types";
import type { StudioRenderReport } from "../../src/studio/report";
import { recordedPdf } from "../../src/core/src/machine/pdfTrack";
import { findTimedEventIndexAtOrBefore } from "../../src/core/src/utils/timedIndex";
import { followReading, resolveTeachingArea } from "../../src/core/src/utils/teachingPointer";

export interface PointCheck {
  id: string;
  ms: number;
  target?: CursorTargetSnapshot;
  pdf?: { page: number; point?: PdfPoint; highlights: PdfHighlight[] };
}

// Receipts identify the gesture. Take the target from the saved track so a
// check works for an old lesson even if the script or the voice has changed.
export function pointChecks(
  { receipts }: Pick<StudioRenderReport, "receipts">,
  {
    cursorEvents: cursors = [],
    pdfEvents: pages = [],
    duration,
  }: Pick<Recording, "cursorEvents" | "pdfEvents" | "duration">,
): PointCheck[] {
  const checks: PointCheck[] = [];
  for (const [i, action] of receipts.entries()) {
    const { actionId: id, actionType: type, startedAtMs: start, endedAtMs: end } = action;
    if (
      action.status !== "ok" ||
      start === null ||
      end === null ||
      (!type.endsWith(".point") && type !== "pdf.highlight")
    )
      continue;
    const next = receipts[i + 1]?.startedAtMs ?? duration;
    // Land within the hold. A readUntil action ends at the next word,
    // so instead inspect its advancing edge partway through the phrase.
    const hold = end + Math.min(900, Math.max(0, (next - end) * 0.4));
    if (type === "pdf.point" || type === "pdf.highlight") {
      const view = recordedPdf(pages, findTimedEventIndexAtOrBefore(pages, hold, -1));
      const highlights = view?.highlights?.filter((h) => h.page === view.page) ?? [];
      if (!view?.isOpen || (type === "pdf.point" ? !view.point : !highlights.length))
        throw new Error(`${id} has no recorded PDF mark`);
      checks.push({ id, ms: hold, pdf: { page: view.page, point: view.point, highlights } });
      continue;
    }
    const middle = start + (end - start) * 0.66;
    const sweep = cursors[findTimedEventIndexAtOrBefore(cursors, middle, -1)];
    const reading = sweep?.timestamp >= start && sweep?.target?.reading;
    const ms = reading ? middle : hold;
    const cue = cursors[findTimedEventIndexAtOrBefore(cursors, ms, -1)];
    if (!cue?.visible || cue.pointing !== "rest" || !cue.target)
      throw new Error(`${id} has no recorded teaching point at ${Math.round(ms)} ms`);
    checks.push({ id, ms, target: cue.target });
  }
  return checks;
}

export interface PointFrame {
  tip?: CursorTargetRect;
  emphasis?: CursorTargetRect;
  surface?: CursorTargetRect;
  caption?: CursorTargetRect;
  reading: boolean;
  page?: number;
  highlights: CursorTargetRect[];
  width: number;
  height: number;
}

// Measure the visible player independently of the recording layout.
export function pointProblem(check: PointCheck, frame: PointFrame) {
  const { tip, emphasis, caption, surface } = frame;
  const { target, pdf } = check;
  if (!surface || !surface.width || !surface.height) return "surface unavailable";
  if (!tip) return "missing pointer or highlight";
  if (pdf) {
    if (frame.page !== pdf.page || frame.highlights.length !== pdf.highlights.length)
      return "wrong page or highlight count";
    // A repeated word on a neighbouring line can have the same size. Check
    // every retained stroke against the current, possibly zoomed, sheet.
    for (const [i, mark] of pdf.highlights.entries()) {
      const actual = frame.highlights[i];
      if (
        Math.abs(actual.left - (surface.left + mark.x * surface.width)) > 2 ||
        Math.abs(actual.top - (surface.top + mark.y * surface.height)) > 2 ||
        Math.abs(actual.width - mark.width * surface.width) > 2 ||
        Math.abs(actual.height - mark.height * surface.height) > 2
      )
        return "PDF highlight has moved off the recorded passage";
    }
  }
  if (!!target?.reading !== frame.reading) return "wrong reading gesture";
  const x = tip.left + tip.width / 2,
    y = tip.top + tip.height / 2;
  if (
    x < surface.left - 2 ||
    x > surface.left + surface.width + 2 ||
    y < surface.top - 2 ||
    y > surface.top + surface.height + 2
  )
    return "outside the surface";
  const subject = emphasis?.width ? emphasis : tip;
  const { left, top, width, height } = subject;
  if (left < -2 || top < -2 || left + width > frame.width + 2 || top + height > frame.height + 2)
    return "clipped subject";
  if (
    caption &&
    left + width > caption.left &&
    left < caption.left + caption.width &&
    top + height > caption.top &&
    top < caption.top + caption.height
  )
    return "caption covers the subject";
  const expected = pdf?.point
    ? {
        x: surface.left + pdf.point.x * surface.width,
        y: surface.top + pdf.point.y * surface.height,
      }
    : target?.focusArea
      ? followReading(resolveTeachingArea(surface, target.focusArea), target.reading)
      : null;
  if (expected && Math.hypot(x - expected.x, y - expected.y) > 3)
    return "pointer has left the recorded target";
  if ((target?.focusArea || target?.reading) && !emphasis?.width) return "missing emphasis";
  return null;
}
