import { useEffect, type RefObject } from "react";
import { NextEditorActorContext } from "../contexts/NextEditorActorContext";
import { selectIsBuffering, selectIsPlaying } from "../core/src/useNextEditor";
import { mapRecordingTimeToMediaTime, type MediaSpan } from "../core/src/utils/mediaSpans";

const DRIFT_THRESHOLD_MS = 250;
/**
 * Dead zone for the one-shot re-anchor on the element's `playing` event.
 * `video.play()` delivers its first frame tens/hundreds of ms after the
 * timeline starts, and the rAF loop's DRIFT_THRESHOLD_MS dead zone would
 * otherwise preserve that startup lag for the whole playback.
 */
const START_SYNC_EPSILON_MS = 50;

/**
 * Drives a camera or a screen clip in `videoRef`'s <video> from the playback timeline, once
 * `source` is set.
 */
export function useTimelineSyncedVideo(
  videoRef: RefObject<HTMLVideoElement | null>,
  source: string | Blob | null,
  {
    cuts,
    startMs,
    active = true,
    rate = 1,
    offsetMs = 0,
    preciseSeek = false,
  }: {
    cuts?: readonly MediaSpan[];
    startMs: number;
    active?: boolean;
    rate?: number;
    offsetMs?: number;
    preciseSeek?: boolean;
  },
): void {
  const actorRef = NextEditorActorContext.useActorRef();
  const isPlaying = NextEditorActorContext.useSelector(selectIsPlaying);

  // Drive the <video> from the playback timeline. Mirrors CursorComponent: read
  // `timeline.currentTime` directly from the actor snapshot inside a rAF loop so
  // playback sync never forces a React re-render. While paused, subscribe
  // imperatively so scrubbing still updates the visible frame.
  //
  // Rebind after a hidden or minimized overlay mounts a fresh element.
  useEffect(() => {
    const video = videoRef.current;
    if (!active || !video || !source) return;

    // Drop any leftover live-preview stream so the recorded blob `src` actually drives the element.
    video.srcObject = null;

    const videoTimeAt = (currentTime: number) => {
      const time = cuts?.length ? mapRecordingTimeToMediaTime(currentTime, cuts) : currentTime;
      return Math.max(0, offsetMs + (time - startMs) * rate);
    };

    const applyTimeline = (threshold = DRIFT_THRESHOLD_MS) => {
      const { currentTime, speed } = actorRef.getSnapshot().context.timeline;
      video.playbackRate = Math.min(16, Math.max(0.0625, speed * rate));
      const targetMs = videoTimeAt(currentTime);
      if (Number.isFinite(targetMs) && Math.abs(video.currentTime * 1000 - targetMs) > threshold) {
        video.currentTime = targetMs / 1000;
      }
    };
    const align = () => applyTimeline(preciseSeek ? 1 : DRIFT_THRESHOLD_MS);
    video.addEventListener("loadedmetadata", align);
    align();

    if (!isPlaying) {
      video.pause();
      const subscription = actorRef.subscribe(() => {
        if (selectIsPlaying(actorRef.getSnapshot())) return;
        align();
      });
      return () => {
        video.removeEventListener("loadedmetadata", align);
        subscription.unsubscribe();
      };
    }

    // Re-anchor once frames are actually flowing. The seek this triggers refires
    // `playing`, but the residual drift is then just the seek latency, which
    // lands inside the epsilon and terminates the cycle.
    const handlePlaying = () => applyTimeline(START_SYNC_EPSILON_MS);
    video.addEventListener("playing", handlePlaying);
    void video.play().catch(() => {});

    let animationFrameId = 0;
    // The timeline can be held for the narration (a slow connection). The camera waits
    // with it, rather than running on and being pulled back every DRIFT_THRESHOLD_MS.
    let heldForNarration = false;
    const syncVideo = () => {
      const held = selectIsBuffering(actorRef.getSnapshot());
      if (held !== heldForNarration) {
        heldForNarration = held;
        if (held) {
          video.pause();
        } else {
          void video.play().catch(() => {});
        }
      }
      applyTimeline();
      animationFrameId = requestAnimationFrame(syncVideo);
    };
    animationFrameId = requestAnimationFrame(syncVideo);

    return () => {
      video.removeEventListener("loadedmetadata", align);
      video.removeEventListener("playing", handlePlaying);
      cancelAnimationFrame(animationFrameId);
    };
  }, [actorRef, cuts, startMs, active, isPlaying, source, rate, offsetMs, preciseSeek]);
}
