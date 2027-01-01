import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { teachingPointOf } from "../../core/src/utils/teachingPointer";
import { createVirtualRenderClock, REAL_RENDER_CLOCK } from "../renderClock";
import { createStudioPointer } from "./pointer";
import { surfaceCommands } from "./surface";

function makeDriver() {
  const clock = REAL_RENDER_CLOCK;
  return surfaceCommands(
    { clock, signal: new AbortController().signal },
    createStudioPointer(clock),
  );
}

describe("pointing across the lesson workspace", () => {
  beforeEach(() => {
    if (typeof globalThis.PointerEvent === "undefined") vi.stubGlobal("PointerEvent", MouseEvent);
    document.body.innerHTML = `
      <div data-cursor-replay-target="app">
        <div data-cursor-replay-target="editor-surface">
          <button data-cursor-replay-target="preview-browser-tab">Preview</button>
        </div>
        <div data-cursor-replay-target="outside">Recorder</div>
      </div>`;
    document.querySelector("button")!.getBoundingClientRect = () => new DOMRect(50, 120, 100, 32);
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Reflect.deleteProperty(document, "elementsFromPoint");
  });

  const target = { id: "preview-browser-tab" };
  it("points under a visible control, without pressing or focusing it", async () => {
    const button = document.querySelector("button")!;
    const click = vi.fn<() => void>();
    const rest =
      vi.fn<
        (x: number, y: number, buttons: number, marker: ReturnType<typeof teachingPointOf>) => void
      >();
    button.addEventListener("click", click);
    button.addEventListener("pointermove", (event) => {
      rest(event.clientX, event.clientY, event.buttons, teachingPointOf(event));
    });
    await makeDriver().pointSurface({ target, durationMs: 800 });
    expect(rest).toHaveBeenLastCalledWith(100, 151, 0, {
      area: { left: 0, top: 0, width: 1, height: 1 },
    });
    expect(click).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(button);
  });

  it("can isolate a subregion of the visible surface", async () => {
    const button = document.querySelector("button")!;
    const rest = vi.fn<(point: ReturnType<typeof teachingPointOf>) => void>();
    button.addEventListener("pointermove", (event) => rest(teachingPointOf(event)));
    await makeDriver().pointSurface({
      target: { ...target, region: { x: 0, y: 0.25, width: 0.2, height: 0.5 } },
      durationMs: 800,
    });
    expect(rest).toHaveBeenCalledWith({ area: { left: 0, top: 0.25, width: 0.2, height: 0.5 } });
  });

  it("follows the words and holds around a pause without pressing anything", async () => {
    const button = document.querySelector("button")!;
    const clock = createVirtualRenderClock();
    const start = clock.perfNow();
    const pointer = createStudioPointer(clock, start);
    const samples: { x: number; time: number; progress?: number }[] = [];
    button.addEventListener("pointermove", (e) => {
      const marker = teachingPointOf(e);
      expect(e.buttons).toBe(0);
      samples.push({
        x: e.clientX,
        time: clock.perfNow() - start,
        progress: typeof marker === "object" ? marker.reading?.progress : undefined,
      });
    });
    await surfaceCommands({ clock, signal: new AbortController().signal }, pointer).pointSurface({
      target,
      durationMs: 800,
      reading: [
        { startMs: 200, endMs: 350, edge: 0.48 },
        { startMs: 700, endMs: 1100, edge: 1 },
      ],
    });
    expect(samples[0]).toMatchObject({ x: 50, progress: 0 });
    expect(samples.some((sample) => sample.progress === 0.48)).toBe(true);
    expect(samples.some((sample) => sample.time > 380 && sample.time < 700)).toBe(false);
    expect(samples.at(-1)).toMatchObject({ x: 150, progress: 1 });
    expect(pointer.lastPoint()?.x).toBe(150);
    expect(pointer.nowMs()).toBeGreaterThanOrEqual(1100);
    expect(pointer.nowMs()).toBeLessThan(1102);
  });

  it("rejects reading across the cropped edge of a PDF page", async () => {
    const lesson = document.querySelector('[data-cursor-replay-target="editor-surface"]')!;
    lesson.innerHTML =
      '<div data-pdf-viewport><div data-cursor-replay-target="pdf-sheet" data-pdf-sheet><canvas></canvas></div></div>';
    lesson.firstElementChild!.getBoundingClientRect = () => new DOMRect(0, 0, 180, 200);
    lesson.querySelector("[data-pdf-sheet]")!.getBoundingClientRect = () =>
      new DOMRect(0, 0, 300, 200);
    await expect(
      makeDriver().pointSurface({
        target: { id: "pdf-sheet", region: { x: 0.2, y: 0.3, width: 0.5, height: 0.12 } },
        durationMs: 800,
        reading: [{ startMs: 30, endMs: 50, edge: 1 }],
      }),
    ).rejects.toThrow(/visible page/);
  });

  it("rejects a control covered by a different panel", async () => {
    document.elementsFromPoint = () => [
      document.querySelector('[data-cursor-replay-target="outside"]')!,
    ];
    await expect(makeDriver().pointSurface({ target, durationMs: 800 })).rejects.toThrow("covered");
  });

  it("keeps the recording controls outside the lesson", async () => {
    document.querySelector('[data-cursor-replay-target="outside"]')!.getBoundingClientRect = () =>
      new DOMRect(0, 0, 200, 80);
    await expect(
      makeDriver().pointSurface({ target: { id: "outside" }, durationMs: 800 }),
    ).rejects.toThrow('visible lesson surface "outside"');
  });
});
