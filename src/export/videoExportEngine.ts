import type { Recording } from "../core/src";
import {
  RECORDER_TIMESLICE_MS,
  recorderErrorMessage,
  stopRecorderIfActive,
} from "../core/src/machine/recorderControl";
import {
  getSupportedRecorderMimeType,
  SCREEN_VIDEO_MIME_TYPES,
} from "../core/src/utils/recorderMimeType";
import { fixWebmDuration } from "../core/src/utils/webmDuration";
import { fetchNextEditorUrl } from "../storage/recordingFetch";
import { loadRecordingNarration } from "../storage/recordingSiblingMedia";

const EXPORT_VIDEO_BITS_PER_SECOND = 2_500_000;
const EXPORT_AUDIO_BITS_PER_SECOND = 128_000;

interface CropTargetApi {
  fromElement: (element: Element) => Promise<unknown>;
}

interface CroppableVideoTrack extends MediaStreamTrack {
  cropTo?: (target: unknown) => Promise<void>;
}

function getCropTargetApi(): CropTargetApi | null {
  if (typeof window === "undefined") return null;
  const api = (window as Window & { CropTarget?: CropTargetApi }).CropTarget;
  return api && typeof api.fromElement === "function" ? api : null;
}

/** Whether the browser exposes Chromium's Region Capture (`CropTarget`) API. */
export function isRegionCaptureSupported(): boolean {
  return getCropTargetApi() !== null;
}

/**
 * Attempt to crop a display capture's video track to `element` so export chrome
 * outside the lesson viewport is excluded from the video. Returns `true` when
 * cropping succeeded, `false` when unsupported or declined (e.g. the user picked
 * another tab, a window, or a whole screen instead of the current tab).
 */
export async function tryCropDisplayStream(
  stream: MediaStream,
  element: Element | null,
): Promise<boolean> {
  if (!element) return false;
  const cropTargetApi = getCropTargetApi();
  if (!cropTargetApi) return false;
  const videoTrack = stream.getVideoTracks()[0] as CroppableVideoTrack | undefined;
  if (!videoTrack || typeof videoTrack.cropTo !== "function") return false;
  try {
    const target = await cropTargetApi.fromElement(element);
    await videoTrack.cropTo(target);
    return true;
  } catch {
    return false;
  }
}

export interface PreloadedLessonMedia {
  audioBlob: Blob | null;
  cameraBlob: Blob | null;
}

async function fetchCameraBlob(cameraUrl: string, signal?: AbortSignal): Promise<Blob | null> {
  try {
    const response = /^https?:\/\//i.test(cameraUrl)
      ? await fetchNextEditorUrl(cameraUrl, { signal })
      : await fetch(cameraUrl, { signal });
    if (!response.ok) return null;
    const blob = await response.blob();
    if (blob.size === 0 || blob.type.includes("text/html")) return null;
    return blob;
  } catch (error) {
    if (signal?.aborted) throw error;
    console.warn("Could not preload lesson camera video before export:", error);
    return null;
  }
}

/**
 * Download external narration audio and camera video into memory ahead of export
 * so playback runs from local `blob:` URLs without mid-capture network stalls.
 */
export async function preloadLessonMedia(
  recording: Pick<Recording, "audioBlob" | "audioUrl" | "audioFile" | "cameraBlob" | "cameraUrl">,
  signal?: AbortSignal,
): Promise<PreloadedLessonMedia> {
  const audioPromise =
    recording.audioBlob instanceof Blob
      ? Promise.resolve(recording.audioBlob)
      : recording.audioUrl
        ? loadRecordingNarration(recording)
        : Promise.resolve(null);

  const cameraPromise =
    recording.cameraBlob instanceof Blob
      ? Promise.resolve(recording.cameraBlob)
      : recording.cameraUrl
        ? fetchCameraBlob(recording.cameraUrl, signal)
        : Promise.resolve(null);

  const [audioBlob, cameraBlob] = await Promise.all([audioPromise, cameraPromise]);
  return { audioBlob, cameraBlob };
}

export type ExportAudioSource = "tab" | "narration-fallback" | "none";

export interface LessonVideoExportResult {
  blob: Blob;
  mimeType: string;
  hasAudio: boolean;
  durationMs: number;
}

export interface LessonVideoRecorderOptions {
  /** Pre-acquired display stream from `acquireDisplayStream`. Owned and released by this recorder. */
  displayStream: MediaStream;
  /** Whether the user opted into including audio in the exported video. */
  includeAudio: boolean;
  /** Preloaded narration blob used as a fallback audio track when tab capture provides no audio. */
  narrationBlob?: Blob | null;
  /** Offset between timeline t=0 and the narration start (ms). */
  narrationStartOffsetMs?: number;
  /** Fired if the user stops screen sharing via the browser UI before `stop()` is called. */
  onUnexpectedStop?: (partial: LessonVideoExportResult | null) => void;
  /** Fired if `MediaRecorder` emits a fatal recording error. */
  onError?: (message: string) => void;
  /** Injectable `AudioContext` constructor for unit tests. */
  audioContextCtor?: typeof AudioContext;
}

