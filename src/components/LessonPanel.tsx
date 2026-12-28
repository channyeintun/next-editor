import { useId, type ReactNode, type Ref } from "react";
import { Maximize2, Minimize2, X } from "lucide-react";
import LessonBackdrop from "./LessonBackdrop";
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
      <LessonBackdrop positioning={positioning} onClose={onClose} />
      <div
        role="dialog"
        aria-labelledby={titleId}
        className={`${positioning} z-100 @container flex flex-col bg-slate-900 motion-safe:transition-[inset] ${
          maximized ? "inset-0" : "inset-x-[5%] top-[max(5%,2.5rem)] bottom-[5%]"
        }`}
      >
        <h2 id={titleId} className="sr-only">
          {title}
        </h2>
        {/* On narrow boards, clear the centered drawing toolbar and the tools
            along the right edge. Escape on the canvas still belongs to Excalidraw. */}
        <div
          className={`absolute z-10 flex items-center gap-1 ${
            maximized
              ? "right-4 top-4 rounded-sm bg-[#11141c]/80 @max-[39rem]:right-12 @max-[39rem]:top-20"
              : "right-0 bottom-full h-10"
          }`}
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
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
      </div>
    </>
  );
}
