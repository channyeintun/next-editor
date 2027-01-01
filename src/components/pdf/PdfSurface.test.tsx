import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { NextEditorActorContext } from "../../contexts/NextEditorActorContext";
import { PDF_FIT, PDF_HIGHLIGHT_LIMIT, type PdfState } from "../../core/src/pdf";
import { CURSOR_LAYOUT_CHANGE } from "../../core/src/utils/cursorLayout";
import { PdfButton, PdfSurface, usePdfOpen } from "./PdfSurface";

const destroy = vi.fn<() => void>();
vi.mock("./loadPdf", () => ({
  TextLayer: class {
    container: HTMLElement;
    constructor({ container }: { container: HTMLElement }) {
      this.container = container;
    }
    render() {
      const span = document.createElement("span");
      span.textContent = "Some selectable text";
      this.container.append(span);
    }
    cancel() {}
  },
  loadPdf: ({ name }: { name: string }) => ({
    destroy,
    promise:
      name === "locked.pdf"
        ? Promise.reject(new Error("Locked"))
        : Promise.resolve({
            numPages: 920,
            getPage: async () => ({
              userUnit: 1,
              streamTextContent: () => ({}),
              getViewport: ({ scale }: { scale: number }) => ({
                width: 400 * scale,
                height: 600 * scale,
              }),
              render: () => ({ promise: Promise.resolve(), cancel: vi.fn<() => void>() }),
            }),
          }),
  }),
}));

const book: PdfState = {
  document: { name: "book.pdf", bytes: new Uint8Array(new TextEncoder().encode("%PDF-1.7")) },
  page: 1,
  isOpen: true,
  ...PDF_FIT,
};

function Workspace() {
  return (
    <div inert={usePdfOpen()}>
      <PdfButton />
    </div>
  );
}

function mount(author = true) {
  let actor!: ReturnType<typeof NextEditorActorContext.useActorRef>;
  function Editor() {
    actor = NextEditorActorContext.useActorRef();
    return (
      <>
        <PdfSurface author={author}>
          <Workspace />
        </PdfSurface>
        <button type="button">Play</button>
      </>
    );
  }
  render(
    <StrictMode>
      <NextEditorActorContext.Provider options={{ input: { editorRef: { current: null } } }}>
        <Editor />
      </NextEditorActorContext.Provider>
    </StrictMode>,
  );
  return {
    show: (state: PdfState) => act(() => actor.send({ type: "PDF_VIEW", state })),
    state: () => actor.getSnapshot().context.pdf,
  };
}

