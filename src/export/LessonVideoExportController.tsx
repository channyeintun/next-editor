import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { Link } from "react-router";
import { useSelector } from "@xstate/store-react";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  SlidersHorizontal,
  Subtitles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { OwnedLesson } from "@next-editor/infra";
import { captionTrackLabel, selectCaptionTrack } from "../captions/captionTracks";
import { useCaptionStore, useCaptionStoreTrigger } from "../hooks/useCaptionStore";
import {
  useLiveTimeValue,
  useNextEditorActions,
  useNextEditorMetadata,
  useNextEditorPlayback,
} from "../hooks/useNextEditorContext";
import { cameraOverlayStore, selectCameraOverlayVisible } from "../stores/cameraOverlayStore";
import { lessonVideoFilename, saveLessonVideoLocally } from "../storage/screenRecordingSave";
import { acquireDisplayStream, isScreenCaptureSupported } from "../utils/displayCapture";
import { formatPlaybackTime } from "../utils/formatPlaybackTime";
import {
  createLessonVideoRecorder,
  isRegionCaptureSupported,
  preloadLessonMedia,
  tryCropDisplayStream,
  type ExportAudioSource,
  type LessonVideoExportResult,
  type LessonVideoRecorder,
} from "./videoExportEngine";

const FINALIZE_TAIL_MS = 250;

type ExportPhase =
  | { kind: "idle" }
  | { kind: "requesting" }
  | {
      kind: "recording";
      cropped: boolean;
      audioSource: ExportAudioSource;
      tabHiddenWarning: boolean;
    }
  | { kind: "finalizing"; cropped: boolean }
  | {
      kind: "completed";
      filename: string;
      hasAudio: boolean;
      requestedAudio: boolean;
      tabHiddenWarning: boolean;
    }
  | {
      kind: "interrupted";
      partial: LessonVideoExportResult | null;
    }
  | { kind: "error"; message: string };

interface PreloadState {
  recordingId: string | null;
  status: "idle" | "loading" | "ready" | "error";
  error: string | null;
}

export interface LessonVideoExportControllerProps {
  lesson: OwnedLesson;
  libraryHref: string;
  captureAreaRef: RefObject<HTMLDivElement | null>;
  showPlayerBar: boolean;
  onShowPlayerBarChange: (show: boolean) => void;
  onExportActiveChange: (active: boolean) => void;
}

/**
 * Pure async helper kept outside the component so React Compiler compiles
 * `LessonVideoExportController` without try/finally bailouts.
 */
async function acquireAndPrepareExport(params: {
  includeAudio: boolean;
  captureElement: HTMLDivElement | null;
  narrationBlob: Blob | null;
  narrationStartOffsetMs: number;
  onUnexpectedStop: (partial: LessonVideoExportResult | null) => void;
  onError: (message: string) => void;
}): Promise<
  | {
      status: "ok";
      recorder: LessonVideoRecorder;
      cropped: boolean;
      hasAudio: boolean;
      audioSource: ExportAudioSource;
    }
  | { status: "cancelled" }
  | { status: "error"; message: string }
> {
  let displayStream: MediaStream;
  try {
    displayStream = await acquireDisplayStream(params.includeAudio);
  } catch (error) {
    // User dismissed the browser's share picker — return cleanly to idle.
    if (
      error instanceof DOMException &&
      (error.name === "NotAllowedError" || error.name === "AbortError")
    ) {
      return { status: "cancelled" };
    }
    return {
      status: "error",
      message: error instanceof Error ? error.message : "Could not start screen capture.",
    };
  }

  const cropped = await tryCropDisplayStream(displayStream, params.captureElement);
  const recorder = createLessonVideoRecorder({
    displayStream,
    includeAudio: params.includeAudio,
    narrationBlob: params.narrationBlob,
    narrationStartOffsetMs: params.narrationStartOffsetMs,
    onUnexpectedStop: params.onUnexpectedStop,
    onError: params.onError,
  });

  try {
    const info = await recorder.prepare();
    return {
      status: "ok",
      recorder,
      cropped,
      hasAudio: info.hasAudio,
      audioSource: info.audioSource,
    };
  } catch (error) {
    recorder.cancel();
    return {
      status: "error",
      message: error instanceof Error ? error.message : "Failed to initialize video recorder.",
    };
  }
}

async function stopRecorderWithTail(
  recorder: LessonVideoRecorder,
): Promise<
  { status: "ok"; result: LessonVideoExportResult } | { status: "error"; message: string }
> {
  await new Promise((resolve) => window.setTimeout(resolve, FINALIZE_TAIL_MS));
  try {
    const result = await recorder.stop();
    return { status: "ok", result };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "Failed to finalize video recording.",
    };
  }
}

