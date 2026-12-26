import { useEffect, useRef, useState, type ReactNode } from "react";
import { screenClipAt, type ScreenClip } from "../core/src/screenClips";
import { allowedRecordingMediaUrl } from "../core/src/utils/mediaUrl";
import { useLiveTimeValue } from "../hooks/useNextEditorContext";
import { useTimelineSyncedVideo } from "../hooks/useTimelineSyncedVideo";

/** Leave the editor replay running underneath. Its cursor would duplicate the captured pointer. */
export default function ScreenClipPlayback({
  clips,
  children,
}: {
  clips: readonly ScreenClip[];
  children: ReactNode;
}) {
  const clip = useLiveTimeValue((time) => screenClipAt(clips, time));
  if (!clip) return children;
  const source = clip.blob ?? allowedRecordingMediaUrl(clip.url);
  if (!source) return <ClipUnavailable />;
  return <ScreenVideo key={clip.start} clip={clip} source={source} />;
}

function ClipUnavailable() {
  return (
    <p
      role="status"
      className="absolute left-1/2 top-4 z-101 -translate-x-1/2 rounded-md bg-slate-950/90 px-3 py-2 text-sm text-slate-200"
    >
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
      className="absolute inset-0 z-100 size-full bg-black object-contain"
      aria-label="Lesson screen clip"
      muted
      playsInline
      disablePictureInPicture
      preload="auto"
      onError={() => setFailed(true)}
    />
  );
}
