import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { LoaderCircle, Maximize2, Minimize2, ScreenShare, ScreenShareOff, X } from "lucide-react";
import { screenClipAt, type ScreenClip } from "../core/src/screenClips";
import { allowedRecordingMediaUrl } from "../core/src/utils/mediaUrl";
import { ScreenClipOpenContext } from "../contexts/ScreenClipOpenContext";
import { useLiveTimeValue } from "../hooks/useNextEditorContext";
import { useTimelineSyncedVideo } from "../hooks/useTimelineSyncedVideo";
import { isImeComposingKey } from "../utils/keyboardPlatform";
import HoverRing from "./hoverRing/HoverRing";
import LessonBackdrop from "./LessonBackdrop";
import { lessonMediaLayout } from "./lessonMediaLayout";
import LessonPanelButton from "./LessonPanelButton";

interface ClipDimensions {
  width: number;
  height: number;
}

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
            className="absolute top-4 right-4 z-100 inline-flex items-center gap-2 rounded-sm bg-[#11141c]/90 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-[#273449] hover:text-white"
            onClick={() => setDismissed(undefined)}
          >
            <ScreenShare size={16} className="text-sky-300" aria-hidden="true" />
            Show screen clip
            <HoverRing />
          </button>
        ))}
    </>
  );
}

function ScreenClipDialog({ clip, onClose }: { clip: ScreenClip; onClose: () => void }) {
  const source = clip.blob ?? allowedRecordingMediaUrl(clip.url);
  const sourceKey = typeof source === "string" ? source : source ? "blob" : "none";
  return <ScreenClipModal key={sourceKey} clip={clip} source={source} onClose={onClose} />;
}

function ScreenClipModal({
  clip,
  source,
  onClose,
}: {
  clip: ScreenClip;
  source: Blob | string | null;
  onClose: () => void;
}) {
  const [maximized, setMaximized] = useState(false);
  const [dimensions, setDimensions] = useState<ClipDimensions | null>(null);
  const [failed, setFailed] = useState(false);
  const [showLoader, setShowLoader] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  const unavailable = !source || failed;
  const ready = dimensions !== null;

  useEffect(() => {
    if (unavailable || ready) return;
    const timer = window.setTimeout(() => setShowLoader(true), 180);
    return () => window.clearTimeout(timer);
  }, [unavailable, ready]);

  useEffect(() => {
    // Playback leaves focus on the player. Let other dialogs and menus handle
    // their own Escape, while Escape inside this clip's controls still closes it.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || isImeComposingKey(event)) return;
      const enclosingOverlay =
        event.target instanceof Element
          ? event.target.closest('[role="dialog"], [role="menu"], [role="group"]')
          : null;
      if (enclosingOverlay && enclosingOverlay !== dialogRef.current) return;
      event.preventDefault();
      onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const layout = lessonMediaLayout(dimensions, maximized);

  return (
    // Keep the backdrop above any lesson overlay still playing in the inert workspace.
    <div className="absolute inset-0 z-100">
      <LessonBackdrop onClose={onClose} />
      {!unavailable && !ready && showLoader && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-95 flex items-center justify-center"
        >
          <LoaderCircle size={24} className="text-sky-300 motion-safe:animate-spin" />
        </div>
      )}
      <div className={`absolute ${layout.wrapper}`}>
        {unavailable ? (
          <div
            ref={dialogRef}
            role="dialog"
            aria-label="Screen clip"
            className="pointer-events-auto flex items-center gap-3 bg-slate-900 py-2 pr-2 pl-4 text-slate-200"
          >
            <ScreenShareOff size={16} aria-hidden="true" />
            <p role="status" className="text-sm font-medium">
              Screen clip unavailable
            </p>
            <LessonPanelButton
              aria-label="Close screen clip"
              title="Close screen clip (Esc)"
              onClick={onClose}
            >
              <X className="size-4.5" />
            </LessonPanelButton>
          </div>
        ) : (
          <div
            ref={dialogRef}
            role="dialog"
            aria-label="Screen clip"
            data-maximized={maximized ? "true" : undefined}
            onDoubleClick={() => setMaximized((current) => !current)}
            style={layout.style}
            className={`${layout.frame} ${
              ready ? "motion-safe:animate-[clip-in_200ms_ease-out]" : "opacity-0"
            }`}
          >
            <ScreenVideo
              clip={clip}
              source={source}
              onDimensions={setDimensions}
              onFailed={() => setFailed(true)}
            />
            <div onDoubleClick={(event) => event.stopPropagation()} className={layout.controls}>
              <LessonPanelButton
                aria-label="Maximize screen clip"
                aria-pressed={maximized}
                title={maximized ? "Restore screen clip" : "Maximize screen clip"}
                onClick={() => setMaximized((current) => !current)}
              >
                {maximized ? (
                  <Minimize2 className="size-4.5" />
                ) : (
                  <Maximize2 className="size-4.5" />
                )}
              </LessonPanelButton>
              <LessonPanelButton
                aria-label="Close screen clip"
                title="Hide screen clip (Esc)"
                onClick={onClose}
              >
                <X className="size-4.5" />
              </LessonPanelButton>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ScreenVideo({
  clip,
  source,
  onDimensions,
  onFailed,
}: {
  clip: ScreenClip;
  source: Blob | string;
  onDimensions: Dispatch<SetStateAction<ClipDimensions | null>>;
  onFailed: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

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
    active: true,
  });

  const syncDimensions = (video: HTMLVideoElement, allowFallback = false) => {
    if (video.videoWidth > 0 && video.videoHeight > 0) {
      const width = video.videoWidth;
      const height = video.videoHeight;
      onDimensions((prev) =>
        prev?.width === width && prev.height === height ? prev : { width, height },
      );
    } else if (allowFallback) {
      onDimensions((prev) => prev ?? { width: 16, height: 9 });
    }
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const handleResize = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        const width = video.videoWidth;
        const height = video.videoHeight;
        onDimensions((prev) =>
          prev?.width === width && prev.height === height ? prev : { width, height },
        );
      }
    };
    video.addEventListener("resize", handleResize);
    return () => video.removeEventListener("resize", handleResize);
  }, [onDimensions]);

  return (
    <video
      ref={videoRef}
      className="block size-full object-contain select-none"
      aria-label="Lesson screen clip"
      muted
      playsInline
      disablePictureInPicture
      preload="auto"
      onLoadedMetadata={(event) => syncDimensions(event.currentTarget)}
      onLoadedData={(event) => syncDimensions(event.currentTarget, true)}
      onError={onFailed}
    />
  );
}
