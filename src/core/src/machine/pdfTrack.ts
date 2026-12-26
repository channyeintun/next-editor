import { isPdfDocument, isPdfView, type PdfRecordingEvent, type PdfState } from "../pdf";
import { findTimedEventIndexAtOrBefore } from "../utils/timedIndex";
import { getRecordingTimestamp } from "./recordingSession";
import { resolveBoundedReplayTime } from "./replayStep";
import { isReplayResync } from "./replayState/cursor";
import type { EditorActionArgs, EditorContextUpdate } from "./types";

function append(events: PdfRecordingEvent[], state: PdfState, timestamp: number) {
  const { document, page, zoom, x, y, isOpen } = state;
  const previous = events.at(-1);
  const reuse = previous && events[previous.sourceIndex].document === document;
  events.push({
    timestamp,
    page,
    zoom,
    x,
    y,
    isOpen,
    ...(reuse ? { sourceIndex: previous.sourceIndex } : { sourceIndex: events.length, document }),
  });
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
    !isPdfView(view) ||
    !Number.isInteger(view.sourceIndex) ||
    view.sourceIndex < 0 ||
    view.sourceIndex > index
  )
    return null;
  const document = events[view.sourceIndex]?.document;
  if (!isPdfDocument(document)) return null;
  const { page, zoom, x, y, isOpen } = view;
  return { document, page, zoom, x, y, isOpen };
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