export interface LessonVideoRecorder {
  prepare: () => Promise<{ hasAudio: boolean; audioSource: ExportAudioSource; mimeType: string }>;
  start: () => void;
  stop: () => Promise<LessonVideoExportResult>;
  cancel: () => void;
}

function stopTrackQuietly(track: MediaStreamTrack): void {
  try {
    track.stop();
  } catch {
    // Track may already be ended.
  }
}

function getAudioContextCtor(override?: typeof AudioContext): typeof AudioContext | null {
  if (override) return override;
  if (typeof window === "undefined") return null;
  return (
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  );
}

/**
 * Self-contained video recorder for exporting an existing lesson during replay.
 *
 * Unlike `screenRecordingActor` (which is coupled to live recording takes inside
 * `editorMachine`), this runs alongside read-only playback and adds a Web Audio
 * narration fallback so browsers that don't expose tab audio on `getDisplayMedia`
 * (or users who uncheck "Share tab audio") still produce a narrated video.
 */
export function createLessonVideoRecorder(
  options: LessonVideoRecorderOptions,
): LessonVideoRecorder {
  const {
    displayStream,
    includeAudio,
    narrationBlob,
    narrationStartOffsetMs = 0,
    onUnexpectedStop,
    onError,
    audioContextCtor,
  } = options;

  let mediaRecorder: MediaRecorder | null = null;
  let audioContext: AudioContext | null = null;
  let fallbackDestination: MediaStreamAudioDestinationNode | null = null;
  let fallbackBuffer: AudioBuffer | null = null;
  let fallbackSource: AudioBufferSourceNode | null = null;
  let mimeType = "";
  let hasAudio = false;
  let audioSource: ExportAudioSource = "none";
  let chunks: Blob[] = [];
  let startedAtPerfMs = 0;
  let stoppedIntentionally = false;
  let cancelled = false;
  let failed = false;
  let pendingStopResolve: ((result: LessonVideoExportResult) => void) | null = null;
  let pendingStopReject: ((error: Error) => void) | null = null;

  const displayVideoTrack = displayStream.getVideoTracks()[0];

  const stopFallbackSource = () => {
    if (fallbackSource) {
      try {
        fallbackSource.stop();
      } catch {
        // Source may not have started or may already be stopped.
      }
      try {
        fallbackSource.disconnect();
      } catch {
        // Ignore disconnect errors.
      }
      fallbackSource = null;
    }
  };

  const cleanup = () => {
    displayVideoTrack?.removeEventListener("ended", handleTrackEnded);
    stopFallbackSource();
    displayStream.getTracks().forEach(stopTrackQuietly);
    if (audioContext && audioContext.state !== "closed") {
      audioContext.close().catch(() => {});
    }
    audioContext = null;
    fallbackDestination = null;
    fallbackBuffer = null;
  };

  const handleTrackEnded = () => {
    if (cancelled || stoppedIntentionally || failed) return;
    stopRecorderIfActive(mediaRecorder);
  };

  const finalizeChunks = async (): Promise<LessonVideoExportResult | null> => {
    if (chunks.length === 0) return null;
    const rawBlob = new Blob(chunks, { type: mimeType });
    if (rawBlob.size === 0) return null;
    const durationMs = startedAtPerfMs > 0 ? Math.max(0, performance.now() - startedAtPerfMs) : 0;
    const blob = mimeType.startsWith("video/webm")
      ? await fixWebmDuration(rawBlob, durationMs)
      : rawBlob;
    return { blob, mimeType, hasAudio, durationMs };
  };

  const prepare: LessonVideoRecorder["prepare"] = async () => {
    mimeType = getSupportedRecorderMimeType(SCREEN_VIDEO_MIME_TYPES);
    if (!mimeType) {
      cleanup();
      throw new Error("This browser does not support recording video.");
    }

    const tracks: MediaStreamTrack[] = [];
    if (displayVideoTrack) {
      tracks.push(displayVideoTrack);
    }

    const tabAudioTracks = includeAudio ? displayStream.getAudioTracks() : [];

    if (tabAudioTracks.length === 1) {
      tracks.push(tabAudioTracks[0]);
      hasAudio = true;
      audioSource = "tab";
    } else if (tabAudioTracks.length > 1) {
      const AudioCtx = getAudioContextCtor(audioContextCtor);
      if (AudioCtx) {
        audioContext = new AudioCtx();
        const destination = audioContext.createMediaStreamDestination();
        for (const track of tabAudioTracks) {
          const source = audioContext.createMediaStreamSource(new MediaStream([track]));
          source.connect(destination);
        }
        const mixedTrack = destination.stream.getAudioTracks()[0];
        if (mixedTrack) {
          tracks.push(mixedTrack);
          hasAudio = true;
          audioSource = "tab";
        }
      } else {
        tracks.push(tabAudioTracks[0]);
        hasAudio = true;
        audioSource = "tab";
      }
    } else if (includeAudio && narrationBlob && narrationBlob.size > 0) {
      // No tab audio came back from getDisplayMedia (Firefox/Safari or unchecked "Share tab audio").
      // Decode the preloaded narration into a dedicated AudioContext stream so the video isn't silent.
      const AudioCtx = getAudioContextCtor(audioContextCtor);
      if (AudioCtx) {
        try {
          audioContext = new AudioCtx();
          if (audioContext.state === "suspended") {
            await audioContext.resume();
          }
          const arrayBuffer = await narrationBlob.arrayBuffer();
          fallbackBuffer = await audioContext.decodeAudioData(arrayBuffer.slice(0));
          fallbackDestination = audioContext.createMediaStreamDestination();
          const fallbackTrack = fallbackDestination.stream.getAudioTracks()[0];
          if (fallbackTrack) {
            tracks.push(fallbackTrack);
            hasAudio = true;
            audioSource = "narration-fallback";
          }
        } catch (error) {
          console.warn("Could not mux fallback narration track; continuing without audio:", error);
          if (audioContext && audioContext.state !== "closed") {
            audioContext.close().catch(() => {});
          }
          audioContext = null;
          fallbackDestination = null;
          fallbackBuffer = null;
        }
      }
    }

    const combinedStream = new MediaStream(tracks);
    chunks = [];

    mediaRecorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond: EXPORT_VIDEO_BITS_PER_SECOND,
      audioBitsPerSecond: EXPORT_AUDIO_BITS_PER_SECOND,
    });

    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    mediaRecorder.onstart = () => {
      startedAtPerfMs = performance.now();
    };

    mediaRecorder.onerror = (event) => {
      if (cancelled || failed) return;
      failed = true;
      const message = recorderErrorMessage(event, "Video export recording failed");
      cleanup();
      if (pendingStopReject) {
        pendingStopReject(new Error(message));
        pendingStopResolve = null;
        pendingStopReject = null;
      } else {
        onError?.(message);
      }
    };

    mediaRecorder.onstop = () => {
      cleanup();
      if (cancelled || failed) return;

      void finalizeChunks().then((result) => {
        if (cancelled) return;
        if (stoppedIntentionally) {
          if (result && pendingStopResolve) {
            pendingStopResolve(result);
          } else if (pendingStopReject) {
            pendingStopReject(new Error("No video data was captured."));
          }
          pendingStopResolve = null;
          pendingStopReject = null;
          return;
        }
        onUnexpectedStop?.(result);
      });
    };

    displayVideoTrack?.addEventListener("ended", handleTrackEnded);

    return { hasAudio, audioSource, mimeType };
  };

  const start: LessonVideoRecorder["start"] = () => {
    if (!mediaRecorder || cancelled || failed) return;
    mediaRecorder.start(RECORDER_TIMESLICE_MS);
    if (
      audioSource === "narration-fallback" &&
      audioContext &&
      fallbackDestination &&
      fallbackBuffer
    ) {
      const source = audioContext.createBufferSource();
      source.buffer = fallbackBuffer;
      source.connect(fallbackDestination);
      const offsetSeconds = Math.max(0, narrationStartOffsetMs) / 1000;
      source.start(audioContext.currentTime + offsetSeconds);
      fallbackSource = source;
    }
  };

  const stop: LessonVideoRecorder["stop"] = () => {
    if (cancelled) {
      return Promise.reject(new Error("Export was cancelled."));
    }
    if (!mediaRecorder || mediaRecorder.state === "inactive") {
      cleanup();
      return finalizeChunks().then((result) => {
        if (!result) throw new Error("No video data was captured.");
        return result;
      });
    }
    stoppedIntentionally = true;
    stopFallbackSource();
    return new Promise<LessonVideoExportResult>((resolve, reject) => {
      pendingStopResolve = resolve;
      pendingStopReject = reject;
      stopRecorderIfActive(mediaRecorder);
    });
  };

  const cancel: LessonVideoRecorder["cancel"] = () => {
    if (cancelled) return;
    cancelled = true;
    chunks = [];
    stopRecorderIfActive(mediaRecorder);
    cleanup();
    if (pendingStopReject) {
      pendingStopReject(new Error("Export was cancelled."));
      pendingStopResolve = null;
      pendingStopReject = null;
    }
  };

  return { prepare, start, stop, cancel };
}
