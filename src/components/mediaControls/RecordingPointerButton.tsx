import { useEffect, useRef, useState } from "react";
import { ScanEye } from "lucide-react";
import { NextEditorActorContext } from "../../contexts/NextEditorActorContext";
import { startTeachingPointer } from "../../core/src/utils/teachingPointer";
import HoverRing from "../hoverRing/HoverRing";

/** Opt in for one explanation. Clicking or typing returns to normal input.
 * The PDF viewer has its own page-anchored pointing tool. */
export default function RecordingPointerButton({
  iconSize,
  className,
}: {
  iconSize: number;
  className: string;
}) {
  const actor = NextEditorActorContext.useActorRef();
  const pdf = NextEditorActorContext.useSelector((state) => !!state.context.pdf?.isOpen);
  const [active, setActive] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!active) return;
    const control = button.current;
    const surface = control
      ?.closest('[data-cursor-replay-target="app"]')
      ?.querySelector('[data-cursor-replay-target="editor-surface"]');
    if (!surface || !control) {
      setActive(false);
      return;
    }
    const stop = startTeachingPointer(surface);
    surface.classList.add("teaching-by-hand");
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    window.addEventListener(
      "pointerdown",
      (event) => {
        if (!control.contains(event.target as Node)) setActive(false);
      },
      options,
    );
    window.addEventListener(
      "keydown",
      (event) => {
        if (event.target === control && (event.key === "Enter" || event.key === " ")) return;
        if (event.key === "Escape") {
          event.stopPropagation();
          event.preventDefault();
        }
        setActive(false);
      },
      options,
    );
    window.addEventListener("blur", () => setActive(false), { signal: controller.signal });
    return () => {
      controller.abort();
      stop();
      surface.classList.remove("teaching-by-hand");
      // Escape does not move the mouse. Record the release at the same
      // pixel so playback also stops pointing before the next gesture.
      const last = actor.getSnapshot().context.session?.lastMousePosition;
      if (last?.pointing === "ring") {
        const { pointing: _ring, ...plain } = last;
        actor.send({ type: "CAPTURE_FRAME", isMouseMovement: true, mousePosition: plain });
      }
    };
  }, [actor, active, pdf]);

  if (pdf) return null;
  return (
    <button
      ref={button}
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => setActive(!active)}
      aria-label="Teaching pointer"
      aria-pressed={active}
      title={active ? "Stop pointing (Esc)" : "Teaching pointer · Move to show where to look"}
      className={`flex items-center justify-center pointer-events-auto transition-colors text-slate-300 hover:text-white aria-pressed:bg-rose-500/15 aria-pressed:text-rose-300 ${className}`}
    >
      <ScanEye size={iconSize} aria-hidden="true" />
      <HoverRing />
    </button>
  );
}
