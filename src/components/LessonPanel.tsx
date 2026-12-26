import { useId, type ReactNode, type Ref } from "react";
import { Maximize2, Minimize2, X } from "lucide-react";
import HoverRing from "./hoverRing/HoverRing";

interface LessonPanelProps {
  title: string;
  positioning: "fixed" | "absolute";
  maximized: boolean;
  onToggleMaximized: () => void;
  onClose: () => void;
  closeButtonRef?: Ref<HTMLButtonElement>;
  children: ReactNode;
}

/** A dialog over the workspace. The lesson controls and captions stay above it. */
export default function LessonPanel({
  title,
  positioning,
  maximized,
  onToggleMaximized,
  onClose,
  closeButtonRef,
  children,
}: LessonPanelProps) {
  const titleId = useId();
  const name = title.toLowerCase();
  return (
    <>
      <div
        className={`${positioning} inset-0 z-90 bg-[#0b0d12]/90 opacity-0 animate-[fade-in_0.2s_ease-out_forwards] motion-reduce:animate-none motion-reduce:opacity-100`}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-labelledby={titleId}
        className={`${positioning} z-100 flex flex-col overflow-hidden bg-slate-900 shadow-2xl transition-[inset,border-radius] motion-reduce:transition-none ${
          maximized ? "inset-0 rounded-none" : "inset-[5%] rounded-2xl"
        }`}
      >
        {/* The content can own Escape, for example to cancel a whiteboard stroke. */}
        <div
          className="flex items-center justify-between px-4 py-2 bg-[#11141c] border-b border-white/10 shrink-0"
          onKeyDown={(event) => {
            if (event.key === "Escape") onClose();
          }}
        >
          <h2 id={titleId} className="text-xs font-bold text-slate-300 uppercase tracking-wider">
            {title}
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={`Maximize ${name}`}
              aria-pressed={maximized}
              title={`${maximized ? "Restore" : "Maximize"} ${name}`}
              onClick={onToggleMaximized}
              className="flex size-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
            >
              {maximized ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              <HoverRing />
            </button>
            <button
              ref={closeButtonRef}
              type="button"
              aria-label={`Close ${name}`}
              onClick={onClose}
              className="flex size-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
            >
              <X size={16} />
              <HoverRing />
            </button>
          </div>
        </div>
        {children}
      </div>
    </>
  );
}
