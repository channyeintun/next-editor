import { fromTypedCallback } from "./fromTypedCallback";
import {
  RECORDER_TIMESLICE_MS,
  recorderErrorMessage,
  stopRecorderIfActive,
  syncRecorderPause,
  type RecorderControlEvent,
} from "./recorderControl";
import {
  CAMERA_VIDEO_MIME_TYPES,
  getSupportedRecorderMimeType,
  SCREEN_VIDEO_MIME_TYPES,
} from "../utils/recorderMimeType";
import { fixWebmDuration } from "../utils/webmDuration";

// This is the keep-forever local file, so budget generously (unlike the session's telephony-grade
// audio). VP9 screencast at 1080p is transparent at ~2.5 Mbps for low-motion text content.
const SCREEN_VIDEO_BITS_PER_SECOND = 2_500_000;
const SCREEN_AUDIO_BITS_PER_SECOND = 128_000;
// Leave headroom for a five-minute lesson clip under the per-file upload limit.
const CLIP_VIDEO_BITS_PER_SECOND = 1_800_000;

export interface ScreenRecordingInput {
  /**
   * Display capture stream from `getDisplayMedia`. The actor OWNS this stream: on teardown it
   * stops every track (video and any tab-audio). Callers that need a track to survive the actor
   * (e.g. the session microphone) must pass a *clone*, not the live track — see `micTrack`.
   */
  stream: MediaStream;
  /**
   * Optional cloned microphone audio track to mux into the video so the file is standalone.
   * Must be a clone: the actor stops it on teardown, and stopping the original would kill the
   * session's own microphone recorder. Absent in external-audio mode (no mic recorder to clone).
   */
  micTrack?: MediaStreamTrack | null;
  /** Injectable AudioContext constructor so jsdom tests can supply a fake. */
  audioContextCtor?: typeof AudioContext;
  /**
   * Monotonic origin of the editor recording this local capture accompanies. The actor computes
   * the start offset from it and carries it on SCREEN_STOPPED, because a late stop from an
   * earlier capture arrives after `context.screen` has moved on.
   */
  sessionStartedAtPerf: number;
  /** Present only for a video-only lesson clip. Reads the uncut media clock. */
  clipClock?: () => number;
}

/** What the machine sends a screen recorder. */
export type ScreenRecordingEvent = RecorderControlEvent;

export type ScreenRecordingEmit =
  | {
      type: "SCREEN_STOPPED";
      actorId: string;
      blob: Blob;
      mimeType: string;
      /** Whether the saved video carries an audio track. */
      hasAudio: boolean;
      /** MediaRecorder start minus `sessionStartedAtPerf`; the only copy of the screen's offset. */
      startOffsetMs: number;
    }
  | { type: "SCREEN_ERROR"; actorId: string; error: string }
  | {
      type: "SCREEN_CLIP_FINISHED";
      clip: { start: number; end: number; blob: Blob };
      error?: never;
    }
  | { type: "SCREEN_CLIP_FINISHED"; clip?: never; error: string };

export interface ScreenCaptureMixResult {
  /** Combined stream: the display video track plus (when any audio source exists) one mixed audio track. */
  stream: MediaStream;
  /** The AudioContext that owns the mix graph, or null when there were no audio sources to mix. */
  audioContext: AudioContext | null;
}

/**
 * Build the stream handed to the screen `MediaRecorder`: the display video track, plus a single
 * mixed audio track combining every available source (tab audio from `getDisplayMedia` and/or a
 * cloned microphone track). Pure and injectable so tests can pass a fake `AudioContext`.
 *
 * With no audio sources (e.g. Firefox display capture + external-audio mode) the result is
 * video-only — still a useful artifact. The caller closes `audioContext` and stops tracks on teardown.
 */
