import { it, expect } from "vite-plus/test";
import { createRecording } from "../core/src/machine/testing/takeFixtures";
import { recordedPdf } from "../core/src/machine/pdfTrack";
import { PDF_FIT, type PdfDocument } from "../core/src/pdf";
import { decompressBinaryToRecording, encodeRecordingToStream } from "./recordingCodec";

it("round trips the embedded PDF, lesson excerpt and page references through SCR3", async () => {
  const doc: PdfDocument = {
    name: "lesson.pdf",
    bytes: new Uint8Array(new TextEncoder().encode("%PDF-1.7")),
    excerpt: { sha256: "a".repeat(64), pages: [49, 51] },
  };
  const view = { ...PDF_FIT, page: 1, sourceIndex: 0, timestamp: 0, isOpen: true };
  const line = { page: 1, x: 0.15, y: 0.4, width: 0.55, height: 0.02 };
  const highlights = [line, { ...line, y: 0.43, partOfPrevious: true as const }];
  const point = { x: 0.22, y: 0.42 };
  const events = [
    { ...view, document: doc, highlights },
    { ...view, timestamp: 150, point, highlightsIndex: 0 },
    { ...view, page: 2, timestamp: 300, zoom: 2, highlightsIndex: 0 },
  ];
  const bytes = await encodeRecordingToStream({ ...createRecording(), pdfEvents: events });
  const restored = (await decompressBinaryToRecording(bytes)).pdfEvents!;
  expect(restored).toEqual(events);
  expect(recordedPdf(restored, 1)).toMatchObject({ document: doc, highlights, point });
  expect(recordedPdf(restored, 2)?.point).toBeUndefined();
});
