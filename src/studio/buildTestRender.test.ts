import { afterEach, expect, it, vi } from "vite-plus/test";
import { fetchPublishedDeck } from "../googleSlides/fetchPublishedDeck";
import { buildTestRender } from "./buildTestRender";
import { sha256HexOfJson } from "./hash";
import {
  compileWithEstimatedNarration,
  estimateByCharacters,
  estimateByTokens,
} from "./script/estimatedCompile";
import { parseLessonScript } from "./script/schema";

vi.mock("../googleSlides/fetchPublishedDeck", () => ({
  fetchPublishedDeck: vi.fn<typeof fetchPublishedDeck>(),
}));
vi.mock("../components/pdf/loadPdf", () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 1 }), destroy: vi.fn<() => void>() }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

const source = {
  schemaVersion: 1,
  lesson: {
    slug: "test-stops",
    title: "Bus stops",
    locale: "en-US",
    workspace: {
      lessonType: "python",
      name: "Practice",
      entryFilePath: "main.py",
      files: { "main.py": 'print("Elm")\n' },
    },
  },
  build: { voiceProfile: "unavailable-in-this-browser", seed: 11 },
  runtime: {
    kind: "python-playground",
    defaultMode: "fixture",
    fixture: { latencyMs: 300, result: { status: "success", output: "Elm\n" } },
  },
  scenes: [
    {
      id: "read",
      chapter: "The third stop",
      narration: "Which stop comes third? [[mark:run]] Let's run the example.",
      actions: [
        { id: "open", type: "workspace.openFile", at: { scene: "start" }, path: "main.py" },
        { id: "run", type: "runtime.run", at: { mark: "run" } },
        { id: "check", type: "expect.output", at: { afterAction: "run" }, contains: "Elm" },
      ],
    },
  ],
  checks: [{ type: "timing.p95Ms", max: 300 }],
};

it("builds a repeatable captioned performance without a usable voice, audio or network", async () => {
  vi.stubGlobal("fetch", vi.fn<typeof fetch>());
  const script = parseLessonScript(source);
  const phases: string[] = [];
  const built = await buildTestRender(script, { onPhase: (phase) => phases.push(phase) });
  const { plan } = built;
  const estimated = compileWithEstimatedNarration(script, estimateByTokens);
  expect(built.narration).toBeNull();
  expect(plan.narration.mimeType).toBe("none");
  expect(plan.narration.audioPath).toMatch(/^studio-test:\/\/[a-f0-9]{64}$/);
  expect(plan.narration.captions).toEqual(estimated.plan.narration.captions);
  expect(plan.narration.captions.cues[0].words?.[0].text).toBe("Which");
  expect(plan.actions).toEqual(estimated.plan.actions);
  expect(plan.chapters).toEqual([{ time: 0, title: "The third stop" }]);
  expect(plan.gates?.timingP95MaxMs).toBe(300);
  expect(built.warnings).toContainEqual(expect.stringMatching(/cites no sources/));
  expect(phases).toEqual(["slides", "compile"]);
  const again = await buildTestRender(script);
  expect(await sha256HexOfJson(again.plan)).toBe(await sha256HexOfJson(plan));
  script.scenes[0].narration = script.scenes[0].narration.replace("third", "first");
  const edited = await buildTestRender(script);
  expect(edited.plan.narration.audioPath).not.toBe(plan.narration.audioPath);
  expect(fetch).not.toHaveBeenCalled();
});

it("uses character timing for Burmese while retaining the original caption text", async () => {
  const script = parseLessonScript(source);
  script.lesson.locale = "my-MM";
  script.scenes[0].narration = "စာမျက်နှာ ၂ ကို ကြည့်ပါ။ [[mark:run]] အဖြေကို စစ်ကြမယ်။";
  const { plan } = await buildTestRender(script);
  const expected = compileWithEstimatedNarration(script, estimateByCharacters(70));
  expect(plan.narration.expectedDurationMs).toBe(expected.schedule.totalDurationMs);
  expect(plan.narration.captions.language).toBe("my");
  expect(plan.narration.captions.cues[0].text).toContain("၂");
});

it("loads the PDF pin and rejects actions beyond the handout", async () => {
  const pdf = { name: "stops.pdf", base64: btoa("%PDF-1.7") };
  const worksheet = (page: number) =>
    parseLessonScript({
      ...source,
      lesson: { ...source.lesson, pdf },
      scenes: [
        {
          ...source.scenes[0],
          actions: [
            { id: "show", type: "pdf.show", at: { scene: "start" }, page },
            { id: "close", type: "pdf.close", at: { mark: "run" } },
          ],
        },
      ],
    });
  const { plan, pdfSource } = await buildTestRender(worksheet(1));
  expect(plan.pdf).toEqual(pdf);
  expect(pdfSource?.name).toBe(pdf.name);
  expect(new TextDecoder().decode(pdfSource?.bytes)).toBe("%PDF-1.7");
  await expect(buildTestRender(worksheet(2))).rejects.toThrow(/PDF page 2 exceeds 1/);
});

it("pins the requested deck page and refuses a missing one", async () => {
  const deckUrl = "https://docs.google.com/presentation/d/e/test/pub";
  const script = parseLessonScript(source);
  script.lesson.slides.push({ id: "map", contentType: "google", deckUrl, pageId: "stops" });
  const svg = "<svg>Elm</svg>";
  vi.mocked(fetchPublishedDeck).mockResolvedValue({
    sourceUrl: deckUrl,
    width: 800,
    height: 440,
    slides: [{ pageId: "stops", title: "Bus map", svg, steps: [] }],
  });
  const { plan } = await buildTestRender(script);
  expect(fetchPublishedDeck).toHaveBeenCalledWith(deckUrl);
  expect(plan.slides[0]).toMatchObject({ contentType: "google-svg", content: svg });
  script.lesson.slides.push({ id: "other", contentType: "google", deckUrl, pageId: "gone" });
  await expect(buildTestRender(script)).rejects.toThrow(/page "gone" is not in the published deck/);
});
