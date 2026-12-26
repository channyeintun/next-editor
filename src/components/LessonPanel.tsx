import { useId, type ReactNode, type Ref } from "react";
import { Maximize2, Minimize2, X } from "lucide-react";
import LessonPanelButton from "./LessonPanelButton";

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
        className={`${positioning} z-100 @container flex flex-col overflow-hidden bg-slate-900 shadow-2xl ring-1 ring-white/10 transition-[inset,border-radius] motion-reduce:transition-none ${
          maximized ? "inset-0 rounded-none" : "inset-[5%] rounded-2xl"
        }`}
      >
        <h2 id={titleId} className="sr-only">
          {title}
        </h2>
        {/* On narrow boards, clear the centered drawing toolbar and the tools
            along the right edge. Escape on the canvas still belongs to Excalidraw. */}
        <div
          className="absolute right-4 top-4 z-10 flex items-center gap-2 @max-[39rem]:right-12 @max-[39rem]:top-20"
          onKeyDown={(event) => {
            if (event.key === "Escape") onClose();
          }}
        >
          <LessonPanelButton
            aria-label={`Maximize ${name}`}
            aria-pressed={maximized}
            title={`${maximized ? "Restore" : "Maximize"} ${name}`}
            onClick={onToggleMaximized}
          >
            {maximized ? <Minimize2 className="size-4.5" /> : <Maximize2 className="size-4.5" />}
          </LessonPanelButton>
          <LessonPanelButton
            ref={closeButtonRef}
            aria-label={`Close ${name}`}
            title={`Close ${name}`}
            onClick={onClose}
          >
            <X className="size-4.5" />
          </LessonPanelButton>
        </div>
        {children}
      </div>
    </>
  );
}
