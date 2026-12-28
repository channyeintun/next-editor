import type { LucideIcon } from "lucide-react";
import HoverRing from "../hoverRing/HoverRing";
import { recordingOptionClass } from "./barClasses";

/** Switch the camera or screen on or off for the next take. */
const RecordingOptionToggle = ({
  tour,
  label,
  on,
  onToggle,
  icon,
  title,
}: {
  /** The product tour's anchor for this option. */
  tour: string;
  label: string;
  on: boolean;
  onToggle: () => void;
  icon: { on: LucideIcon; off: LucideIcon };
  title: { on: string; off: string };
}) => {
  const OnIcon = icon.on;
  const OffIcon = icon.off;
  return (
    <button
      data-tour={tour}
      type="button"
      onClick={onToggle}
      aria-pressed={on}
      // The name stays the label when narrow screens hide it; the title describes the state.
      aria-label={label}
      title={on ? title.on : title.off}
      className={recordingOptionClass(on)}
    >
      {on ? <OnIcon size={14} aria-hidden="true" /> : <OffIcon size={14} aria-hidden="true" />}
      <span className="hidden sm:inline">{label}</span>
      <HoverRing />
    </button>
  );
};

export default RecordingOptionToggle;
