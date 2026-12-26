import { useEffect, useRef, useState } from "react";
import { LoaderCircle, ScreenShare, Square } from "lucide-react";
import { NextEditorActorContext } from "../../contexts/NextEditorActorContext";
import { useNextEditorActions } from "../../hooks/useNextEditorContext";
import { acquireDisplayStream } from "../../utils/displayCapture";
import HoverRing from "../hoverRing/HoverRing";

async function chooseScreen() {
  try {
    return await acquireDisplayStream(false, "lessonClip");
  } catch (error) {
    if (error instanceof DOMException && ["NotAllowedError", "AbortError"].includes(error.name)) {
      return null;
    }
    return "failed";
  }
}

export default function ScreenClipButton({
  paused,
  iconSize,
}: {
  paused: boolean;
  iconSize: number;
}) {
  const actor = NextEditorActorContext.useActorRef();
  const { startScreenClip, stopScreenClip } = useNextEditorActions();
  const active = NextEditorActorContext.useSelector((s) => s.context.session?.screenClip);
  const captureError = NextEditorActorContext.useSelector(
    (s) => s.context.session?.screenClipError,
  );
  const [choosing, setChoosing] = useState(false);
  const [pickerError, setPickerError] = useState(false);
  const pending = useRef(false);

  useEffect(
    () => () => {
      pending.current = false;
    },
    [],
  );

  const handleClick = async () => {
    if (active) {
      stopScreenClip();
      return;
    }
    const { session } = actor.getSnapshot().context;
    if (!session || pending.current || paused) return;
    pending.current = true;
    setChoosing(true);
    setPickerError(false);
    const stream = await chooseScreen();
    // The chooser can outlive the button, the take, or even this editor.
    const snapshot = actor.getSnapshot();
    const accepted =
      pending.current && snapshot.status === "active" && snapshot.context.session === session;
    if (pending.current) setChoosing(false);
    pending.current = false;
    if (!accepted) {
      if (stream && stream !== "failed") stream.getTracks().forEach((track) => track.stop());
      return;
    }
    if (!stream) return;
    if (stream === "failed") {
      setPickerError(true);
      return;
    }
    startScreenClip(stream);
  };

  const busy = choosing || active?.stopping;
  const label = choosing
    ? "Choose a screen…"
    : active?.stopping
      ? "Saving clip…"
      : active
        ? "Stop screen clip"
        : "Add screen clip";
  const Icon = busy ? LoaderCircle : active ? Square : ScreenShare;
  const hint = active
    ? "End this clip and keep recording the lesson"
    : paused
      ? "Resume the lesson to add a screen clip"
      : "Include a tab, window, or screen in the lesson using the existing narration";
  return (
    <div className="relative shrink-0 pointer-events-auto">
      <button
        type="button"
        disabled={busy || (paused && !active)}
        onClick={() => void handleClick()}
        aria-label={label}
        title={hint}
        className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
          active
            ? "border-rose-400/60 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
            : "border-slate-700 bg-slate-900/90 text-slate-200 hover:bg-slate-800 hover:text-white"
        }`}
      >
        <Icon
          size={iconSize}
          className={busy ? "animate-spin" : active ? "fill-current" : ""}
          aria-hidden="true"
        />
        <span className="hidden sm:inline">{label}</span>
        <HoverRing />
      </button>
      {!choosing && (pickerError || captureError) ? (
        <p
          role="status"
          className="absolute bottom-full left-0 mb-3 w-64 rounded-md bg-slate-900 px-3 py-2 text-xs text-amber-200 shadow-lg"
        >
          Couldn’t capture the screen clip. Your lesson is still recording.
        </p>
      ) : null}
    </div>
  );
}
