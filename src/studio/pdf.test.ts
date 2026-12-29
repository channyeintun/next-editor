import { expect, it } from "vite-plus/test";
import { createRecording } from "../core/src/machine/testing/takeFixtures";
import { PDF_FIT } from "../core/src/pdf";
import { parseLessonScript } from "./script/schema";
import { compileWithEstimatedNarration, estimateByCharacters } from "./script/estimatedCompile";
import { pdfMatchesPlan } from "./pdfRender";

const source = {
  schemaVersion: 1,
  lesson: {
    slug: "worksheet",
    title: "Exercise",
    locale: "my-MM",
    workspace: {
      lessonType: "python",
      name: "Practice",
      entryFilePath: "main.py",
      files: { "main.py": "print(1)\n" },
    },
    pdf: { name: "lesson.pdf", base64: btoa("%PDF-1.7") },
  },
  build: { voiceProfile: "pocket-alba-v1", seed: 31 },
  runtime: {
    kind: "python-playground",
    defaultMode: "fixture",
    fixture: { latencyMs: 100, result: { status: "success", exitCode: 0, output: "1\n" } },
  },
  scenes: [
    {
      id: "first",
      narration: "စာမျက်နှာ ၂ ကို ကြည့်ပါ။ [[mark:done]] အဖြေကို စစ်ကြမယ်။",
      actions: [
        { id: "view", type: "pdf.show", at: { scene: "start" }, page: 2 },
        { id: "end", type: "pdf.close", at: { mark: "done" } },
      ],
    },
  ],
  checks: [{ type: "timing.p95Ms", max: 300 }],
};
it("requires a pinned PDF and a bounded viewport before synthesis", () => {
  expect(() =>
    parseLessonScript({ ...source, lesson: { ...source.lesson, pdf: undefined } }),
  ).toThrow(/lesson.pdf/);
  for (const invalid of [{ zoom: 6 }, { x: 1.2 }, { page: 0 }, { url: "external" }]) {
    const scene = source.scenes[0];
    expect(() =>
      parseLessonScript({
        ...source,
        scenes: [{ ...scene, actions: [{ ...scene.actions[0], ...invalid }, scene.actions[1]] }],
      }),
    ).toThrow(/Invalid lesson script/);
  }
});
it("compiles PDF actions and checks both the document bytes and the exact views", () => {
  const { plan } = compileWithEstimatedNarration(
    parseLessonScript(source),
    estimateByCharacters(70),
  );
  const view = { timestamp: 0, page: 2, sourceIndex: 0, ...PDF_FIT, isOpen: true };
  const document = {
    name: "lesson.pdf",
    bytes: new Uint8Array(new TextEncoder().encode("%PDF-1.7")),
  };
  const recording = {
    ...createRecording(),
    pdfEvents: [
      { ...view, document },
      { ...view, isOpen: false, timestamp: 50 },
    ],
  };
  expect(pdfMatchesPlan(plan, recording)).toBe(true);
  recording.pdfEvents[1].page = 3;
  expect(pdfMatchesPlan(plan, recording)).toBe(false);
  recording.pdfEvents[1].page = 2;
  document.bytes[7] = 48;
  expect(pdfMatchesPlan(plan, recording)).toBe(false);
});

it("pins shared PDFs by digest with a local filename and ordered, one-based range", () => {
  const shared = { asset: "handout.pdf", sha256: "a".repeat(64), pages: [13, 15] };
  const parse = (pdf: unknown) =>
    parseLessonScript({ ...source, lesson: { ...source.lesson, pdf } });
  expect(parse(shared).lesson.pdf).toEqual(shared);
  for (const invalid of [
    { asset: "../book.pdf" },
    { asset: "https://example.org/file.pdf" },
    { pages: [3, 2] },
    { pages: [0, 1] },
    { sha256: "wrong" },
    { base64: "YWJj" },
  ]) {
    expect(() => parse({ ...shared, ...invalid })).toThrow(/lesson[.]pdf/);
  }
});

it("requires an explicit page range and digest for an instructor's local book", () => {
  const local = { local: "book.pdf", sha256: "b".repeat(64), pages: [13, 15] };
  const parse = (pdf: unknown) =>
    parseLessonScript({ ...source, lesson: { ...source.lesson, pdf } });
  const script = parse(local);
  expect(compileWithEstimatedNarration(script, estimateByCharacters(70)).plan.pdf).toEqual(local);
  for (const invalid of [
    { pages: undefined },
    { pages: [12] },
    { pages: [0, 1] },
    { pages: [15, 13] },
    { sha256: undefined },
    { sha256: "wrong" },
    { local: "../book.pdf" },
    { local: "https://example.org/book.pdf" },
    { asset: "shared.pdf" },
    { base64: source.lesson.pdf.base64 },
  ]) {
    expect(() => parse({ ...local, ...invalid })).toThrow(/lesson[.]pdf/);
  }
});
