import { expect, it } from "vite-plus/test";
import { createRecording } from "../core/src/machine/testing/takeFixtures";
import { isPdfCue, pdfViewAfter } from "./pdfCues";
import { POINTER_AIM_MAX_MS } from "../core/src/utils/pointerMotion";
import { PDF_FIT, type PdfView } from "../core/src/pdf";
import { parseLessonScript } from "./script/schema";
import { compileWithEstimatedNarration, estimateByCharacters } from "./script/estimatedCompile";
import { pdfReadingStops } from "./pdfReading";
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

const highlight = {
  id: "mark",
  type: "pdf.highlight",
  at: { afterAction: "view" },
  target: { x: 0.15, y: 0.24, width: 0.2, height: 0.04 },
};
const point = {
  id: "aim",
  type: "pdf.point",
  at: { afterAction: "view" },
  target: { x: 0.2, y: 0.3 },
};
const show = source.scenes[0].actions[0];
const compileActions = (actions: unknown[]) =>
  compileWithEstimatedNarration(
    parseLessonScript({ ...source, scenes: [{ ...source.scenes[0], actions }] }),
    estimateByCharacters(70),
  ).plan;

it("rejects off-sheet, empty and misspelled cues without silently dropping their fields", () => {
  for (const target of [
    { x: -0.01 },
    { y: 1.01 },
    { width: 0 },
    { height: -1 },
    { width: 0.86 },
    { height: 0.77 },
    { page: 2 },
  ])
    expect(() =>
      compileActions([show, { ...highlight, target: { ...highlight.target, ...target } }]),
    ).toThrow(/Invalid lesson script/);
  expect(() => compileActions([show, { ...point, target: { x: 1.01, y: 0 } }])).toThrow(
    /Invalid lesson script/,
  );
  expect(() => compileActions([show, { ...point, type: "pdf.clear" }])).toThrow(
    /Invalid lesson script/,
  );
});

it("validates the open page in performance order and leaves time for a move", () => {
  const end = { id: "end", type: "pdf.close", at: { afterAction: "aim" } };
  const plan = compileActions([{ ...point, at: { scene: "start", offsetMs: 400 } }, show, end]);
  expect(plan.actions.map((action) => action.type)).toEqual(["pdf.show", "pdf.point", "pdf.close"]);
  expect(plan.actions[2].at - plan.actions[1].at).toBe(POINTER_AIM_MAX_MS);
  expect(() =>
    compileActions([
      show,
      { ...end, at: { afterAction: "view" } },
      { ...point, at: { afterAction: "end" } },
    ]),
  ).toThrow(/pdf.point.*open PDF/);
  expect(() =>
    compileActions([
      show,
      { ...point, type: "editor.point", target: { file: "main.py", text: "print" } },
    ]),
  ).toThrow(/pdf.close/);
});

it("clears only the chosen cue and keeps ink on its own page across navigation", () => {
  const actions = [
    show,
    highlight,
    point,
    { id: "lift", type: "pdf.clear", at: { afterAction: "aim" }, what: "point" },
    { ...show, id: "turn", page: 1, at: { afterAction: "lift" } },
    { ...highlight, id: "other", at: { afterAction: "turn" } },
    { ...point, id: "back", at: { afterAction: "other" } },
    { id: "erase", type: "pdf.clear", at: { afterAction: "back" }, what: "highlights" },
    { ...show, id: "return", at: { afterAction: "erase" } },
    { id: "all", type: "pdf.clear", at: { afterAction: "return" } },
  ];
  let view: PdfView | undefined;
  const views = compileActions(actions)
    .actions.filter(isPdfCue)
    .map((action) => (view = pdfViewAfter(view, action)));
  expect(views[3].point).toBeUndefined();
  expect(views[3].highlights).toEqual([{ ...highlight.target, page: 2 }]);
  expect(views[6].highlights).toHaveLength(2);
  expect(views[7].point).toEqual(point.target);
  expect(views[7].highlights).toEqual(views[3].highlights);
  expect(views[8].point).toBeUndefined();
  expect(views[9].highlights).toEqual([]);
});

it("guides an open sheet or its controls without showing two pointers", () => {
  const passage = {
    id: "passage",
    type: "surface.point",
    at: { afterAction: "view" },
    target: { id: "pdf-sheet", region: highlight.target },
  };
  const zoom = { ...passage, target: { id: "pdf-zoom-in" } };
  expect(compileActions([show, passage]).actions[1]).toMatchObject({
    type: "surface.point",
    target: passage.target,
  });
  expect(compileActions([show, zoom]).actions[1]).toMatchObject({
    type: "surface.point",
    target: zoom.target,
  });
  expect(() => compileActions([show, { ...passage, target: { id: "pdf-sheet" } }])).toThrow(
    /region/,
  );
  expect(() => compileActions([{ ...passage, at: { scene: "start" } }])).toThrow(/pdf.show/);
  expect(() => compileActions([show, point, { ...passage, at: { afterAction: "aim" } }])).toThrow(
    /pdf.clear/,
  );
  expect(() => compileActions([show, { ...passage, target: { id: "preview-address" } }])).toThrow(
    /pdf.close/,
  );
});

it("steps through a spoken PDF phrase without adding another permanent mark", () => {
  const narration =
    "Start. [[mark:read]] Which stop [[mark:breath]] comes second? [[mark:done]] Look below.";
  const passage = {
    id: "question",
    type: "surface.point",
    at: { mark: "read" },
    readUntil: "done",
    target: { id: "pdf-sheet", region: { x: 0.1, y: 0.2, width: 0.7, height: 0.1 } },
  };
  const script = parseLessonScript({
    ...source,
    lesson: { ...source.lesson, locale: "en-US" },
    scenes: [
      {
        ...source.scenes[0],
        narration,
        actions: [{ ...point, at: { mark: "done" } }, passage, show, highlight],
      },
    ],
  });
  const stops = pdfReadingStops(script, {
    name: "notes.pdf",
    bytes: new Uint8Array([1]),
    excerpt: { pages: [8, 10], sha256: "a".repeat(64) },
  });
  expect(stops).toHaveLength(4);
  expect(stops[2]).toMatchObject({
    heading: "PDF · 9",
    text: "Which stop comes second?",
    passage: { ...passage.target.region, page: 2 },
  });
  expect(stops[3].passage).toBeUndefined();
  expect(stops[3].view.highlights).toEqual([{ page: 2, ...highlight.target }]);
  expect(stops[3].view.point).toEqual(point.target);
});
