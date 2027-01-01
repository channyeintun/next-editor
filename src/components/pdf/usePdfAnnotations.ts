import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  PDF_HIGHLIGHT_LIMIT,
  type PdfHighlight,
  type PdfPoint,
  type PdfView,
} from "../../core/src/pdf";
import { areaHighlight, sheetPoint, textHighlights, undoHighlight } from "./pdfAnnotations";

type Tool = "highlight" | "point";
type SheetEvent = PointerEvent<HTMLDivElement>;
const percent = (n: number) => `${(n * 100).toFixed(1)}%`;
const location = ({ x, y }: PdfPoint) => `X ${percent(x)}  Y ${percent(y)}`;
const dimensions = (mark: PdfHighlight) =>
  `${location(mark)}  W ${percent(mark.width)}  H ${percent(mark.height)}`;

export function usePdfAnnotations(
  state: PdfView,
  ready: boolean,
  change: (patch: Pick<PdfView, "point" | "highlights">) => void,
) {
  const { page, point, highlights = [] } = state;
  const [tool, setTool] = useState<Tool>();
  const [draft, setDraft] = useState<PdfHighlight>();
  const [error, setError] = useState("");
  const start = useRef<{ id: number; from: PdfPoint; text: boolean } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const lastSent = useRef(-Infinity);
  const last = highlights.findLast((mark) => mark.page === page);

  // Never carry a pending move across a seek, page turn, zoom or tool change.
  useLayoutEffect(() => {
    setDraft(undefined);
    setError("");
    return () => {
      window.clearTimeout(timer.current);
      start.current = null;
    };
  }, [state, ready, tool]);

  const toggle = (next?: Tool) => {
    setError("");
    setTool(next === tool ? undefined : next);
    if (point) change({ point: undefined });
  };

  const sendPoint = (next: PdfPoint, immediate: boolean) => {
    window.clearTimeout(timer.current);
    if (next.x === point?.x && next.y === point.y) return;
    const send = () => {
      lastSent.current = performance.now();
      change({ point: next });
    };
    // Keep a final sample when the mouse comes to rest between recording ticks.
    const delay = 1000 / 30 - (performance.now() - lastSent.current);
    if (immediate || delay <= 0) send();
    else timer.current = window.setTimeout(send, delay);
  };

  const shortcut = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!ready) return false;
    const key = event.key.toLowerCase();
    if (key === "h" || key === "p") {
      if (!event.repeat) toggle(key === "h" ? "highlight" : "point");
      return true;
    }
    if (tool !== "point" || !key.startsWith("arrow")) return false;
    const box = event.currentTarget.querySelector("[data-pdf-viewport]")!.getBoundingClientRect();
    const sheet = event.currentTarget.querySelector("[data-pdf-sheet]")!.getBoundingClientRect();
    const step = event.shiftKey ? 2 : 12;
    const x = point ? sheet.left + sheet.width * point.x : box.left + box.width / 2;
    const y = point ? sheet.top + sheet.height * point.y : box.top + box.height / 2;
    const dx = step * (Number(key === "arrowright") - Number(key === "arrowleft"));
    const dy = step * (Number(key === "arrowdown") - Number(key === "arrowup"));
    sendPoint(
      sheetPoint(
        sheet,
        Math.max(box.left, Math.min(box.right, x + dx)),
        Math.max(box.top, Math.min(box.bottom, y + dy)),
      ),
      true,
    );
    return true;
  };

  const onPointerDown = (event: SheetEvent) => {
    if (!ready || !tool || !event.isPrimary || event.button !== 0) return;
    event.stopPropagation();
    const sheet = event.currentTarget;
    const from = sheetPoint(sheet.getBoundingClientRect(), event.clientX, event.clientY);
    if (tool === "point") {
      sendPoint(from, true);
      return;
    }
    // Capturing on the page instead of the hit span would retarget mousedown
    // before the browser can start a native text selection.
    const text =
      event.pointerType !== "touch" && !event.altKey && event.target instanceof HTMLSpanElement
        ? event.target
        : null;
    if (!text) event.preventDefault();
    (text ?? sheet).setPointerCapture(event.pointerId);
    setError("");
    start.current = { id: event.pointerId, from, text: !!text };
  };

  const onPointerMove = (event: SheetEvent) => {
    if (!ready || !tool || !event.isPrimary) return;
    const drag = start.current;
    if (tool === "highlight" && (drag?.id !== event.pointerId || drag.text)) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const to = sheetPoint(bounds, event.clientX, event.clientY);
    if (tool === "point") sendPoint(to, false);
    else if (drag) setDraft(areaHighlight(page, drag.from, to, bounds));
  };

  const cancel = () => {
    start.current = null;
    setDraft(undefined);
  };

  const onPointerUp = (event: SheetEvent) => {
    if (!ready || !tool || !event.isPrimary || event.button !== 0) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const to = sheetPoint(bounds, event.clientX, event.clientY);
    if (tool === "point") {
      sendPoint(to, true);
      return;
    }
    const drag = start.current;
    if (!drag || drag.id !== event.pointerId) return;
    cancel();
    let additions: PdfHighlight[] = [];
    if (drag.text) {
      const selection = window.getSelection();
      if (selection?.rangeCount && event.currentTarget.contains(selection.anchorNode)) {
        const range = selection.getRangeAt(0);
        if (!range.collapsed) additions = textHighlights(page, bounds, range.getClientRects());
        selection.removeAllRanges();
      }
    } else {
      const mark = areaHighlight(page, drag.from, to, bounds);
      if (mark) additions.push(mark);
    }
    if (highlights.length + additions.length > PDF_HIGHLIGHT_LIMIT) {
      setError(`Limit of ${PDF_HIGHLIGHT_LIMIT} highlight areas. Undo or clear some marks first.`);
    } else if (additions.length) {
      change({ highlights: [...highlights, ...additions] });
    }
  };

  const undo = () => {
    setError("");
    change({ highlights: undoHighlight(highlights, page) });
  };
  const clear = () => {
    setError("");
    change({ point: undefined, highlights: highlights.filter((mark) => mark.page !== page) });
  };
  const mark = draft ?? last;
  const hint =
    tool === "point"
      ? point
        ? location(point)
        : "Move, touch or use the arrow keys"
      : tool === "highlight"
        ? mark
          ? dimensions(mark)
          : "Drag over text or draw a rectangle"
        : undefined;

  return {
    tool,
    shortcut,
    toggle,
    undo,
    clear,
    canUndo: !!last,
    canClear: !!last || !!point,
    hint,
    error,
    draft,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onLostPointerCapture: cancel,
      onPointerCancel: cancel,
    },
  };
}
