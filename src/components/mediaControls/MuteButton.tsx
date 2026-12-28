import { Volume2, VolumeX } from "lucide-react";
import { NextEditorActorContext } from "../../contexts/NextEditorActorContext";
import { selectVolume } from "../../core/src/useNextEditor";
import HoverRing from "../hoverRing/HoverRing";

export default function MuteButton({
  onClick,
  iconSize,
  className,
}: {
  onClick: () => void;
  iconSize: number;
  className: string;
}) {
  // The icon only changes when the slider crosses zero.
  const muted = NextEditorActorContext.useSelector((state) => selectVolume(state) === 0);
  const Icon = muted ? VolumeX : Volume2;
  const label = muted ? "Unmute" : "Mute";
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`pointer-events-auto flex items-center justify-center text-slate-400 transition-colors hover:text-white ${className}`}
    >
      <Icon size={iconSize} strokeWidth={1.75} aria-hidden="true" />
      <HoverRing />
    </button>
  );
}
