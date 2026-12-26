import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { FileText } from "lucide-react";
import { NextEditorActorContext } from "../../contexts/NextEditorActorContext";
import { PDF_BYTE_LIMIT, PDF_FIT, isPdfDocument, type PdfState } from "../../core/src/pdf";
import {
  HEADER_ICON_BUTTON_CLASS,
  HEADER_ICON_BUTTON_NEUTRAL_CLASS,
} from "../editorHeader/headerButtonClasses";
import PdfViewer from "./PdfViewer";

const PdfContext = createContext<{
  state: PdfState | null;
  open: () => void;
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
      onClick={pdf.open}
    >
      <FileText size={16} />
    </button>
  );
}

export function PdfSurface({ children, author }: { children: ReactNode; author: boolean }) {
  const actor = NextEditorActorContext.useActorRef();
  const state = NextEditorActorContext.useSelector((snapshot) => snapshot.context.pdf);
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const change = (next: PdfState) => actor.send({ type: "PDF_VIEW", state: next });
  const pick = () => input.current?.click();
  const open = () => (state ? change({ ...state, isOpen: true }) : pick());
  async function read(file: File) {
    setError("");
    try {
      if (file.size > PDF_BYTE_LIMIT) throw new Error("Select a PDF of 16 MiB or less.");
      const document = { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) };
      if (!isPdfDocument(document)) throw new Error("Select a valid PDF file.");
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
        <PdfViewer state={state} change={change} pick={author ? pick : undefined} />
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