const button = (name: string) => screen.getByRole("button", { name });
const dialog = () => screen.getByRole("dialog", { name: "PDF viewer" });
const painted = (page: number, zoom = 1) =>
  waitFor(() => {
    expect(
      dialog().querySelector(`[data-pdf-page="${page}"][data-pdf-zoom="${zoom}"] canvas`),
    ).toBeInTheDocument();
  });

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      callback: ResizeObserverCallback;
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
      }
      observe(target: HTMLElement) {
        Object.defineProperty(target, "clientHeight", { value: 500, configurable: true });
        this.callback(
          [{ contentRect: { width: 800, height: 500 } } as ResizeObserverEntry],
          this as unknown as ResizeObserver,
        );
      }
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("focuses the dialog for manual opens and restores the trigger on Escape or backdrop dismissal", async () => {
  const { state } = mount();
  const trigger = button("Open PDF");
  trigger.focus();
  fireEvent.click(trigger);
  fireEvent.change(screen.getByLabelText("Choose PDF"), {
    target: { files: [new File(["%PDF-1.7"], "lesson.pdf")] },
  });
  await painted(1);
  expect(dialog()).toHaveFocus();
  expect(trigger.closest("[inert]")).not.toBeNull();
  expect(button("Play").closest("[inert]")).toBeNull();
  expect(button("Choose another PDF")).toBeEnabled();
  fireEvent.keyDown(dialog(), { key: "ArrowRight" });
  await painted(2);
  fireEvent.keyDown(dialog(), { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(trigger).toHaveFocus();
  expect(destroy).toHaveBeenCalled();

  fireEvent.click(trigger);
  await painted(2);
  fireEvent.click(dialog().previousElementSibling!);
  expect(state()).toMatchObject({ isOpen: false, page: 2 });
  expect(trigger).toHaveFocus();
});

it("keeps playback focus and read-only permissions while following a lesson's page and zoom", async () => {
  const { show } = mount(false);
  const play = button("Play");
  play.focus();
  show(book);
  await painted(1);
  expect(dialog()).not.toHaveAttribute("aria-modal");
  expect(play).toHaveFocus();
  expect(screen.queryByLabelText("Choose another PDF")).toBeNull();
  expect(button("Download PDF")).toBeEnabled();
  show({ ...book, page: 145, zoom: 2 });
  await painted(145, 2);
  expect(screen.getByLabelText("Page number")).toHaveValue(145);
  show({ ...book, isOpen: false });
  expect(play).toHaveFocus();
});

it("frames an excerpt without rewriting its cue and releases the zoom limit for the reader", async () => {
  const { show, state } = mount(false);
  const cue: PdfState = {
    ...book,
    document: { ...book.document, excerpt: { sha256: "a".repeat(64), pages: [49, 51] } },
    zoom: 2.5,
    y: 0.19,
  };
  show(cue);
  await painted(1, 2.5);
  expect(state()).toBe(cue);
  expect(screen.getByText("208%")).toBeInTheDocument();
  const sheet = screen.getByRole("img");
  const original = sheet.style.transform;
  show({ ...cue, y: 0.8 });
  expect(sheet).toHaveAttribute("data-pdf-pan", "0.5,0.8");
  expect(sheet.style.transform).not.toBe(original);

  fireEvent.click(button("Zoom in"));
  await painted(1, state()!.zoom);
  expect(screen.getByText("233%")).toBeInTheDocument();
  fireEvent.click(button("Zoom in"));
  await painted(1, state()!.zoom);
  expect(parseFloat(sheet.querySelector("canvas")!.style.width)).toBeGreaterThan(800);

  show(cue);
  await painted(1, 2.5);
  expect(sheet.style.transform).toBe(original);
  expect(screen.getByText("208%")).toBeInTheDocument();
  fireEvent.click(button("Fit page"));
  await painted(1);
  expect(state()).toMatchObject(PDF_FIT);
});

it("keeps display preferences local and writes page jumps, zoom and pan through the PDF track", async () => {
  const { show, state } = mount();
  show(book);
  await painted(1);
  const original = state();
  fireEvent.click(button("Maximize PDF"));
  expect(button("Maximize PDF")).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(state()).toBe(original);

  fireEvent.click(button("Next page"));
  await painted(2);
  fireEvent.click(button("Zoom in"));
  await painted(2, 1.25);
  fireEvent.wheel(screen.getByRole("img"), { deltaY: 250 });
  expect(state()).toMatchObject({ page: 2, zoom: 1.25, y: 1 });
  const input = screen.getByRole("spinbutton", { name: "Page number" });
  input.focus();
  fireEvent.keyDown(input, { key: "ArrowRight" });
  expect(state()?.page).toBe(2);
  fireEvent.change(input, { target: { value: "920" } });
  fireEvent.keyDown(input, { key: "Enter" });
  await painted(920);
  expect(state()).toMatchObject({ page: 920, ...PDF_FIT });
  expect(button("Next page")).toBeDisabled();
});

it("allows recovery from an unreadable file without showing its predecessor", async () => {
  const { show } = mount();
  show(book);
  await painted(1);
  show({ ...book, document: { ...book.document, name: "locked.pdf" } });
  expect(await screen.findByRole("alert")).toHaveTextContent("Cannot read this PDF");
  expect(screen.queryByRole("img")).toBeNull();
  expect(button("Zoom in")).toBeDisabled();
  expect(button("Choose another PDF")).toBeEnabled();
  show(book);
  await painted(1);
  expect(screen.queryByRole("alert")).toBeNull();
});

const pointer = (clientX: number, clientY: number) => ({
  clientX,
  clientY,
  pointerId: 1,
  isPrimary: true,
  button: 0,
  pointerType: "mouse",
});

function positionPage() {
  const sheet = screen.getByRole("img");
  sheet.setPointerCapture = vi.fn<(id: number) => void>();
  sheet.getBoundingClientRect = () => new DOMRect(100, -100, 400, 800);
  return sheet;
}

it("announces the new sheet to a paused reader after painting and zooming", async () => {
  const { show } = mount();
  const ready = vi.fn<() => void>();
  const onLayout = (event: Event) => {
    if (
      (event.target as Element).closest('[data-cursor-replay-target="pdf-sheet"][data-pdf-sheet]')
    )
      ready();
  };
  window.addEventListener(CURSOR_LAYOUT_CHANGE, onLayout);
  try {
    show(book);
    await painted(1, 1);
    expect(ready).toHaveBeenCalled();
    ready.mockClear();
    fireEvent.click(button("Zoom in"));
    await painted(1, 1.25);
    expect(ready).toHaveBeenCalled();
  } finally {
    window.removeEventListener(CURSOR_LAYOUT_CHANGE, onLayout);
  }
});

it("points without a click and keeps the marker tied to the full sheet through pan and zoom", async () => {
  const { show, state } = mount();
  show({ ...book, zoom: 2 });
  await painted(1, 2);
  const sheet = positionPage();
  expect(sheet).toHaveAttribute("data-pdf-sheet");
  expect(sheet).toHaveAttribute("data-cursor-replay-scale", "content");
  const point = button("Point");
  fireEvent.click(point);
  expect(point).toHaveAttribute("aria-pressed", "true");
  fireEvent.pointerMove(sheet, pointer(200, 300));
  expect(state()?.point).toEqual({ x: 0.25, y: 0.5 });
  expect(sheet.querySelector(".pdf-point")).toHaveStyle({ left: "25%", top: "50%" });
  fireEvent.wheel(sheet, { deltaY: 250 });
  expect(state()?.y).toBe(1);
  fireEvent.click(button("Zoom in"));
  await painted(1, 2.25);
  expect(sheet.querySelector(".pdf-point")).toHaveStyle({ left: "25%", top: "50%" });
  fireEvent.pointerDown(sheet, { ...pointer(200, 300), pointerType: "touch" });
  fireEvent.pointerMove(sheet, { ...pointer(250, 300), pointerType: "touch" });
  fireEvent.pointerUp(sheet, { ...pointer(400, 100), pointerType: "touch" });
  expect(state()).toMatchObject({ x: 0.5, y: 1, point: { x: 0.75, y: 0.25 } });
  fireEvent.keyDown(dialog(), { key: "Escape" });
  expect(point).toHaveAttribute("aria-pressed", "false");
  expect(state()?.point).toBeUndefined();
  expect(sheet.querySelector(".pdf-point")).toBeNull();
});

it("commits only finished area drags, restores marks on return and clears the current page", async () => {
  const { show, state } = mount();
  show({ ...book, zoom: 2 });
  await painted(1, 2);
  const sheet = positionPage();
  fireEvent.click(button("Highlight"));
  fireEvent.pointerDown(sheet, pointer(400, 300));
  fireEvent.pointerMove(sheet, pointer(200, 100));
  expect(sheet.querySelector(".pdf-highlight")).toHaveStyle({ left: "25%", width: "50%" });
  expect(state()?.highlights).toBeUndefined();
  fireEvent.pointerCancel(sheet, pointer(200, 100));
  expect(sheet.querySelector(".pdf-highlight")).toBeNull();
  fireEvent.pointerDown(sheet, pointer(400, 300));
  fireEvent.pointerUp(sheet, pointer(200, 100));
  const mark = { page: 1, x: 0.25, y: 0.25, width: 0.5, height: 0.25 };
  expect(state()).toMatchObject({ x: 0.5, y: 0.5, highlights: [mark] });

  fireEvent.click(button("Next page"));
  await painted(2);
  expect(sheet.querySelector(".pdf-highlight")).toBeNull();
  expect(button("Undo highlight")).toBeDisabled();
  fireEvent.pointerDown(sheet, pointer(140, 100));
  fireEvent.pointerUp(sheet, pointer(800, 100));
  expect(state()?.highlights?.[1]).toMatchObject({ page: 2, x: 0.1, width: 0.9 });
  expect(state()?.highlights?.[1].height).toBeGreaterThan(0);
  fireEvent.click(button("Point"));
  fireEvent.pointerMove(sheet, pointer(250, 200));
  fireEvent.click(button("Clear page marks"));
  expect(state()?.highlights).toEqual([mark]);
  expect(state()?.point).toBeUndefined();
  fireEvent.click(button("Previous page"));
  await painted(1);
  expect(sheet.querySelector(".pdf-highlight")).toHaveStyle({
    left: "25%",
    top: "25%",
    width: "50%",
    height: "25%",
  });
  fireEvent.click(button("Undo highlight"));
  expect(state()?.highlights).toEqual([]);
});

it("captures selectable words per line and undoes a wrapped selection as a unit", async () => {
  const { show, state } = mount();
  show(book);
  await painted(1);
  const sheet = positionPage();
  fireEvent.click(button("Highlight"));
  const span = await screen.findByText("Some selectable text");
  span.setPointerCapture = vi.fn<(id: number) => void>();
  fireEvent.pointerDown(span, pointer(200, 100));
  expect(span.setPointerCapture).toHaveBeenCalledWith(1);
  const range = document.createRange();
  range.selectNodeContents(span);
  Object.defineProperty(range, "getClientRects", {
    value: () => [
      new DOMRect(200, 100, 60, 20),
      new DOMRect(200, 100, 60, 20),
      new DOMRect(260, 100, 40, 20),
      new DOMRect(150, 130, 100, 20),
    ],
  });
  window.getSelection()!.removeAllRanges();
  window.getSelection()!.addRange(range);
  fireEvent.pointerUp(span, pointer(250, 150));
  expect(window.getSelection()?.rangeCount).toBe(0);
  expect(state()?.highlights).toMatchObject([
    { page: 1, x: 0.25, y: 0.25, width: 0.25 },
    { page: 1, x: 0.125, width: 0.25, partOfPrevious: true },
  ]);
  expect(sheet.querySelectorAll(".pdf-highlight")).toHaveLength(2);
  fireEvent.click(button("Undo highlight"));
  expect(sheet.querySelectorAll(".pdf-highlight")).toHaveLength(0);
  fireEvent.pointerDown(span, { ...pointer(200, 100), altKey: true });
  fireEvent.pointerUp(sheet, pointer(400, 300));
  expect(state()?.highlights).toHaveLength(1);
});

it("keeps excerpt framing and removes the last point when turning pages", async () => {
  const { show, state } = mount(false);
  show({
    ...book,
    document: { ...book.document, excerpt: { sha256: "a".repeat(64), pages: [49, 51] } },
    zoom: 2.5,
    y: 0.19,
    point: { x: 0.4, y: 0.1 },
  });
  await painted(1, 2.5);
  const sheet = positionPage();
  expect(sheet.querySelector(".pdf-point")).toHaveStyle({ left: "40%", top: "10%" });
  fireEvent.click(button("Point"));
  fireEvent.pointerMove(sheet, pointer(200, 100));
  fireEvent.pointerMove(sheet, pointer(400, 300));
  await waitFor(() => expect(state()?.point).toEqual({ x: 0.75, y: 0.5 }));
  expect(state()).toMatchObject({ zoom: 2.5, y: 0.19 });
  expect(screen.getByText("208%")).toBeInTheDocument();
  fireEvent.click(button("Next page"));
  await painted(2);
  expect(state()?.point).toBeUndefined();
});

it("explains the highlight limit and preserves previous marks", async () => {
  const { show, state } = mount();
  const highlights = Array(PDF_HIGHLIGHT_LIMIT).fill({
    page: 1,
    x: 0,
    y: 0,
    width: 0.2,
    height: 0.1,
  });
  show({ ...book, highlights });
  await painted(1);
  const sheet = positionPage();
  fireEvent.click(button("Highlight"));
  fireEvent.pointerDown(sheet, pointer(150, 100));
  fireEvent.pointerUp(sheet, pointer(350, 130));
  expect(screen.getByRole("alert")).toHaveTextContent("Limit");
  expect(state()?.highlights).toBe(highlights);
  fireEvent.click(button("Undo highlight"));
  expect(screen.queryByRole("alert")).toBeNull();
});

it("moves the point by keyboard within the visible crop without changing pages or pan", async () => {
  const { show, state } = mount();
  show({ ...book, zoom: 2 });
  await painted(1, 2);
  const sheet = positionPage();
  const viewport = sheet.closest("[data-pdf-viewport]")!;
  viewport.getBoundingClientRect = () => new DOMRect(0, 0, 600, 400);
  fireEvent.keyDown(dialog(), { key: "p" });
  expect(button("Point")).toHaveAttribute("aria-pressed", "true");
  fireEvent.keyDown(dialog(), { key: "ArrowRight" });
  expect(state()).toMatchObject({ page: 1, x: 0.5, y: 0.5, point: { x: 0.53, y: 0.375 } });
  fireEvent.keyDown(dialog(), { key: "ArrowDown", shiftKey: true });
  expect(state()?.point).toEqual({ x: 0.53, y: 302 / 800 });
  fireEvent.keyDown(dialog(), { key: "h" });
  expect(button("Highlight")).toHaveAttribute("aria-pressed", "true");
  expect(button("Point")).toHaveAttribute("aria-pressed", "false");
  expect(state()?.point).toBeUndefined();
  fireEvent.keyDown(dialog(), { key: "Escape" });
  fireEvent.keyDown(dialog(), { key: "ArrowDown" });
  expect(state()?.y).toBeGreaterThan(0.5);
});
