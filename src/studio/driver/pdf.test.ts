import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { createRecording, startTake } from "../../core/src/machine/testing/takeFixtures";
import { recordedPdf } from "../../core/src/machine/pdfTrack";
import { parseLessonScriptYaml } from "../script/parseYaml";
import { compileWithEstimatedNarration, estimateByTokens } from "../script/estimatedCompile";
import { isPdfCue } from "../pdfCues";
import { pdfMatchesPlan } from "../pdfRender";
import { createVirtualRenderClock } from "../renderClock";
import { pdfCommands } from "./pdf";
import { createStudioPointer } from "./pointer";

const example = parseLessonScriptYaml(
  readFileSync(
    resolve(__dirname, "../../../.agents/skills/lesson-script/examples/point-and-highlight.yaml"),
    "utf8",
  ),
);
const { plan } = compileWithEstimatedNarration(example, estimateByTokens);

function fixture() {
  const pdf = plan.pdf!;
  if (!("base64" in pdf)) throw new Error("The example should be standalone");
  const pdfSource = { name: pdf.name, bytes: new Uint8Array(Buffer.from(pdf.base64, "base64")) };
  const clock = createVirtualRenderClock();
  const actor = startTake(undefined, { editorRef: { current: null } }, undefined, {
    timeSource: clock,
  });
  const pointer = createStudioPointer(clock);
  const viewport = document.createElement("div");
  viewport.dataset.pdfViewport = "";
  viewport.innerHTML =
    '<div data-pdf-sheet data-pdf-page="1" data-pdf-zoom="1" data-pdf-pan="0.5,0.5"><canvas></canvas></div>';
  const sheet = viewport.firstElementChild!;
  sheet.getBoundingClientRect = viewport.getBoundingClientRect = () =>
    new DOMRect(20, 10, 800, 440);
  document.body.append(viewport);
  const driver = pdfCommands(
    { pdfActor: actor, pdfSource, clock, signal: new AbortController().signal },
    pointer,
  );
  return { actor, pointer, driver, viewport, clock };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

it("performs the lesson's PDF cues through the recording track and rejects a changed stroke", async () => {
  const { actor, pointer, driver, clock } = fixture();
  try {
    const start = clock.perfNow();
    for (const action of plan.actions.filter(isPdfCue)) {
      await clock.sleep(start + action.at - clock.perfNow(), new AbortController().signal);
      await driver.applyPdf(action);
    }
    const pdfEvents = actor.getSnapshot().context.session!.pdfEvents;
    const recording = { ...createRecording(), pdfEvents };
    expect(pointer.isHidden()).toBe(true);
    expect(pdfMatchesPlan(plan, recording)).toBe(true);
    const samples = pdfEvents.filter((event) => event.point);
    expect(samples.length).toBeGreaterThan(2);
    expect(samples[0].point).toEqual({ x: 0.325, y: 0.8 });
    expect(samples.at(-1)!.point).toEqual({ x: 0.5625, y: 0.8 });
    for (let i = 1; i < samples.length; i++) {
      expect(samples[i].timestamp).toBeGreaterThan(samples[i - 1].timestamp);
      expect(samples[i].point!.x).toBeGreaterThan(samples[i - 1].point!.x);
    }
    const lifted = recordedPdf(pdfEvents, pdfEvents.length - 2);
    expect(lifted?.highlights?.[0]).toMatchObject({ page: 1, width: 0.115 });
    expect(lifted?.point).toBeUndefined();
    expect(lifted?.isOpen).toBe(true);
    expect(pdfEvents.at(-1)?.isOpen).toBe(false);
    samples[1].point!.x = 0;
    expect(pdfMatchesPlan(plan, recording)).toBe(false);
  } finally {
    actor.stop();
  }
});

it("waits for a repaint between page opening and the first full-speed cue", async () => {
  const { actor, driver, viewport } = fixture();
  try {
    const [show, highlight] = plan.actions.filter(isPdfCue);
    await driver.applyPdf(show);
    const sheet = viewport.firstElementChild!;
    sheet.removeAttribute("data-pdf-sheet");
    const cue = driver.applyPdf(highlight);
    await Promise.resolve();
    expect(actor.getSnapshot().context.session!.pdfEvents).toHaveLength(1);
    sheet.setAttribute("data-pdf-sheet", "");
    await cue;
    expect(actor.getSnapshot().context.pdf?.highlights).toHaveLength(1);
  } finally {
    actor.stop();
  }
});

it("fails a cropped label or partly clipped region before changing the recording", async () => {
  const { actor, driver, viewport } = fixture();
  try {
    const cues = plan.actions.filter(isPdfCue);
    await driver.applyPdf(cues[0]);
    viewport.getBoundingClientRect = () => new DOMRect(20, 10, 450, 250);
    for (const cue of cues.slice(1, 3))
      await expect(driver.applyPdf(cue)).rejects.toThrow(/Reframe/);
    expect(actor.getSnapshot().context.session!.pdfEvents).toHaveLength(1);
  } finally {
    actor.stop();
  }
});
