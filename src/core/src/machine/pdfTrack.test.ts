import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { createActor } from "xstate";
import { PDF_FIT, PDF_HIGHLIGHT_LIMIT, type PdfState } from "../pdf";
import { applyRecordingEdit } from "../recordingEdit";
import { initialPdfEvents, recordedPdf } from "./pdfTrack";
import { createRecording, pinClocks, startTake, takeMachine } from "./testing/takeFixtures";

const book: PdfState = {
  document: { name: "book.pdf", bytes: new Uint8Array(new TextEncoder().encode("%PDF-1.7")) },
  page: 1,
  isOpen: true,
  ...PDF_FIT,
};
const pageTwo = { ...book, page: 2, x: 0.25, zoom: 2 };
const line = { page: 1, x: 0.1, y: 0.2, width: 0.4, height: 0.025 };
const highlighted = {
  ...book,
  highlights: [line, { ...line, y: 0.23, partOfPrevious: true as const }],
};
describe("PDF recording track", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it("seeds an open book, timestamps changes at the paused clock and embeds each new document once", () => {
    const { advance } = pinClocks();
    const actor = createActor(takeMachine, { input: { editorRef: { current: null } } }).start();
    actor.send({ type: "PDF_VIEW", state: book });
    actor.send({ type: "START_RECORDING" });
    advance(100);
    actor.send({ type: "PAUSE_RECORDING" });
    advance(500);
    actor.send({ type: "PDF_VIEW", state: pageTwo });
    actor.send({ type: "RESUME_RECORDING" });
    advance(200);
    actor.send({
      type: "PDF_VIEW",
      state: { ...book, document: { ...book.document, name: "other.pdf" } },
    });
    const events = actor.getSnapshot().context.session!.pdfEvents;
    expect(events.map((e) => [e.timestamp, e.sourceIndex, e.document?.name])).toEqual([
      [0, 0, "book.pdf"],
      [100, 0, undefined],
      [300, 2, "other.pdf"],
    ]);
    expect(recordedPdf(events, 1)).toEqual(pageTwo);
    actor.stop();
  });
  it("restores the exact viewport across forward and backward seeks, before open and after close", async () => {
    const { advance } = pinClocks();
    const actor = startTake(undefined, { editorRef: { current: null } });
    const pdf = () => actor.getSnapshot().context.pdf;
    for (const state of [book, pageTwo, { ...pageTwo, isOpen: false }]) {
      advance(1000);
      actor.send({ type: "PDF_VIEW", state });
    }
    advance(500);
    actor.send({ type: "STOP_RECORDING" });
    await vi.waitFor(() => expect(actor.getSnapshot().matches("playback")).toBe(true));
    expect(actor.getSnapshot().context.recording?.tracks?.some((t) => t.kind === "pdf")).toBe(true);
    for (const [time, expected] of [
      [2300, pageTwo],
      [3100, { ...pageTwo, isOpen: false }],
      [1000, book],
      [0, null],
      [2000, pageTwo],
    ] as const) {
      actor.send({ type: "SEEK", time });
      expect(pdf()).toEqual(expected);
    }
    actor.send({ type: "LOAD_RECORDING", recording: createRecording() });
    await vi.waitFor(() => expect(pdf()).toBeNull());
    actor.stop();
  });
  it("drops future events on retake", () => {
    const { advance } = pinClocks();
    const actor = startTake(undefined, { editorRef: { current: null } });
    advance(3000);
    actor.send({ type: "PDF_VIEW", state: book });
    advance(3000);
    actor.send({ type: "RETAKE_RECORDING" });
    expect(actor.getSnapshot().context.session?.pdfEvents).toEqual([]);
    expect(actor.getSnapshot().context.pdf).toBeNull();
    actor.stop();
  });

  it("reuses a single snapshot across pointer samples, seeks, cuts and retakes", () => {
    const { advance } = pinClocks();
    const actor = startTake(undefined, { editorRef: { current: null } });
    const show = (state: PdfState) => {
      advance(100);
      actor.send({ type: "PDF_VIEW", state });
    };
    show(book);
    show(highlighted);
    show({ ...highlighted, point: { x: 0, y: 0 } });
    const destination = { ...highlighted, point: { x: 1, y: 1 } };
    show(destination);
    actor.send({ type: "PAUSE_RECORDING" });
    actor.send({ type: "RESUME_RECORDING" });
    show({ ...highlighted, highlights: [] });
    actor.send({ type: "RETAKE_RECORDING" });
    expect(actor.getSnapshot().context.pdf).toEqual(destination);
    actor.send({ type: "RESUME_RECORDING" });
    show({ ...pageTwo, highlights: highlighted.highlights });
    show({ ...pageTwo, highlights: [] });
    show({ ...highlighted, document: { ...book.document, name: "new.pdf" } });
    const pdfEvents = actor.getSnapshot().context.session!.pdfEvents;
    expect(pdfEvents.map((event) => event.highlightsIndex)).toEqual([
      undefined,
      undefined,
      1,
      1,
      1,
      undefined,
      undefined,
    ]);
    expect(pdfEvents[3].highlights).toBeUndefined();
    const edited = applyRecordingEdit(
      { ...createRecording(), pdfEvents },
      { cuts: [{ start: 150, end: 320 }], mutes: [] },
    ).pdfEvents!;
    expect(recordedPdf(edited, 5)).toEqual({ ...pageTwo, highlights: [] });
    expect(recordedPdf(edited, 3)).toEqual(destination);
    expect(recordedPdf(edited, 4)).toEqual({ ...pageTwo, highlights: highlighted.highlights });
    expect(recordedPdf(edited, 6)?.document.name).toBe("new.pdf");
    actor.stop();
  });

  it("isolates recorded annotations from both authored and replayed views", () => {
    const state = { ...book, highlights: [{ ...line }], point: { x: 0.1, y: 0.2 } };
    const events = initialPdfEvents(state);
    state.highlights[0].x = 0;
    state.point.x = 0;
    const replay = recordedPdf(events, 0)!;
    replay.highlights![0].y = 0;
    replay.point!.y = 0;
    expect(recordedPdf(events, 0)).toEqual({
      ...book,
      highlights: [line],
      point: { x: 0.1, y: 0.2 },
    });
  });

  it("rejects invalid points, oversized or malformed selections and invalid snapshot references", () => {
    const [seed] = initialPdfEvents(highlighted);
    const next = { ...PDF_FIT, page: 1, isOpen: true, sourceIndex: 0, timestamp: 100 };
    const pointer = { ...next, highlightsIndex: 0, point: { x: 0, y: 1 } };
    for (const patch of [
      { point: { x: -1, y: 0 } },
      { point: { x: 0, y: NaN } },
      { highlights: Array.from({ length: PDF_HIGHLIGHT_LIMIT + 1 }, () => line) },
      { highlights: [{ ...line, width: 0 }] },
      { highlights: [{ ...line, y: 1 }] },
      { highlights: [{ ...line, page: 0 }] },
      { highlights: [line, { ...line, page: 2, partOfPrevious: true as const }] },
      { highlightsIndex: 0, highlights: [line] },
      { highlightsIndex: 0, document: book.document, sourceIndex: 2 },
      { highlightsIndex: 1 },
      { highlightsIndex: 2 },
      { highlightsIndex: -1 },
    ]) {
      expect(recordedPdf([seed, pointer, { ...next, ...patch }], 2)).toBeNull();
    }
  });
});
