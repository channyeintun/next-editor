import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { createActor } from "xstate";
import { PDF_FIT, type PdfState } from "../pdf";
import { recordedPdf } from "./pdfTrack";
import { createRecording, pinClocks, startTake, takeMachine } from "./testing/takeFixtures";

const book: PdfState = {
  document: { name: "book.pdf", bytes: new Uint8Array(new TextEncoder().encode("%PDF-1.7")) },
  page: 1,
  isOpen: true,
  ...PDF_FIT,
};
const pageTwo = { ...book, page: 2, x: 0.25, zoom: 2 };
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
});
