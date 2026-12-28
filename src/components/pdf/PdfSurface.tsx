import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { FileText } from "lucide-react";
import { NextEditorActorContext } from "../../contexts/NextEditorActorContext";
import { PDF_BYTE_LIMIT, PDF_FIT, isPdfDocument, type PdfState } from "../../core/src/pdf";
import {
  HEADER_ICON_BUTTON_CLASS,
  HEADER_ICON_BUTTON_NEUTRAL_CLASS,
} from "../editorHeader/headerButtonClasses";
import HoverRing from "../hoverRing/HoverRing";
import PdfViewer from "./PdfViewer";

const PdfContext = createContext<{
  state: PdfState | null;
  open: (button: HTMLButtonElement) => void;
  author: boolean;
} | null>(null);

export function usePdfOpen() {
  return useContext(PdfContext)?.state?.isOpen ?? false;
}

export function PdfButton() {
  const pdf = useContext(PdfContext);
  if (!pdf || (!pdf.author && !pdf.state)) return null;
  return (
    <button
      type="button"
      className={HEADER_ICON_BUTTON_CLASS + " " + HEADER_ICON_BUTTON_NEUTRAL_CLASS}
      title={pdf.state?.document.name ?? "Open PDF · The whole file is included in a recording"}
      aria-label="Open PDF"
      data-cursor-replay-target="header-pdf"
      aria-haspopup="dialog"
      onClick={(event) => pdf.open(event.currentTarget)}
    >
      <FileText size={16} aria-hidden="true" />
      <HoverRing />
    </button>
  );
}

async function readPdf(file: File) {
  if (file.size > PDF_BYTE_LIMIT) throw new Error("Select a PDF of 16 MiB or less.");
  const document = { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) };
  if (!isPdfDocument(document)) throw new Error("Select a valid PDF file.");
  return document;
}

export function PdfSurface({ children, author }: { children: ReactNode; author: boolean }) {
  const actor = NextEditorActorContext.useActorRef();
  const state = NextEditorActorContext.useSelector((snapshot) => snapshot.context.pdf);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const manual = useRef(false);
  const isOpen = state?.isOpen ?? false;
  const [error, setError] = useState("");
  const change = (next: PdfState) => {
    if (!isOpen && next.isOpen) manual.current = true;
    actor.send({ type: "PDF_VIEW", state: next });
  };
  const pick = () => input.current?.click();
  const open = (button: HTMLButtonElement) => {
    trigger.current = button;
    if (state) change({ ...state, isOpen: true });
    else pick();
  };

  // Only a manual open takes focus. Wait for the workspace to drop inert on close,
  // and leave the player alone if the reader moved focus there.
  useEffect(() => {
    if (!manual.current) return;
    if (isOpen) dialog.current?.focus({ preventScroll: true });
    else {
      manual.current = false;
      if (document.activeElement === document.body) trigger.current?.focus({ preventScroll: true });
    }
  }, [isOpen]);

  async function read(file: File) {
    setError("");
    try {
      const document = await readPdf(file);
      change({ document, page: 1, isOpen: true, ...PDF_FIT });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Cannot open this PDF.");
    }
  }
  return (
    <PdfContext.Provider value={{ state, open, author }}>
      {children}
      {author && (
        <input
          ref={input}
          type="file"
          hidden
          accept=".pdf,application/pdf"
          aria-label="Choose PDF"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void read(file);
          }}
        />
      )}
      {state?.isOpen && (
        <PdfViewer ref={dialog} state={state} change={change} pick={author ? pick : undefined} />
      )}
      {error && (
        <div
          role="alert"
          className="absolute top-16 right-4 z-60 rounded-lg bg-red-950 p-4 text-sm text-white"
        >
          {error} <button onClick={() => setError("")}>Dismiss</button>
        </div>
      )}
    </PdfContext.Provider>
  );
}
