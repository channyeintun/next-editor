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
            className="group absolute top-4 right-4 z-100 inline-flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/80 px-3.5 py-2 text-xs font-semibold text-slate-100 shadow-[0_12px_32px_-4px_rgba(0,0,0,0.55)] backdrop-blur-md transition-all hover:border-teal-300/40 hover:bg-slate-900/90 hover:text-white"
            onClick={() => setDismissed(undefined)}
          >
            <span className="relative flex size-2" aria-hidden="true">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-teal-400 opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex size-2 rounded-full bg-teal-300" />
            </span>
            <ScreenShare
              size={15}
              className="text-teal-300 transition-transform group-hover:scale-105"
              aria-hidden="true"
            />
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

  const aspectWidth = dimensions?.width ?? 16;
  const aspectHeight = dimensions?.height ?? 9;

  return (
    <>
      <div
        aria-hidden="true"
        data-testid="screen-clip-backdrop"
        onClick={onClose}
        className="absolute inset-0 z-90 bg-[radial-gradient(ellipse_at_center,rgba(2,6,23,0.8)_0%,rgba(2,6,23,0.64)_100%)] opacity-0 backdrop-blur-md animate-[fade-in_0.2s_ease-out_forwards] motion-reduce:animate-none motion-reduce:opacity-100"
      />
      {!unavailable && !ready && showLoader ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-95 flex items-center justify-center"
        >
          <div className="flex size-10 items-center justify-center rounded-full border border-white/12 bg-slate-950/75 text-teal-300 shadow-xl backdrop-blur-md">
            <LoaderCircle size={18} className="animate-spin" />
          </div>
        </div>
      ) : null}
      <div
        className={`@container-size pointer-events-none absolute z-100 flex items-center justify-center transition-[inset] duration-250 ease-out motion-reduce:transition-none ${
          maximized ? "inset-1.5 sm:inset-2.5" : "inset-3 sm:inset-[5.5%] lg:inset-[6.5%]"
        }`}
      >
        {unavailable ? (
          <div
            ref={dialogRef}
            role="dialog"
            aria-label="Screen clip"
            className="pointer-events-auto relative flex items-center gap-3.5 rounded-2xl border border-white/12 bg-slate-900/90 py-3.5 pr-3.5 pl-4 text-slate-200 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85)] backdrop-blur-xl animate-[clip-in_0.2s_cubic-bezier(0.16,1,0.3,1)_forwards] motion-reduce:animate-none"
          >
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-white/6 text-slate-400 ring-1 ring-white/10 ring-inset"
            >
              <ScreenShareOff size={16} />
            </span>
            <p role="status" className="pr-1 text-sm font-medium text-slate-200">
              Screen clip unavailable
            </p>
            <button
              type="button"
              aria-label="Close screen clip"
              title="Close screen clip (Esc)"
              onClick={onClose}
              className="flex size-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X size={15} aria-hidden="true" />
              <HoverRing />
            </button>
          </div>
        ) : (
          <div
            ref={dialogRef}
            role="dialog"
            aria-label="Screen clip"
            data-maximized={maximized ? "true" : undefined}
            onDoubleClick={() => setMaximized((current) => !current)}
            style={{
              aspectRatio: `${aspectWidth} / ${aspectHeight}`,
              width: `min(100cqw, calc(100cqh * ${aspectWidth} / ${aspectHeight}))`,
            }}
            className={`group pointer-events-auto relative max-h-full max-w-full overflow-hidden bg-slate-950 shadow-[0_32px_80px_-12px_rgba(0,0,0,0.88),0_14px_32px_-8px_rgba(0,0,0,0.65),0_0_0_1px_rgba(0,0,0,0.55)] transition-[border-radius] duration-250 ease-out motion-reduce:transition-none ${
              maximized ? "rounded-lg sm:rounded-xl" : "rounded-xl sm:rounded-2xl"
            } ${
              ready
                ? "opacity-0 animate-[clip-in_0.22s_cubic-bezier(0.16,1,0.3,1)_forwards] motion-reduce:animate-none motion-reduce:opacity-100"
                : "opacity-0"
            }`}
          >
            <ScreenVideo
              clip={clip}
              source={source}
              onDimensions={setDimensions}
              onFailed={() => setFailed(true)}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-white/14 ring-inset"
            />
            <div
              onDoubleClick={(event) => event.stopPropagation()}
              className="absolute top-2.5 right-2.5 z-10 flex translate-y-0.5 items-center gap-1 rounded-full border border-white/16 bg-slate-950/72 p-1 opacity-0 shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md transition-all duration-150 ease-out group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 pointer-coarse:translate-y-0 pointer-coarse:opacity-100 motion-reduce:transition-none"
            >
              <button
                type="button"
                aria-label="Maximize screen clip"
                aria-pressed={maximized}
                title={maximized ? "Restore screen clip" : "Maximize screen clip"}
                onClick={() => setMaximized((current) => !current)}
                className="flex size-7 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white"
              >
                {maximized ? (
                  <Minimize2 size={14} aria-hidden="true" />
                ) : (
                  <Maximize2 size={14} aria-hidden="true" />
                )}
                <HoverRing />
              </button>
              <button
                type="button"
                aria-label="Close screen clip"
                title="Hide screen clip (Esc)"
                onClick={onClose}
                className="flex size-7 items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white"
              >
                <X size={14} aria-hidden="true" />
                <HoverRing />
              </button>
            </div>
          </div>
        )}
      </div>
    </>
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
      className="block size-full object-cover select-none"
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
