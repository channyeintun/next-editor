import { useEffect, useRef, useState, type ReactNode } from "react";
import { ScreenShare } from "lucide-react";
import { screenClipAt, type ScreenClip } from "../core/src/screenClips";
import { allowedRecordingMediaUrl } from "../core/src/utils/mediaUrl";
import { ScreenClipOpenContext } from "../contexts/ScreenClipOpenContext";
import { useLiveTimeValue } from "../hooks/useNextEditorContext";
import { useTimelineSyncedVideo } from "../hooks/useTimelineSyncedVideo";
import { isImeComposingKey } from "../utils/keyboardPlatform";
import LessonPanel from "./LessonPanel";

/** Keep the workspace mounted and replaying behind the clip, without a second cursor. */
export default function ScreenClipPlayback({
  clips,
  children,
  cursor,
}: {
  clips?: readonly ScreenClip[];
  children: ReactNode;
  cursor: ReactNode;
}) {
  const clip = useLiveTimeValue((time) => screenClipAt(clips, time));
  const [dismissed, setDismissed] = useState<ScreenClip>();
  if (dismissed && dismissed !== clip) setDismissed(undefined);
  const open = Boolean(clip && clip !== dismissed);

  return (
    <>
      <ScreenClipOpenContext value={open}>
        <div className="contents" inert={open}>
          {children}
        </div>
      </ScreenClipOpenContext>
      {!open && cursor}
      {clip &&
        (open ? (
          <ScreenClipDialog key={clip.start} clip={clip} onClose={() => setDismissed(clip)} />
        ) : (
          <button
            type="button"
            className="absolute right-4 top-4 z-100 inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100 shadow-lg hover:bg-slate-800"
            onClick={() => setDismissed(undefined)}
          >
            <ScreenShare size={16} aria-hidden="true" />
            Show screen clip
          </button>
        ))}
    </>
  );
}

function ScreenClipDialog({ clip, onClose }: { clip: ScreenClip; onClose: () => void }) {
  const [maximized, setMaximized] = useState(false);
  const source = clip.blob ?? allowedRecordingMediaUrl(clip.url);

  useEffect(() => {
    // Playback leaves focus on the player. Let other dialogs and menus
    // handle their own Escape, including the panel's own header.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || isImeComposingKey(event)) return;
      if (
        event.target instanceof Element &&
        event.target.closest('[role="dialog"], [role="menu"], [role="group"]')
      )
        return;
      event.preventDefault();
      onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-100">
      <LessonPanel
        title="Screen clip"
        positioning="absolute"
        maximized={maximized}
        onToggleMaximized={() => setMaximized(!maximized)}
        onClose={onClose}
      >
        <div className="relative flex min-h-0 flex-1 items-center justify-center bg-black">
          {source ? <ScreenVideo clip={clip} source={source} /> : <ClipUnavailable />}
        </div>
      </LessonPanel>
    </div>
  );
}

function ClipUnavailable() {
  return (
    <p role="status" className="text-sm text-slate-200">
      Screen clip unavailable
    </p>
  );
}

function ScreenVideo({ clip, source }: { clip: ScreenClip; source: Blob | string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const url = typeof source === "string" ? source : URL.createObjectURL(source);
    video.src = url;
    return () => {
      video.pause();
      video.removeAttribute("src");
      video.load();
      if (typeof source !== "string") URL.revokeObjectURL(url);
    };
  }, [source]);

  useTimelineSyncedVideo(videoRef, source, {
    startMs: clip.start,
    offsetMs: clip.offsetMs,
    rate: clip.rate,
    preciseSeek: true,
    active: !failed,
  });

  if (failed) return <ClipUnavailable />;
  return (
    <video
      ref={videoRef}
      className="absolute inset-0 size-full object-contain"
      aria-label="Lesson screen clip"
      muted
      playsInline
      disablePictureInPicture
      preload="auto"
      onError={() => setFailed(true)}
    />
  );
}
