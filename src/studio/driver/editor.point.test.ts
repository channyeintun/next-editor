import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { teachingPointOf } from "../../core/src/utils/teachingPointer";
import { editorCommands } from "./editor";
import type { StudioDriverDeps } from "./index";
import { createStudioPointer } from "./pointer";
import { createVirtualRenderClock } from "../renderClock";

vi.mock("../../monaco", () => ({
  workspacePathFromMonacoModelUri: () => "main.go",
  monaco: {
    Range: class {
      constructor(
        startLineNumber: number,
        startColumn: number,
        endLineNumber: number,
        endColumn: number,
      ) {
        Object.assign(this, { startLineNumber, startColumn, endLineNumber, endColumn });
      }
    },
    editor: { EditorOption: { lineHeight: 1 }, ScrollType: { Immediate: 1 } },
  },
}));

function harness() {
  if (typeof PointerEvent === "undefined") vi.stubGlobal("PointerEvent", MouseEvent);
  const node = document.createElement("div");
  node.getBoundingClientRect = () => new DOMRect(100, 80, 300, 100);
  document.body.append(node);
  const samples: PointerEvent[] = [];
  node.addEventListener("pointermove", (event) => samples.push(event));
  const text = "\tcount\n" + "\n".repeat(29) + "\tcount";
  const model = {
    getValue: () => text,
    getPositionAt: (offset: number) => {
      const lines = text.slice(0, offset).split("\n");
      return { lineNumber: lines.length, column: lines.at(-1)!.length + 1 };
    },
  };
  const top = (line: number) => (line - 1) * 20;
  let scroll = 0;
  const editor = {
    getModel: () => model,
    getDomNode: () => node,
    getOption: () => 20,
    getLayoutInfo: () => ({ width: 600, height: 200, contentLeft: 52, verticalScrollbarWidth: 10 }),
    getTopForPosition: top,
    getScrollTop: () => scroll,
    getScrollHeight: () => 800,
    setScrollTop: vi.fn<(next: number) => void>((next) => {
      scroll = next;
    }),
    revealPositionInCenterIfOutsideViewport: vi.fn<() => void>(),
    render: vi.fn<() => void>(),
    getScrolledVisiblePosition: ({ lineNumber }: { lineNumber: number }) => ({
      left: 96,
      top: top(lineNumber) - scroll,
      height: 20,
    }),
    setSelection: vi.fn<() => void>(),
    executeEdits: vi.fn<() => void>(),
    focus: vi.fn<() => void>(),
  };
  const clock = createVirtualRenderClock();
  const pointer = createStudioPointer(clock);
  const { pointEditor } = editorCommands(
    {
      getEditor: () => editor,
      signal: new AbortController().signal,
      clock,
    } as unknown as StudioDriverDeps,
    pointer,
  );
  const point = (occurrence: number) =>
    pointEditor({
      target: { file: "main.go", text: "\tcount", occurrence },
      durationMs: 800,
    });
  return { point, samples, editor };
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
  Reflect.deleteProperty(document, "elementsFromPoint");
});

describe("editor.point", () => {
  it("rests on the first code character, then scrolls and glides to the next occurrence without changing focus or selection", async () => {
    const { point, samples, editor } = harness();
    expect(await point(1)).toMatchObject({ lineNumber: 1, column: 2, scrollMs: 0, travelMs: 0 });
    // The editor's CSS pixels are scaled to half size on this page.
    expect(samples[0]).toMatchObject({ clientX: 148, clientY: 89 });
    const second = await point(2);
    expect(second).toMatchObject({ lineNumber: 31, column: 2, scrollMs: 320 });
    expect(second.travelMs).toBeGreaterThan(0);
    expect(editor.setScrollTop.mock.calls.length).toBeGreaterThan(1);
    expect(samples.length).toBeGreaterThan(2);
    expect(samples.at(-1)).toMatchObject({ clientX: 148, clientY: 134 });
    expect(samples.every(({ buttons }) => buttons === 0)).toBe(true);
    expect(teachingPointOf(samples[0])).toBe("rest");
    expect(samples.some((event) => teachingPointOf(event) === "moving")).toBe(true);
    expect(teachingPointOf(samples.at(-1)!)).toBe("rest");
    expect(editor.focus).not.toHaveBeenCalled();
    expect(editor.setSelection).not.toHaveBeenCalled();
    expect(editor.executeEdits).not.toHaveBeenCalled();
  });

  it("fails without moving when the target is missing or covered", async () => {
    const { point, samples } = harness();
    await expect(point(3)).rejects.toThrow(/occurrence 3/);
    document.elementsFromPoint = () => [document.body];
    await expect(point(1)).rejects.toThrow(/covered/);
    expect(samples).toHaveLength(0);
  });
});