function nextAnimationFrame(): Promise<void> {
  return new Promise((resolve) => window.requestAnimationFrame(() => resolve()));
}

function ToggleChip({
  checked,
  disabled,
  onChange,
  icon,
  label,
  title,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  icon: React.ReactNode;
  label: string;
  title?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      title={title}
      onClick={() => onChange(!checked)}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        checked && !disabled
          ? "border-pinata-purple/60 bg-pinata-purple/20 text-white"
          : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export default function LessonVideoExportController({
  lesson,
  libraryHref,
  captureAreaRef,
  showPlayerBar,
  onShowPlayerBarChange,
  onExportActiveChange,
}: LessonVideoExportControllerProps) {
  const { currentRecording, hasEnded } = useNextEditorMetadata();
  const { durationMs, editorActor } = useNextEditorPlayback();
  const { play, pause, seekTo, setPlaybackSpeed, setVolume, extendRecording } =
    useNextEditorActions();

  const {
    enabled: captionsEnabled,
    trackId: captionTrackId,
    language: captionLanguage,
  } = useCaptionStore();
  const captionTrigger = useCaptionStoreTrigger();
  const cameraVisible = useSelector(cameraOverlayStore, (s) =>
    selectCameraOverlayVisible(s.context),
  );

  const [includeAudio, setIncludeAudio] = useState(true);
  const [phase, setPhase] = useState<ExportPhase>({ kind: "idle" });
  const [preload, setPreload] = useState<PreloadState>({
    recordingId: null,
    status: "idle",
    error: null,
  });

  const recorderRef = useRef<LessonVideoRecorder | null>(null);
  const narrationBlobRef = useRef<Blob | null>(null);
  const requestedAudioRef = useRef(true);
  const tabHiddenRef = useRef(false);
  const finalizingRef = useRef(false);

  const screenSupported = isScreenCaptureSupported();
  const regionCaptureSupported = isRegionCaptureSupported();

  const captionTracks = currentRecording?.captions ?? [];
  const hasCaptions = captionTracks.length > 0;
  const activeCaptionTrack = selectCaptionTrack(captionTracks, {
    trackId: captionTrackId,
    language: captionLanguage,
  });
  const hasCamera = Boolean(
    currentRecording?.cameraBlob || currentRecording?.cameraUrl || currentRecording?.cameraFile,
  );
  const hasAudio = Boolean(
    currentRecording?.audioBlob ||
    currentRecording?.audioUrl ||
    currentRecording?.audioFile ||
    currentRecording?.audioSource === "external",
  );

  const isStreamReady = Boolean(currentRecording && currentRecording.streamFinalized !== false);
  const isRecordingPhase = phase.kind === "recording";
  const isBusyPhase =
    phase.kind === "requesting" || phase.kind === "recording" || phase.kind === "finalizing";

  // Inform the parent route when pointer interaction over the editor should be blocked.
  useEffect(() => {
    onExportActiveChange(isRecordingPhase || phase.kind === "finalizing");
  }, [isRecordingPhase, phase.kind, onExportActiveChange]);

  // Preload narration audio and camera video into memory once the .ne stream finalizes
  // so playback never stalls on network buffering during capture.
  const recordingId = currentRecording?.id ?? null;
  const recordingAudioUrl = currentRecording?.audioUrl;
  const recordingCameraUrl = currentRecording?.cameraUrl;
  const hasAudioBlobInMemory = currentRecording?.audioBlob instanceof Blob;
  const hasCameraBlobInMemory = currentRecording?.cameraBlob instanceof Blob;

  useEffect(() => {
    if (!currentRecording || !isStreamReady || !recordingId) return;

    if (hasAudioBlobInMemory && currentRecording.audioBlob instanceof Blob) {
      narrationBlobRef.current = currentRecording.audioBlob;
    }

    const needsAudio = !hasAudioBlobInMemory && Boolean(recordingAudioUrl);
    const needsCamera = !hasCameraBlobInMemory && Boolean(recordingCameraUrl);
    if (!needsAudio && !needsCamera) {
      setPreload((prev) =>
        prev.recordingId === recordingId && prev.status === "ready" && prev.error === null
          ? prev
          : { recordingId, status: "ready", error: null },
      );
      return;
    }

    const controller = new AbortController();
    setPreload({ recordingId, status: "loading", error: null });

    void preloadLessonMedia(currentRecording, controller.signal).then(
      ({ audioBlob, cameraBlob }) => {
        if (controller.signal.aborted) return;
        if (audioBlob) {
          narrationBlobRef.current = audioBlob;
        }
        const latest = editorActor.getSnapshot().context.recording;
        if (latest && latest.id === recordingId && (audioBlob || cameraBlob)) {
          extendRecording({
            ...latest,
            ...(audioBlob ? { audioBlob, audioUrl: undefined } : {}),
            ...(cameraBlob ? { cameraBlob, cameraUrl: undefined } : {}),
          });
        }
        setPreload({ recordingId, status: "ready", error: null });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        const message =
          error instanceof Error ? error.message : "Could not load lesson audio before export.";
        setPreload({ recordingId, status: "error", error: message });
      },
    );

    return () => {
      controller.abort();
    };
  }, [
    isStreamReady,
    recordingId,
    recordingAudioUrl,
    recordingCameraUrl,
    hasAudioBlobInMemory,
    hasCameraBlobInMemory,
    currentRecording,
    editorActor,
    extendRecording,
  ]);

  // Clean up any live recorder if the user navigates away mid-export.
  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
      recorderRef.current = null;
    };
  }, []);

  // Track if the browser tab is hidden while recording (backgrounded tabs throttle rAF).
  useEffect(() => {
    if (!isRecordingPhase) return;
    const handleVisibility = () => {
      if (document.hidden) {
        tabHiddenRef.current = true;
        setPhase((prev) =>
          prev.kind === "recording" ? { ...prev, tabHiddenWarning: true } : prev,
        );
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [isRecordingPhase]);

  const cancelExport = () => {
    finalizingRef.current = false;
    recorderRef.current?.cancel();
    recorderRef.current = null;
    pause();
    seekTo(0);
    setPhase({ kind: "idle" });
  };

  // Block playback keyboard shortcuts while recording, except Escape to cancel.
  useEffect(() => {
    if (!isRecordingPhase) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        cancelExport();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isRecordingPhase]);

  // Automatically finalize and download when playback reaches the end of the lesson.
  useEffect(() => {
    if (!hasEnded || phase.kind !== "recording" || finalizingRef.current) return;
    const recorder = recorderRef.current;
    if (!recorder) return;

    finalizingRef.current = true;
    const cropped = phase.cropped;
    setPhase({ kind: "finalizing", cropped });

    void stopRecorderWithTail(recorder).then((outcome) => {
      recorderRef.current = null;
      finalizingRef.current = false;
      if (outcome.status === "error") {
        setPhase({ kind: "error", message: outcome.message });
        return;
      }
      const { result } = outcome;
      const filename = lessonVideoFilename(
        lesson.slug,
        result.mimeType,
        new Date(),
        result.hasAudio,
      );
      saveLessonVideoLocally({
        blob: result.blob,
        mimeType: result.mimeType,
        slug: lesson.slug,
        hasAudio: result.hasAudio,
      });
      setPhase({
        kind: "completed",
        filename,
        hasAudio: result.hasAudio,
        requestedAudio: requestedAudioRef.current,
        tabHiddenWarning: tabHiddenRef.current,
      });
    });
  }, [hasEnded, phase, lesson.slug]);

  const handleToggleCaptions = (next: boolean) => {
    captionTrigger.setEnabled({ enabled: next });
  };

  const handleSelectCaptionTrack = (nextTrackId: string) => {
    const picked = captionTracks.find((track) => track.id === nextTrackId);
    if (!picked) return;
    captionTrigger.selectTrack({ trackId: picked.id, language: picked.language });
    if (!captionsEnabled) {
      captionTrigger.setEnabled({ enabled: true });
    }
  };

  const handleToggleCamera = (next: boolean) => {
    cameraOverlayStore.trigger.setVisible({ visible: next });
    if (next) {
      cameraOverlayStore.trigger.setMinimized({ minimized: false });
    }
  };

  const handleStartExport = async () => {
    if (!screenSupported || !isStreamReady || !currentRecording || isBusyPhase) return;

    const wantAudio = includeAudio && hasAudio;
    requestedAudioRef.current = wantAudio;
    tabHiddenRef.current = false;
    finalizingRef.current = false;
    setPhase({ kind: "requesting" });

    // `acquireDisplayStream` runs as the first await inside this click handler
    // so the browser preserves transient user activation.
    const prepared = await acquireAndPrepareExport({
      includeAudio: wantAudio,
      captureElement: captureAreaRef.current,
      narrationBlob: narrationBlobRef.current,
      narrationStartOffsetMs: currentRecording.audioStartOffsetMs ?? 0,
      onUnexpectedStop: (partial) => {
        recorderRef.current = null;
        finalizingRef.current = false;
        pause();
        setPhase({ kind: "interrupted", partial });
      },
      onError: (message) => {
        recorderRef.current = null;
        finalizingRef.current = false;
        pause();
        setPhase({ kind: "error", message });
      },
    });

    if (prepared.status === "cancelled") {
      setPhase({ kind: "idle" });
      return;
    }
    if (prepared.status === "error") {
      setPhase({ kind: "error", message: prepared.message });
      return;
    }

    recorderRef.current = prepared.recorder;

    // Normalize playback state for export without touching persisted user preferences.
    pause();
    setPlaybackSpeed(1);
    setVolume(wantAudio ? 1 : 0);
    seekTo(0);

    setPhase({
      kind: "recording",
      cropped: prepared.cropped,
      audioSource: prepared.audioSource,
      tabHiddenWarning: false,
    });

    // Wait a frame so Monaco, overlays, and (when uncropped) hidden toolbar settle at t = 0.
    await nextAnimationFrame();
    await nextAnimationFrame();

    if (recorderRef.current !== prepared.recorder) return;

    prepared.recorder.start();
    play();
  };

  const handleDownloadPartial = () => {
    if (phase.kind !== "interrupted" || !phase.partial) return;
    const { blob, mimeType, hasAudio: partialHasAudio } = phase.partial;
    saveLessonVideoLocally({
      blob,
      mimeType,
      slug: `${lesson.slug}-partial`,
      hasAudio: partialHasAudio,
    });
    setPhase({ kind: "idle" });
  };

  // Subscribe to live playback time (throttled to whole seconds) only for the progress header.
  const elapsedSec = useLiveTimeValue((timeMs) => Math.floor(timeMs / 1000));
  const totalSec = Math.max(0, Math.round(durationMs / 1000));
  const progressPct = totalSec > 0 ? Math.min(100, (elapsedSec / totalSec) * 100) : 0;

  // When recording without Region Capture (`cropped === false`), hide the export bar
  // completely so it is not captured inside the video.
  const hideHeaderForUncroppedCapture =
    (phase.kind === "recording" || phase.kind === "finalizing") && !phase.cropped;

  const isPreparingMedia =
    !isStreamReady || (preload.recordingId === recordingId && preload.status === "loading");
  const canStartExport = screenSupported && isStreamReady && !isPreparingMedia && !isBusyPhase;

  if (hideHeaderForUncroppedCapture) {
    return null;
  }

  return (
    <header
      data-testid="lesson-video-export-bar"
      className="order-first shrink-0 border-b border-white/10 bg-[#11141c] px-4 py-2.5 text-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to={libraryHref}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            My Library
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Film className="size-4 shrink-0 text-pinata-purple" aria-hidden="true" />
              <h1 className="truncate text-sm font-semibold text-white">{lesson.title}</h1>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  lesson.status === "published"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-white/10 text-slate-300"
                }`}
              >
                {lesson.status === "published" ? "Published" : "Draft"}
              </span>
            </div>
          </div>
        </div>

        {phase.kind === "recording" ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-200">
              <span
                className="inline-block size-2 animate-pulse rounded-full bg-rose-500"
                aria-hidden="true"
              />
              <span className="font-medium">Exporting video…</span>
              <span className="tabular-nums text-slate-400">
                {formatPlaybackTime(elapsedSec * 1000)} / {formatPlaybackTime(durationMs)}
              </span>
            </div>
            <div className="h-1.5 w-32 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-pinata-purple transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <button
              type="button"
              onClick={cancelExport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/25"
            >
              <X className="size-3.5" aria-hidden="true" />
              Cancel
            </button>
          </div>
        ) : phase.kind === "finalizing" ? (
          <div className="flex items-center gap-2 text-xs text-slate-200">
            <Loader2 className="size-4 animate-spin text-pinata-purple" aria-hidden="true" />
            <span>Finalizing video file…</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <ToggleChip
              checked={hasCaptions && captionsEnabled}
              disabled={!hasCaptions || isBusyPhase}
              onChange={handleToggleCaptions}
              icon={<Subtitles className="size-3.5" aria-hidden="true" />}
              label="Captions"
              title={
                hasCaptions
                  ? "Burn captions into the exported video"
                  : "This lesson has no captions"
              }
            />

            {hasCaptions && captionsEnabled && captionTracks.length > 1 ? (
              <select
                aria-label="Caption track"
                value={activeCaptionTrack?.id ?? ""}
                disabled={isBusyPhase}
                onChange={(event) => handleSelectCaptionTrack(event.target.value)}
                className="rounded-lg border border-white/10 bg-[#181c27] px-2 py-1.5 text-xs text-white focus:border-pinata-purple/60 focus:outline-none"
              >
                {captionTracks.map((track) => (
                  <option key={track.id} value={track.id}>
                    {captionTrackLabel(track)}
                  </option>
                ))}
              </select>
            ) : null}

            <ToggleChip
              checked={hasCamera && cameraVisible}
              disabled={!hasCamera || isBusyPhase}
              onChange={handleToggleCamera}
              icon={<Camera className="size-3.5" aria-hidden="true" />}
              label="Camera"
              title={
                hasCamera
                  ? "Show recorded camera overlay in the exported video"
                  : "This lesson has no camera recording"
              }
            />

            <ToggleChip
              checked={hasAudio && includeAudio}
              disabled={!hasAudio || isBusyPhase}
              onChange={setIncludeAudio}
              icon={
                hasAudio && includeAudio ? (
                  <Volume2 className="size-3.5" aria-hidden="true" />
                ) : (
                  <VolumeX className="size-3.5" aria-hidden="true" />
                )
              }
              label="Narration"
              title={
                hasAudio
                  ? "Include narration audio in the exported video"
                  : "This lesson has no narration audio"
              }
            />

            <ToggleChip
              checked={showPlayerBar}
              disabled={isBusyPhase}
              onChange={onShowPlayerBarChange}
              icon={<SlidersHorizontal className="size-3.5" aria-hidden="true" />}
              label="Player bar"
              title="Include the bottom playback bar in the exported video"
            />

            <button
              type="button"
              disabled={!canStartExport}
              onClick={() => void handleStartExport()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-pinata-purple px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-pinata-purple/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {phase.kind === "requesting" || isPreparingMedia ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="size-3.5" aria-hidden="true" />
              )}
              {phase.kind === "requesting"
                ? "Select this tab…"
                : isPreparingMedia
                  ? "Preparing lesson…"
                  : "Export Video"}
            </button>
          </div>
        )}
      </div>

      {/* Contextual status / guidance row */}
      {!screenSupported ? (
        <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs text-amber-300">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
          Video export requires desktop screen capture (`getDisplayMedia`), which is not supported
          in this browser.
        </p>
      ) : preload.status === "error" && preload.error ? (
        <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs text-rose-300">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
          {preload.error}
        </p>
      ) : phase.kind === "recording" && phase.tabHiddenWarning ? (
        <p role="status" className="mt-2 flex items-center gap-1.5 text-xs text-amber-300">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
          Keep this tab visible while exporting — switching tabs can drop video frames.
        </p>
      ) : phase.kind === "completed" ? (
        <div
          role="status"
          className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200"
        >
          <div className="flex flex-wrap items-center gap-2">
            <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
            <span>
              Export complete — saved <span className="font-mono">{phase.filename}</span>
            </span>
            {phase.requestedAudio && !phase.hasAudio ? (
              <span className="text-amber-300">
                (Saved without audio — enable &ldquo;Also share tab audio&rdquo; next time.)
              </span>
            ) : null}
            {phase.tabHiddenWarning ? (
              <span className="text-amber-300">
                (Tab was hidden during export; check the video for dropped frames.)
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setPhase({ kind: "idle" })}
            className="font-semibold text-white underline-offset-2 hover:underline"
          >
            Dismiss
          </button>
        </div>
      ) : phase.kind === "interrupted" ? (
        <div
          role="alert"
          className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200"
        >
          <span>Screen sharing stopped before the lesson finished.</span>
          <div className="flex items-center gap-2">
            {phase.partial ? (
              <button
                type="button"
                onClick={handleDownloadPartial}
                className="rounded-md bg-white/15 px-2.5 py-1 font-semibold text-white hover:bg-white/25"
              >
                Download partial video
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setPhase({ kind: "idle" })}
              className="font-semibold text-slate-200 hover:text-white"
            >
              Discard
            </button>
          </div>
        </div>
      ) : phase.kind === "error" ? (
        <div
          role="alert"
          className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-200"
        >
          <span>{phase.message}</span>
          <button
            type="button"
            onClick={() => setPhase({ kind: "idle" })}
            className="font-semibold text-white hover:underline"
          >
            Dismiss
          </button>
        </div>
      ) : phase.kind === "idle" && isStreamReady ? (
        <p className="mt-1.5 text-[11px] text-slate-400">
          Replays your lesson in real time at 1× speed and downloads a local video file. Keep this
          tab visible during export.
          {!regionCaptureSupported
            ? " This toolbar will hide during capture — press Esc or Stop sharing to cancel."
            : ""}
        </p>
      ) : null}
    </header>
  );
}