export const buildScreenCaptureStream = (
  display: MediaStream,
  micTrack: MediaStreamTrack | null | undefined,
  options?: { audioContextCtor?: typeof AudioContext },
): ScreenCaptureMixResult => {
  const videoTrack = display.getVideoTracks()[0];
  const audioSources: MediaStreamTrack[] = [
    ...display.getAudioTracks(),
    ...(micTrack ? [micTrack] : []),
  ];

  if (audioSources.length === 0) {
    return {
      stream: new MediaStream(videoTrack ? [videoTrack] : []),
      audioContext: null,
    };
  }

  const AudioContextCtor =
    options?.audioContextCtor ??
    (window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  const audioContext = new AudioContextCtor();
  const destination = audioContext.createMediaStreamDestination();

  for (const track of audioSources) {
    // One node per track: some browsers reject a multi-track MediaStream passed to a single source.
    const source = audioContext.createMediaStreamSource(new MediaStream([track]));
    source.connect(destination);
  }

  const mixedAudioTrack = destination.stream.getAudioTracks()[0];
  return {
    stream: new MediaStream(
      [videoTrack, mixedAudioTrack].filter((track): track is MediaStreamTrack => Boolean(track)),
    ),
    audioContext,
  };
};

/**
 * Screen recording actor — mirrors `cameraRecordingActor`'s lifecycle shape but records a
 * pre-acquired display stream (never self-acquires; `getDisplayMedia` must run in the click
 * handler to keep transient user activation) and muxes available display/tab audio plus an
 * optional microphone clone. External narration is present only when the chosen tab capture
 * supplies it; captures without audio are reported through `hasAudio`.
 *
 * A local recording exits via SCREEN_STOPPED. A lesson clip uses only the display
 * video and exits via SCREEN_CLIP_FINISHED, which the take waits for.
 */
export const screenRecordingActor = fromTypedCallback<
  ScreenRecordingEvent,
  ScreenRecordingInput,
  ScreenRecordingEmit
>(({ sendBack, receive, input, self }) => {
  let mediaRecorder: MediaRecorder | null = null;
  let audioContext: AudioContext | null = null;
  let chunks: Blob[] = [];
  let mimeType = "";
  let hasAudio = false;
  let disposed = false;
  let started = false;
  let failed = false;
  let startedAtPerfMs = 0;
  let clipStart = 0;
  let clipEnd: number | undefined;
  const reportError = (error: string) => {
    if (disposed || failed) return;
    failed = true;
    if (input.clipClock) sendBack({ type: "SCREEN_CLIP_FINISHED", error });
    else sendBack({ type: "SCREEN_ERROR", actorId: self.id, error });
  };
  // The take's pause state, and how long the recorder has spent paused: the file's
  // real length leaves those spans out, and its duration header must too.
  let paused = false;
  let pausedSincePerfMs: number | null = null;
  let pausedTotalMs = 0;

  const syncPauseState = () => {
    const change = syncRecorderPause(mediaRecorder, paused);
    if (change === "paused") {
      pausedSincePerfMs = performance.now();
    } else if (change === "resumed" && pausedSincePerfMs !== null) {
      pausedTotalMs += Math.max(0, performance.now() - pausedSincePerfMs);
      pausedSincePerfMs = null;
    }
  };

  const recordedDurationMs = () => {
    if (startedAtPerfMs <= 0) return 0;
    const now = performance.now();
    const openPauseMs = pausedSincePerfMs === null ? 0 : Math.max(0, now - pausedSincePerfMs);
    return Math.max(0, now - startedAtPerfMs - pausedTotalMs - openPauseMs);
  };

  const stopTrack = (track: MediaStreamTrack) => {
    try {
      track.stop();
    } catch {
      // Track may already be ended (user hit "Stop sharing"); ignore.
    }
  };

  const cleanup = () => {
    // Actor owns the input display stream and the mic clone: stop every track so the browser's
    // "sharing this tab" indicator clears and the cloned mic track is released.
    input.stream.getTracks().forEach(stopTrack);
    if (input.micTrack) {
      stopTrack(input.micTrack);
    }
    if (audioContext && audioContext.state !== "closed") {
      audioContext.close().catch(() => {});
    }
    audioContext = null;
  };

  // The user can end the share at any time via the browser's own "Stop sharing" UI. That fires
  // "ended" on the display video track — treat it as an early but valid stop: finalize the video
  // (a shorter file) without touching the session recording, which keeps going.
  const displayVideoTrack = input.stream.getVideoTracks()[0];
  const handleTrackEnded = () => stopRecording();
  displayVideoTrack?.addEventListener("ended", handleTrackEnded);

  const startRecording = () => {
    if (started || mediaRecorder) {
      return;
    }
    started = true;

    try {
      if (!displayVideoTrack || displayVideoTrack.readyState === "ended") {
        throw new Error("Screen sharing ended before capture started");
      }
      mimeType = getSupportedRecorderMimeType(
        input.clipClock ? CAMERA_VIDEO_MIME_TYPES : SCREEN_VIDEO_MIME_TYPES,
      );
      if (!mimeType) throw new Error("No supported video MIME type found");

      // Lesson narration already has its own track. Never mux a mic or a
      // display audio track into a clip, even if the caller supplied one.
      const mix = input.clipClock
        ? { stream: new MediaStream([displayVideoTrack]), audioContext: null }
        : buildScreenCaptureStream(input.stream, input.micTrack, {
            audioContextCtor: input.audioContextCtor,
          });
      audioContext = mix.audioContext;
      // Reported on SCREEN_STOPPED; the host decides how to surface a silent file.
      hasAudio = mix.stream.getAudioTracks().length > 0;

      mediaRecorder = new MediaRecorder(mix.stream, {
        mimeType,
        videoBitsPerSecond: input.clipClock
          ? CLIP_VIDEO_BITS_PER_SECOND
          : SCREEN_VIDEO_BITS_PER_SECOND,
        ...(input.clipClock ? {} : { audioBitsPerSecond: SCREEN_AUDIO_BITS_PER_SECOND }),
      });

      chunks = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        if (disposed || failed) {
          cleanup();
          return;
        }

        const rawBlob = new Blob(chunks, { type: mimeType });
        // MediaRecorder WebM has no Duration header (Chromium issue 642012), so players can't build a
        // seek bar. Inject the measured wall-clock length before handing the file off. MP4 already
        // carries a duration; a non-WebM/failed patch falls back to the raw blob (see fixWebmDuration).
        const end = clipEnd ?? input.clipClock?.() ?? 0;
        const durationMs = input.clipClock ? end - clipStart : recordedDurationMs();
        const finalize = mimeType.startsWith("video/webm")
          ? fixWebmDuration(rawBlob, durationMs)
          : Promise.resolve(rawBlob);
        const startOffsetMs =
          startedAtPerfMs > 0 && Number.isFinite(input.sessionStartedAtPerf)
            ? Math.max(0, startedAtPerfMs - input.sessionStartedAtPerf)
            : 0;

        // Duration repair can read a large blob. Release the browser capture
        // indicator and audio graph before awaiting it; the actor no longer
        // needs any live media resources after MediaRecorder has stopped.
        cleanup();
        finalize.then((blob) => {
          if (!disposed) {
            if (input.clipClock) {
              if (end > clipStart && blob.size > 0) {
                sendBack({ type: "SCREEN_CLIP_FINISHED", clip: { start: clipStart, end, blob } });
              } else {
                reportError("The screen clip was empty");
              }
              return;
            }
            sendBack({
              type: "SCREEN_STOPPED",
              actorId: self.id,
              blob,
              mimeType,
              hasAudio,
              startOffsetMs,
            });
          }
        });
      };

      mediaRecorder.onstart = () => {
        if (!disposed && !failed) {
          startedAtPerfMs = performance.now();
          syncPauseState();
        }
      };

      mediaRecorder.onerror = (event: Event) => {
        reportError(recorderErrorMessage(event, "Screen recording error"));
        cleanup();
      };

      clipStart = input.clipClock?.() ?? 0;
      mediaRecorder.start(RECORDER_TIMESLICE_MS);
    } catch (error) {
      reportError(error instanceof Error ? error.message : "Failed to start screen recording");
      cleanup();
    }
  };

  const stopRecording = () => {
    // Stamp the request, before the asynchronous recorder flush and WebM repair.
    clipEnd ??= input.clipClock?.();
    stopRecorderIfActive(mediaRecorder);
  };

  receive((event) => {
    switch (event.type) {
      case "START":
        startRecording();
        break;
      case "STOP":
        stopRecording();
        break;
      case "PAUSE":
        paused = true;
        syncPauseState();
        break;
      case "RESUME":
        paused = false;
        syncPauseState();
        break;
    }
  });

  return () => {
    disposed = true;
    displayVideoTrack?.removeEventListener("ended", handleTrackEnded);
    stopRecorderIfActive(mediaRecorder);
    cleanup();
  };
});
