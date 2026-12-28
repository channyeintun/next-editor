import type { ComponentProps } from "react";
import HoverRing from "./hoverRing/HoverRing";

/** Floating window controls shared by slides and the whiteboard. */
export default function LessonPanelButton({ children, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className="flex size-8 items-center justify-center rounded-sm text-slate-300 transition-colors enabled:hover:bg-[#273449] enabled:hover:text-white disabled:opacity-40"
      {...props}
    >
      {children}
      <HoverRing />
    </button>
  );
}
