import { it, expect } from "vite-plus/test";
import { createRecording } from "../core/src/machine/testing/takeFixtures";
import { PDF_FIT, type PdfDocument } from "../core/src/pdf";
import { decompressBinaryToRecording, encodeRecordingToStream } from "./recordingCodec";

it("round trips the embedded PDF, lesson excerpt and page references through SCR3", async () => {
  const doc: PdfDocument = {
    name: "lesson.pdf",
    bytes: new Uint8Array(new TextEncoder().encode("%PDF-1.7")),
    excerpt: { sha256: "a".repeat(64), pages: [49, 51] },
  };
  const view = { ...PDF_FIT, page: 1, sourceIndex: 0, timestamp: 0, isOpen: true };
  const events = [
    { ...view, document: doc },
    { ...view, page: 2, timestamp: 300, zoom: 2 },
  ];
  const bytes = await encodeRecordingToStream({ ...createRecording(), pdfEvents: events });
  expect((await decompressBinaryToRecording(bytes)).pdfEvents).toEqual(events);
});
