import {
  isPdfDocument,
  isPdfView,
  type PdfHighlight,
  type PdfRecordingEvent,
  type PdfState,
} from "../pdf";
import { findTimedEventIndexAtOrBefore } from "../utils/timedIndex";
import { getRecordingTimestamp } from "./recordingSession";
import { resolveBoundedReplayTime } from "./replayStep";
import { isReplayResync } from "./replayState/cursor";
import type { EditorActionArgs, EditorContextUpdate } from "./types";

function sameHighlights(marks: PdfHighlight[], previous?: PdfHighlight[]) {
  return (
    marks.length === previous?.length &&
    marks.every((mark, i) => {
      const other = previous[i];
      return (
        mark.page === other.page &&
        mark.x === other.x &&
        mark.y === other.y &&
        mark.width === other.width &&
        mark.height === other.height &&
        mark.partOfPrevious === other.partOfPrevious
      );
    })
  );
}

function append(events: PdfRecordingEvent[], state: PdfState, timestamp: number) {
  const { document, page, zoom, x, y, isOpen, point, highlights } = state;
  const previous = events.at(-1);
  const reuse = previous && events[previous.sourceIndex].document === document;
  const sample: PdfRecordingEvent = {
    timestamp,
    page,
    zoom,
    x,
    y,
    isOpen,
    ...(reuse ? { sourceIndex: previous.sourceIndex } : { sourceIndex: events.length, document }),
  };
  if (point) sample.point = { ...point };
  if (highlights) {
    const index = previous?.highlightsIndex ?? events.length - 1;
    if (reuse && highlights.length && sameHighlights(highlights, events[index].highlights)) {
      sample.highlightsIndex = index;
    } else sample.highlights = highlights.map((mark) => ({ ...mark }));
  }
  events.push(sample);
}

export function initialPdfEvents(state: PdfState | null): PdfRecordingEvent[] {
  const events: PdfRecordingEvent[] = [];
  if (state?.isOpen) append(events, state, 0);
  return events;
}

export function changePdf({ context, event }: EditorActionArgs): EditorContextUpdate {
  if (event.type !== "PDF_VIEW" || !isPdfView(event.state) || !isPdfDocument(event.state.document))
    return {};
  const { session } = context;
  if (session) append(session.pdfEvents, event.state, getRecordingTimestamp(session));
  return { pdf: event.state };
}

export function recordedPdf(events: PdfRecordingEvent[], index: number): PdfState | null {
  const view = events[index];
  if (
    !view ||
    !Number.isInteger(view.sourceIndex) ||
    view.sourceIndex < 0 ||
    view.sourceIndex > index
  )
    return null;
  const document = events[view.sourceIndex]?.document;
  if (!isPdfDocument(document)) return null;
  const { page, zoom, x, y, isOpen, point, highlightsIndex } = view;
  let highlights = view.highlights;
  if (highlightsIndex !== undefined) {
    if (
      highlights !== undefined ||
      !Number.isInteger(highlightsIndex) ||
      highlightsIndex < view.sourceIndex ||
      highlightsIndex >= index
    )
      return null;
    const snapshot = events[highlightsIndex];
    if (
      snapshot?.sourceIndex !== view.sourceIndex ||
      snapshot.highlightsIndex !== undefined ||
      !snapshot.highlights
    )
      return null;
    highlights = snapshot.highlights;
  }
  if (!isPdfView({ ...view, highlights })) return null;
  const state: PdfState = { document, page, zoom, x, y, isOpen };
  if (point) state.point = { ...point };
  if (highlights) state.highlights = highlights.map((mark) => ({ ...mark }));
  return state;
}

export function replayPdf({ context, event }: EditorActionArgs): EditorContextUpdate | void {
  const events = context.recording?.pdfEvents;
  if (!events?.length) return;
  const last = context.lastAppliedPdfEventIndex;
  const index = findTimedEventIndexAtOrBefore(
    events,
    resolveBoundedReplayTime(context, event),
    last,
  );
  if (index === last && !isReplayResync(event, last)) return;
  return { pdf: recordedPdf(events, index), lastAppliedPdfEventIndex: index };
}
