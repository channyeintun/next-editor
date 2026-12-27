import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { NextEditorActorContext } from "../../contexts/NextEditorActorContext";
import { PDF_FIT, type PdfState } from "../../core/src/pdf";
import { PdfButton, PdfSurface, usePdfOpen } from "./PdfSurface";

const destroy = vi.fn<() => void>();
vi.mock("./loadPdf", () => ({
  loadPdf: ({ name }: { name: string }) => ({
    destroy,
    promise:
      name === "locked.pdf"
        ? Promise.reject(new Error("Locked"))
        : Promise.resolve({
            numPages: 920,
            getPage: async () => ({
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
