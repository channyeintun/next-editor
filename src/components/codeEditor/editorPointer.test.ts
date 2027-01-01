import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { monaco } from "../../monaco";
import { getCursorCellAnchor } from "../../core/src/utils/cursorCellAnchors";
import {
  createCursorPositionFromClientPoint,
  resolveCursorViewportPosition,
} from "../../core/src/utils/cursorCoordinates";
import { getCursorPositionAtTime } from "../../core/src/utils/cursorReplay";
import { attachEditorPointer } from "./editorPointer";
import { createEditorPointerViewport, EDITOR_POINTER_TARGET } from "./replayPointerViewport";

vi.mock("../../monaco", () => ({
  monaco: {
    editor: {
      EditorOption: { fontInfo: 0 },
      MouseTargetType: { CONTENT_TEXT: 6, CONTENT_EMPTY: 7 },
    },
  },
}));

function mountEditor() {
  const surface = document.createElement("div");
  surface.setAttribute("data-cursor-replay-target", EDITOR_POINTER_TARGET);
  document.body.append(surface);
  const state = {
    layout: { width: 800, height: 520, contentLeft: 36, verticalScrollbarWidth: 8 },
    scrollTop: 60,
    scrollLeft: 24,
    advance: 8,
    lineHeight: 20,
    model: {
      getLineCount: () => 100,
      getLineMaxColumn: () => 80,
      getWordAtPosition: () => ({ word: "Pine", startColumn: 41, endColumn: 45 }),
    },
    hit: { type: 6, position: { lineNumber: 16, column: 41 } },
  };
  const replaceView = (left: number, top: number, scale = 1) => {
    const node = document.createElement("div");
    surface.replaceChildren(node);
    const { width, height } = state.layout;
    const rect = () => new DOMRect(left, top, width * scale, height * scale);
    node.getBoundingClientRect = rect;
    surface.getBoundingClientRect = rect;
  };
  replaceView(150, 80);
  const topFor = (line: number) => 12 + (line - 1) * state.lineHeight;
  const listen = () => ({ dispose: vi.fn<() => void>() });
  const editor = {
    getDomNode: () => surface.firstElementChild,
    getModel: () => state.model,
    getLayoutInfo: () => state.layout,
    getOption: () => ({ typicalHalfwidthCharacterWidth: state.advance }),
    getTargetAtClientPoint: () => state.hit,
    getScrollTop: () => state.scrollTop,
    getScrollLeft: () => state.scrollLeft,
    setScrollTop: (y: number) => {
      state.scrollTop = y;
    },
    setScrollLeft: (x: number) => {
      state.scrollLeft = x;
    },
    getTopForPosition: topFor,
    getLineHeightForPosition: () => state.lineHeight,
    getScrolledVisiblePosition: ({ lineNumber, column }: monaco.IPosition) => ({
      left: state.layout.contentLeft + (column - 1) * state.advance - state.scrollLeft,
      top: topFor(lineNumber) - state.scrollTop,
      height: state.lineHeight,
    }),
    onDidLayoutChange: listen,
    onDidScrollChange: listen,
    onDidChangeModel: listen,
    onDidChangeModelContent: listen,
  } as unknown as monaco.editor.IStandaloneCodeEditor;
  const detach = attachEditorPointer(editor)!;
  // A quarter of a character left of the nearest caret, halfway down row 16.
  const capture = () =>
    createCursorPositionFromClientPoint({
      clientX: 150 + 36 + 40 * 8 - 24 - 2,
      clientY: 80 + 12 + 15 * 20 - 60 + 10,
      visible: true,
      eventTarget: surface.firstElementChild,
    });
  return { state, surface, replaceView, editor, detach, capture };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("editor pointer recording and replay", () => {
  it("sweeps the exact span by character count without changing the captured caret", () => {
    const { capture, state, detach } = mountEditor();
    const cursor = capture();
    const target = cursor.target!;
    const read = (characters: number, progress: number) =>
      resolveCursorViewportPosition({
        ...cursor,
        pointing: "rest",
        target: { ...target, reading: { characters, progress } },
      });
    const first = read(10, 0)!;
    const part = read(10, 0.6)!;
    expect(part.x - first.x).toBe(48);
    expect(part.emphasis).toMatchObject({ left: -48, width: 48, height: 20 });
    state.advance = 10;
    expect(read(10, 1)?.emphasis?.width).toBe(100);
    expect(read(50, 1)).toBeNull();
    expect(read(0, 0.4)).toBeNull();
    expect(cursor.target?.reading).toBeUndefined();
    detach();
  });

  it("emphasizes only the resting word and measures it again after a zoom", () => {
    const { capture, state, replaceView, detach } = mountEditor();
    const cursor = capture();
    const look = () => resolveCursorViewportPosition({ ...cursor, pointing: "rest" });
    expect(
      resolveCursorViewportPosition({ ...cursor, pointing: "moving" })?.emphasis,
    ).toBeUndefined();
    expect(look()?.emphasis).toEqual({ left: 2, top: -10, width: 32, height: 20 });
    state.advance = 10;
    replaceView(0, 0, 0.75);
    expect(look()?.emphasis).toEqual({ left: 1.875, top: -7.5, width: 30, height: 15 });
    // A symbol beside an earlier word gets its own cell.
    state.model.getWordAtPosition = () => ({ word: "Oak", startColumn: 38, endColumn: 41 });
    expect(look()?.emphasis?.width).toBe(7.5);
    detach();
  });

  it("tracks the same character through model replacement, font, zoom, scroll and gutter changes", () => {
    const { state, surface, replaceView, capture, detach } = mountEditor();
    const point = capture();
    expect(point.target?.cell).toEqual({ line: 16, offset: 41, dx: -0.25, dy: 0.5 });
    expect(resolveCursorViewportPosition(point)).toEqual({ x: 480, y: 342 });

    state.layout = { ...state.layout, contentLeft: 45, width: 610 };
    state.scrollLeft = 93;
    state.scrollTop = 120;
    state.advance = 10;
    state.lineHeight = 24;
    replaceView(36, 50, 0.75);
    expect(resolveCursorViewportPosition(point)).toEqual({
      x: 36 + (45 + 40 * 10 - 93 - 2.5) * 0.75,
      y: 50 + (12 + 15 * 24 - 120 + 12) * 0.75,
    });
    detach();
    expect(getCursorCellAnchor(surface)).toBeUndefined();
  });

  it("keeps ruler/widget hits and empty space independent of nearby text", () => {
    const { state, capture } = mountEditor();
    state.hit.type = 3;
    expect(capture().target?.cell).toBeUndefined();
    state.hit.type = 7;
    state.hit.position.column = 5;
    expect(capture().target?.cell).toBeUndefined();
  });

  it("resolves each endpoint on the live text before interpolating", () => {
    const { state, capture, surface } = mountEditor();
    const a = capture();
    state.hit.position = { lineNumber: 17, column: 42 };
    const b = createCursorPositionFromClientPoint({
      clientX: 488,
      clientY: 362,
      visible: true,
      eventTarget: surface,
    });
    state.lineHeight = 24;
    state.advance = 10;
    const mid = getCursorPositionAtTime(
      [
        { ...a, timestamp: 0 },
        { ...b, timestamp: 30 },
      ],
      15,
    )!;
    expect(resolveCursorViewportPosition(mid.cursor)).toEqual({
      x: 150 + 36 + 40.25 * 10 - 24,
      y: 80 + 12 + 16 * 24 - 60,
    });
  });

  it("brings a clipped character into view on both axes and respects a later manual scroll", () => {
    const { state, editor, replaceView, capture } = mountEditor();
    const point = capture();
    state.layout = { ...state.layout, width: 251, height: 160 };
    replaceView(0, 0);
    const fit = createEditorPointerViewport();
    const draw = () => resolveCursorViewportPosition(fit(point, point.target, editor, undefined));
    const displayed = draw()!;
    expect(displayed.x).toBeLessThan(251);
    expect(displayed.y).toBeLessThan(160);
    expect(displayed.x + state.scrollLeft).toBe(36 + 40 * 8 - 2);
    expect(displayed.y + state.scrollTop).toBe(12 + 15 * 20 + 10);
    state.scrollTop = 0;
    expect(draw()).toBeNull();
    expect(state.scrollTop).toBe(0);
    state.model = { ...state.model };
    expect(draw()).toEqual(displayed);
  });

  it("keeps a parked pointer on the current line until the recorded scroll", () => {
    const { state, capture } = mountEditor();
    const a = capture();
    state.scrollTop += state.lineHeight;
    state.hit.position.lineNumber++;
    const b = capture();
    const samples = [
      { ...a, timestamp: 0 },
      { ...b, timestamp: 32 },
    ];
    state.scrollTop -= state.lineHeight;
    const before = getCursorPositionAtTime(samples, 16)!;
    expect(resolveCursorViewportPosition(before.cursor)).toEqual({ x: 480, y: 342 });
    state.scrollTop += state.lineHeight;
    const after = getCursorPositionAtTime(samples, 32)!;
    expect(resolveCursorViewportPosition(after.cursor)).toEqual({ x: 480, y: 342 });
  });

  it("keeps the code still while travelling across blank space to another surface", () => {
    const { state, editor, capture, detach } = mountEditor();
    const point = capture();
    const empty = { ...point, target: { ...point.target!, cell: undefined } };
    const fit = createEditorPointerViewport([point, empty]);
    const view = {
      firstPosition: { lineNumber: 3, column: 1 },
      firstPositionDeltaTop: -8,
      scrollLeft: 24,
    };
    state.layout = { ...state.layout, width: 251, height: 160 };
    fit(empty, empty.target, editor, view);
    fit({ ...point, pointing: "moving" }, point.target, editor, view);
    expect(state.scrollTop).toBe(60);
    expect(state.scrollLeft).toBe(24);
    // The actual handoff still reveals an offscreen word.
    fit({ ...point, pointing: "rest" }, { ...point.target! }, editor, view);
    expect(state.scrollTop).toBeGreaterThan(60);
    expect(state.scrollLeft).toBeGreaterThan(24);
    detach();
  });

  it("reveals a paused jump to a code cell without an approach or recorded view", () => {
    const { state, editor, capture, detach, replaceView } = mountEditor();
    const point = { ...capture(), pointing: "rest" as const };
    state.layout = { ...state.layout, width: 251, height: 160 };
    replaceView(0, 0);
    const fit = createEditorPointerViewport();
    expect(resolveCursorViewportPosition(point)).toBeNull();
    fit(point, point.target, editor, undefined);
    const position = resolveCursorViewportPosition(point)!;
    expect(position.x).toBeGreaterThan(state.layout.contentLeft);
    expect(position.x).toBeLessThan(state.layout.width);
    expect(position.y).toBeGreaterThan(0);
    expect(position.y).toBeLessThan(state.layout.height);
    // A subsequent layout signal for the same word cannot undo a manual scroll.
    state.scrollTop = 0;
    fit(point, point.target, editor, undefined);
    expect(state.scrollTop).toBe(0);
    detach();
  });

  it("pans legacy offsets relative to the recorded scroll without moving for future anchors", () => {
    const { state, editor, replaceView, capture } = mountEditor();
    const point = capture();
    const legacy = { ...point, target: { ...point.target!, cell: undefined } };
    const view = {
      firstPosition: { lineNumber: 3, column: 1 },
      firstPositionDeltaTop: -8,
      scrollLeft: 24,
    };
    state.layout = { ...state.layout, width: 251, height: 160 };
    replaceView(0, 0);
    const fit = createEditorPointerViewport();
    const approach = getCursorPositionAtTime(
      [
        { timestamp: 0, visible: true, x: 20, y: 10 },
        { timestamp: 3000, ...legacy },
      ],
      100,
    )!;
    const parked = fit(approach.cursor, undefined, editor, view);
    expect(resolveCursorViewportPosition(parked)).toEqual({ x: 20, y: 10 });
    expect(state.scrollTop).toBe(60);
    expect(state.scrollLeft).toBe(24);
    const displayed = resolveCursorViewportPosition(fit(legacy, legacy.target, editor, view))!;
    expect(displayed.x).toBeLessThan(251);
    expect(displayed.y).toBeLessThan(160);
    expect(displayed.x + state.scrollLeft).toBe(legacy.target.x + 24);
    expect(displayed.y + state.scrollTop).toBe(legacy.target.y + 60);
    expect(legacy.target.x).toBe(330);
  });
});
