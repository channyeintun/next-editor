import type { ComponentProps } from "react";
import HoverRing from "./hoverRing/HoverRing";

/** Floating window controls shared by slides and the whiteboard. */
export default function LessonPanelButton({ children, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className="flex size-9 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-black/80"
      {...props}
    >
      {children}
      <HoverRing />
    </button>
  );
}
