import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Captions,
  CheckCircle2,
  Loader2,
  Mic,
  RotateCcw,
  Save,
  Sparkles,
  X,
} from "lucide-react";
import {
  invalidateLessonDerivedQueries,
  useAuth,
  useStudioCapabilities,
  type OwnedLesson,
} from "@next-editor/infra";
import {
  LessonReplaceError,
  replaceLessonMedia,
} from "../../infra/client/upload/replaceLessonMedia";
import type { CaptionTrack, Recording } from "../core/src";
import { computeAudioPeaks, type AudioPeaks } from "../core/src/utils/audioPeaks";
import { captionTrackLabel, selectCaptionTrack } from "../captions/captionTracks";
import RecognizerSelect from "../speech/RecognizerSelect";
import { describeCaptionGeneration, useCaptionGeneration } from "../hooks/useCaptionGeneration";
import { useCaptionStoreTrigger } from "../hooks/useCaptionStore";
import {
  useLiveTime,
  useNextEditorActions,
  useNextEditorMetadata,
  useNextEditorPlayback,
} from "../hooks/useNextEditorContext";
import { useRecordingSettings } from "../hooks/useRecordingSettings";
import { loadRecordingNarration } from "../storage/recordingSiblingMedia";
import type { NarratorVoiceTask } from "../studio/NarratorVoicePanel";
import { narrationLanguageOf, type StudioNarrationProvider } from "../studio/narrationLanguage";
import type { SavedCustomVoice } from "../studio/tts/customVoices";
import { HOWARD_SERVER_NOT_REPORTED, type HowardServerReport } from "../studio/tts/howard/server";
import {
  equalAudioVerificationStates,
  initialAudioVerificationState,
  type AudioVerificationState,
} from "../studio/tts/verification/settings";
import {
  VOXCPM2_LOCAL_SERVER_NOT_REPORTED,
  type LocalVoxCpm2ServerReport,
} from "../studio/tts/voxcpm2/localServer";
import {
  equalVoxCpm2Options,
  readStoredVoxCpm2Options,
  type VoxCpm2SynthesisOptions,
} from "../studio/tts/voxcpm2/options";
import {
  readStoredNarrationProvider,
  storeNarrationProvider,
} from "../studio/tts/providerPreference";
import { formatPlaybackTime } from "../utils/formatPlaybackTime";
import NarrationWaveform from "./NarrationWaveform";
import SegmentInspector from "./SegmentInspector";
import StudioTtsSetupPanel from "./StudioTtsSetupPanel";
import {
  buildUpdatedCaptionTrack,
  createManualSegment,
  findSegmentAtTime,
  mergeUpdatedCaptionTracks,
  projectSegmentSpan,
  segmentBoundsLimits,
  segmentHasChanges,
  segmentsFromTrack,
  spanEditsFromSegments,
  type EditableSegment,
  type ReplacementAudio,
} from "./narrationSegments";
import {
  createSilentSamples,
  decodeBlobToMono,
  encodeNarrationSamples,
  encodeSamplesToWavBlob,
  msToFrame,
  NARRATION_EDIT_SAMPLE_RATE,
  spliceReplacementsIntoSamples,
  type AudioSpanReplacement,
} from "./narrationSplice";
import {
  mapTimeThroughSpanEdits,
  retimeRecordingForSpanEdits,
  unmapTimeFromSpanEdits,
  type TimelineSpanEdit,
} from "./retimeRecording";
import { startSegmentMicRecording, type ActiveMicRecording } from "./segmentRecorder";
import {
  ATHANLAB_SETUP_INITIAL,
  DEFAULT_SEGMENT_TTS_SEED,
  nextRandomSeed,
  resolveSegmentVoiceProfile,
  synthesizeSegmentTake,
  type AthanLabSetupState,
  type StudioTtsSetupState,
} from "./segmentTts";

const NO_VOICE_TASK: NarratorVoiceTask = { busy: null, recording: false };

type NarrationLoadState = "loading" | "ready" | "none" | "failed";

type SavePhase =
  | { kind: "idle" }
  | { kind: "saving"; progress: number }
  | { kind: "saved"; audioChanged: boolean }
  | { kind: "error"; message: string };

export interface LessonNarrationEditControllerProps {
  lesson: OwnedLesson;
  libraryHref: string;
}

/**
 * Keeps segment playback automatically paused when the playhead crosses the
 * end of the active "Play part" preview, without causing the whole controller
 * to re-render at 60 fps.
 */
function SegmentPlaybackStopper({
  stopAtMs,
  onStopped,
}: {
  stopAtMs: number | null;
  onStopped: () => void;
}) {
  const currentTime = useLiveTime();
  const isPlaying = useNextEditorMetadata((m) => m.isPlaying);
  const { pause } = useNextEditorActions();

  useEffect(() => {
    if (stopAtMs === null) return;
    if (!isPlaying) return;
    if (currentTime >= stopAtMs) {
      pause();
      onStopped();
    }
  }, [currentTime, isPlaying, stopAtMs, pause, onStopped]);

  return null;
}

/** Highlights whichever segment contains the current playhead without re-rendering the controller. */
function SegmentList({
  segments,
  spanEdits,
  selectedSegmentId,
  onSelect,
}: {
  segments: readonly EditableSegment[];
  spanEdits: readonly TimelineSpanEdit[];
  selectedSegmentId: string | null;
  onSelect: (segment: EditableSegment) => void;
}) {
  const currentTime = useLiveTime();
  const activePlaying = findSegmentAtTime(segments, currentTime, spanEdits);

  return (
    <ul className="space-y-1.5" role="listbox" aria-label="Narration segments">
      {segments.map((segment, index) => {
        const span = projectSegmentSpan(segment, spanEdits);
        const selected = segment.id === selectedSegmentId;
        const playingHere = activePlaying?.id === segment.id;
        const textChanged = segment.text !== segment.originalText || segment.isNew;
        const hasAudio = segment.replacement !== null;

        return (
          <li key={segment.id} role="option" aria-selected={selected}>
            <button
              type="button"
              onClick={() => onSelect(segment)}
              className={`w-full rounded-lg border px-2.5 py-2 text-left transition-colors ${
                selected
                  ? "border-pinata-purple bg-pinata-purple/15 text-white"
                  : playingHere
                    ? "border-sky-400/50 bg-sky-500/10 text-slate-100"
                    : "border-white/8 bg-[#151924] text-slate-300 hover:border-white/20 hover:bg-white/6 hover:text-white"
              }`}
            >
              <div className="flex items-center gap-1.5 text-[11px]">
                <span className="font-mono text-slate-400">#{index + 1}</span>
                <span className="font-mono text-slate-300">
                  {formatPlaybackTime(span.start)}–{formatPlaybackTime(span.end)}
                </span>
                <span className="ml-auto flex items-center gap-1">
                  {hasAudio ? (
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                      Audio replaced
                    </span>
                  ) : null}
                  {textChanged ? (
                    <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200">
                      {segment.isNew ? "Added" : "Edited"}
                    </span>
                  ) : null}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-xs leading-snug">
                {segment.text.trim() || (
                  <span className="italic text-slate-500">(No narration script yet)</span>
                )}
              </p>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Pure async helper kept at module scope for React Compiler compatibility. */
async function loadBaseNarration(recording: Recording): Promise<{
  blob: Blob | null;
  samples: Float32Array<ArrayBuffer> | null;
  peaks: AudioPeaks | null;
}> {
  const blob = await loadRecordingNarration(recording);
  if (!blob) {
    return { blob: null, samples: null, peaks: null };
  }
  const [samples, peaks] = await Promise.all([
    decodeBlobToMono(blob, NARRATION_EDIT_SAMPLE_RATE),
    computeAudioPeaks(blob),
  ]);
  return { blob, samples, peaks };
}

/** Pure async helper kept at module scope for React Compiler compatibility. */
async function buildSplicedNarrationBlob(params: {
  baseSamples: Float32Array<ArrayBuffer> | null;
  durationMs: number;
  audioOffsetMs: number;
  replacements: readonly AudioSpanReplacement[];
}): Promise<{ samples: Float32Array<ArrayBuffer>; blob: Blob; peaks: AudioPeaks }> {
  const base =
    params.baseSamples ?? createSilentSamples(params.durationMs, NARRATION_EDIT_SAMPLE_RATE);
  const { samples: spliced } = spliceReplacementsIntoSamples(
    base,
    NARRATION_EDIT_SAMPLE_RATE,
    params.replacements,
    params.audioOffsetMs,
  );
  const blob = await encodeNarrationSamples(spliced, NARRATION_EDIT_SAMPLE_RATE);
  const peaks = await computeAudioPeaks(blob);
  return { samples: spliced, blob, peaks };
}

/** Pure async helper kept at module scope for React Compiler compatibility. */
async function runTtsTake(params: {
  setup: StudioTtsSetupState;
  text: string;
  seed: number;
  onPhase: (phase: string) => void;
}): Promise<{ ok: true; take: ReplacementAudio } | { ok: false; error: string }> {
  try {
    const take = await synthesizeSegmentTake({
      setup: params.setup,
      text: params.text,
      seed: params.seed,
      onPhase: params.onPhase,
    });
    return { ok: true, take };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "Could not synthesize audio for this segment.",
    };
  }
}

/** Pure async helper kept at module scope for React Compiler compatibility. */
async function stopActiveMicTake(
  active: ActiveMicRecording,
): Promise<{ ok: true; take: ReplacementAudio } | { ok: false; error: string }> {
  try {
    const take = await active.stop();
    return { ok: true, take };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not finish microphone recording.",
    };
  }
}

/** Pure async helper kept at module scope for React Compiler compatibility. */
async function saveEditedLesson(params: {
  lessonId: string;
  recording: Recording;
  previousAudioFile: string | null;
  onProgress: (fraction: number) => void;
}): Promise<
  | { ok: true; audioFile: string; outcome: "replaced" | "unchanged" }
  | { ok: false; message: string }
> {
  try {
    const result = await replaceLessonMedia({
      lessonId: params.lessonId,
      recording: params.recording,
      previousAudioFile: params.previousAudioFile,
      publishedNe: null,
      onProgress: params.onProgress,
    });
    return { ok: true, audioFile: result.audioFile, outcome: result.outcome };
  } catch (error) {
    if (error instanceof LessonReplaceError && error.done.length > 0) {
      return {
        ok: false,
        message: `${error.message} (completed before error: ${error.done.join("; ")})`,
      };
    }
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not save changes to the lesson.",
    };
  }
}

export default function LessonNarrationEditController({
  lesson,
  libraryHref,
}: LessonNarrationEditControllerProps) {
  const queryClient = useQueryClient();
  const { user, isLoading: authLoading } = useAuth();
  const { capabilities: studioCapabilities, isLoading: capabilitiesLoading } =
    useStudioCapabilities(user?.id ?? null);
  const { microphoneDeviceId } = useRecordingSettings();

  const { currentRecording } = useNextEditorMetadata();
  const { durationMs, editorActor } = useNextEditorPlayback();
  const { play, pause, seekTo, loadRecording, addCaptionTrack } = useNextEditorActions();
  const captionTrigger = useCaptionStoreTrigger();

  const recordingId = currentRecording?.id ?? null;
  const isStreamReady = Boolean(currentRecording && currentRecording.streamFinalized !== false);
  const audioOffsetMs = currentRecording?.audioStartOffsetMs ?? 0;

  // On-device caption generation for lessons without existing captions.
  const captionGeneration = useCaptionGeneration(recordingId);

  // Studio TTS setup state (reusing Studio's persisted provider & panels).
  const [provider, setProvider] = useState<StudioNarrationProvider>(readStoredNarrationProvider);
  const [athanLab, setAthanLab] = useState<AthanLabSetupState>(ATHANLAB_SETUP_INITIAL);
  const [howardServer, setHowardServer] = useState<HowardServerReport>(HOWARD_SERVER_NOT_REPORTED);
  const [voxCpm2LocalServer, setVoxCpm2LocalServer] = useState<LocalVoxCpm2ServerReport>(
    VOXCPM2_LOCAL_SERVER_NOT_REPORTED,
  );
  const [voxCpm2Options, setVoxCpm2Options] =
    useState<VoxCpm2SynthesisOptions>(readStoredVoxCpm2Options);
  const [audioVerification, setAudioVerification] = useState<AudioVerificationState>(
    initialAudioVerificationState,
  );
  const [narratorVoice, setNarratorVoice] = useState<SavedCustomVoice | null>(null);
  const [voiceTask, setVoiceTask] = useState<NarratorVoiceTask>(NO_VOICE_TASK);
  const [ttsSeed, setTtsSeed] = useState<number>(DEFAULT_SEGMENT_TTS_SEED);

  // Loaded narration baseline + waveform state.
  const [loadedDurationMs, setLoadedDurationMs] = useState<number>();
  const [narrationState, setNarrationState] = useState<NarrationLoadState>("loading");
  const [peaks, setPeaks] = useState<AudioPeaks | null>(null);
  const originalRecordingRef = useRef<Recording | null>(null);
  const baseSamplesRef = useRef<Float32Array<ArrayBuffer> | null>(null);
  const originalAudioBlobRef = useRef<Blob | null>(null);
  const originalAudioFileRef = useRef<string | null>(null);
  const originalPeaksRef = useRef<AudioPeaks | null>(null);
  const currentSplicedSamplesRef = useRef<Float32Array<ArrayBuffer> | null>(null);
  const currentAudioBlobRef = useRef<Blob | null>(null);
  const loadedNarrationForIdRef = useRef<string | null>(null);

  // Editable track + segments state.
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [segments, setSegments] = useState<EditableSegment[]>([]);
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [synthesizing, setSynthesizing] = useState(false);
  const [synthesisPhase, setSynthesisPhase] = useState<string | null>(null);
  const [rebuildingAudio, setRebuildingAudio] = useState(false);
  const [savePhase, setSavePhase] = useState<SavePhase>({ kind: "idle" });

  // Active mic recording state.
  const [recordingMic, setRecordingMic] = useState(false);
  const [micElapsedMs, setMicElapsedMs] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const micRecorderRef = useRef<ActiveMicRecording | null>(null);
  const micTargetSegmentIdRef = useRef<string | null>(null);

  // "Play part" stop boundary & original-slice A/B audio preview.
  const [playSlotEndMs, setPlaySlotEndMs] = useState<number | null>(null);
  const originalPreviewRef = useRef<{ audio: HTMLAudioElement; url: string } | null>(null);

  // Tracks whether segments have been initialized from captions, and tracks
  // audio rebuild generations so rapid edits never race.
  const hasInitializedSegmentsRef = useRef(false);
  const lastAudioBuildKeyRef = useRef<string>("");
  const audioBuildGenRef = useRef(0);
  const originalBaseTrackRef = useRef<CaptionTrack | undefined>(undefined);

  // Fall back from VoxCPM2 if user does not have the feature flag enabled.
  useEffect(() => {
    if (
      !authLoading &&
      !capabilitiesLoading &&
      !studioCapabilities.burmeseVoxCpm2 &&
      provider === "voxcpm2"
    ) {
      setProvider("pocket");
    }
  }, [authLoading, capabilitiesLoading, provider, studioCapabilities.burmeseVoxCpm2]);

  const ttsSetup: StudioTtsSetupState = {
    provider,
    burmeseVoxCpm2Enabled: studioCapabilities.burmeseVoxCpm2,
    athanLabAvailable: studioCapabilities.athanlab,
    athanLab,
    howardServer,
    voxCpm2LocalServer,
    voxCpm2Options,
    narratorVoice,
    captionLanguage: currentRecording?.captions?.find((track) => track.id === activeTrackId)
      ?.language,
    audioVerification,
  };
  const resolvedVoice = resolveSegmentVoiceProfile(ttsSetup);

  const handleProviderChange = (next: StudioNarrationProvider) => {
    if (next === provider) return;
    setProvider(next);
    storeNarrationProvider(next);
    if (next === "athanlab") setAthanLab(ATHANLAB_SETUP_INITIAL);
    if (next === "howard") setHowardServer(HOWARD_SERVER_NOT_REPORTED);
    if (next === "voxcpm2-local") setVoxCpm2LocalServer(VOXCPM2_LOCAL_SERVER_NOT_REPORTED);
  };

  const reportAthanLabVoice = (voiceId: string | null, voiceName: string | null) => {
    setAthanLab((current) => {
      const nextVoice = voiceId === null ? null : { id: voiceId, name: voiceName ?? voiceId };
      const sameId = current.voice?.id === nextVoice?.id;
      const sameName = current.voice?.name === nextVoice?.name;
      if (sameId && sameName) return current;
      return { ...current, voice: nextVoice };
    });
  };

  const reportAthanLabReadiness = (ready: boolean, reason: string | null, configured: boolean) => {
    setAthanLab((current) =>
      current.ready === ready && current.reason === reason && current.configured === configured
        ? current
        : { ...current, ready, reason, configured },
    );
  };

  const reportHowardServer = (report: HowardServerReport) => {
    setHowardServer((current) =>
      current.modelId === report.modelId &&
      current.reachable === report.reachable &&
      current.reason === report.reason
        ? current
        : report,
    );
  };

  const reportVoxCpm2LocalServer = (report: LocalVoxCpm2ServerReport) => {
    setVoxCpm2LocalServer((current) =>
      current.modelId === report.modelId &&
      current.reachable === report.reachable &&
      current.reason === report.reason
        ? current
        : report,
    );
  };

  const reportVoxCpm2Options = (next: VoxCpm2SynthesisOptions) => {
    setVoxCpm2Options((current) => (equalVoxCpm2Options(current, next) ? current : next));
  };

  const reportAudioVerification = (next: AudioVerificationState) => {
    setAudioVerification((current) =>
      equalAudioVerificationStates(current, next) ? current : next,
    );
  };

  const reportVoiceTask = (task: NarratorVoiceTask) => {
    setVoiceTask((current) =>
      current.busy === task.busy && current.recording === task.recording ? current : task,
    );
  };

  // Load and decode the lesson's narration audio once the .ne stream finalizes.
  useEffect(() => {
    if (!currentRecording || !isStreamReady || !recordingId) return;
    if (loadedNarrationForIdRef.current === recordingId) return;

    loadedNarrationForIdRef.current = recordingId;
    originalRecordingRef.current = currentRecording;
    setLoadedDurationMs(currentRecording.duration);
    originalAudioFileRef.current = currentRecording.audioFile ?? null;
    let cancelled = false;
    setNarrationState("loading");

    void loadBaseNarration(currentRecording).then(
      ({ blob, samples, peaks: loadedPeaks }) => {
        if (cancelled) return;
        baseSamplesRef.current = samples;
        currentSplicedSamplesRef.current = samples;
        originalAudioBlobRef.current = blob;
        currentAudioBlobRef.current = blob;
        originalPeaksRef.current = loadedPeaks;
        setPeaks(loadedPeaks);
        setNarrationState(blob ? "ready" : "none");
      },
      (error: unknown) => {
        if (cancelled) return;
        console.warn("Could not read lesson narration for editing:", error);
        setNarrationState("failed");
      },
    );

    return () => {
      cancelled = true;
    };
  }, [currentRecording, isStreamReady, recordingId]);

  // Populate segments when captions arrive (initial load, sibling VTT, or auto-caption).
  const captionTracks = currentRecording?.captions ?? [];
  const captionTrackCount = captionTracks.length;
  const firstTrackId = captionTracks[0]?.id ?? null;

  useEffect(() => {
    if (!isStreamReady || captionTrackCount === 0) return;

    const existingSelected = activeTrackId
      ? captionTracks.find((track) => track.id === activeTrackId)
      : undefined;

    if (hasInitializedSegmentsRef.current && existingSelected) {
      return;
    }

    const picked = selectCaptionTrack(captionTracks, {
      trackId: activeTrackId,
      language: null,
    });
    if (!picked) return;

    hasInitializedSegmentsRef.current = true;
    originalBaseTrackRef.current = picked;
    // Also record late-arriving sibling captions onto the baseline recording snapshot.
    if (originalRecordingRef.current && !originalRecordingRef.current.captions?.length) {
      originalRecordingRef.current = {
        ...originalRecordingRef.current,
        captions: captionTracks,
      };
    }
    setActiveTrackId(picked.id);
    const nextSegments = segmentsFromTrack(picked);
    setSegments(nextSegments);
    setSelectedSegmentId((current) =>
      current && nextSegments.some((seg) => seg.id === current)
        ? current
        : (nextSegments[0]?.id ?? null),
    );
    captionTrigger.setEnabled({ enabled: true });
    captionTrigger.selectTrack({ trackId: picked.id, language: picked.language });
  }, [
    isStreamReady,
    captionTrackCount,
    firstTrackId,
    activeTrackId,
    captionTracks,
    captionTrigger,
  ]);

  // Clean up mic recorder & preview audio on unmount.
  useEffect(() => {
    return () => {
      micRecorderRef.current?.cancel();
      micRecorderRef.current = null;
      if (originalPreviewRef.current) {
        originalPreviewRef.current.audio.pause();
        URL.revokeObjectURL(originalPreviewRef.current.url);
        originalPreviewRef.current = null;
      }
    };
  }, []);

  // Derive pending change metrics and variable-length timeline edits.
  const baseDurationMs = loadedDurationMs ?? durationMs;
  const spanEdits = spanEditsFromSegments(segments);
  const effectiveDurationMs =
    spanEdits.length > 0
      ? Math.max(1, mapTimeThroughSpanEdits(baseDurationMs, spanEdits))
      : baseDurationMs;
  const durationDeltaMs = effectiveDurationMs - baseDurationMs;

  const changedSegments = segments.filter(segmentHasChanges);
  const replacedSegments = segments.filter((seg) => seg.replacement !== null);
  const hasPendingChanges = changedSegments.length > 0;

  // Warn before leaving if unsaved narration edits exist.
  useEffect(() => {
    if (!hasPendingChanges) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasPendingChanges]);

  // Rebuild spliced narration + retimed recording whenever audio replacements change.
  const audioBuildSignature = replacedSegments
    .map(
      (seg) =>
        `${seg.id}:${seg.start}:${seg.end}:${seg.replacement?.samples.length ?? 0}:${seg.replacement?.previewBlob.size ?? 0}`,
    )
    .join("|");

  useEffect(() => {
    if (!isStreamReady || !recordingId) return;
    if (narrationState === "loading") return;
    if (audioBuildSignature === lastAudioBuildKeyRef.current) return;

    lastAudioBuildKeyRef.current = audioBuildSignature;
    const generation = ++audioBuildGenRef.current;
    const baselineRecording =
      originalRecordingRef.current ?? editorActor.getSnapshot().context.recording;
    if (!baselineRecording) return;

    const baseTrack =
      baselineRecording.captions?.find((track) => track.id === activeTrackId) ??
      originalBaseTrackRef.current;
    const updatedTrack = buildUpdatedCaptionTrack(
      baseTrack,
      segments,
      narrationLanguageOf(provider),
      spanEdits,
    );
    const mergedCaptions = mergeUpdatedCaptionTracks(
      baselineRecording.captions,
      updatedTrack,
      spanEdits,
    );

    if (replacedSegments.length === 0) {
      // All audio replacements reverted — restore baseline recording & original audio Blob.
      currentSplicedSamplesRef.current = baseSamplesRef.current;
      currentAudioBlobRef.current = originalAudioBlobRef.current;
      setPeaks(originalPeaksRef.current);
      setRebuildingAudio(false);
      loadRecording({
        ...baselineRecording,
        audioBlob: originalAudioBlobRef.current ?? baselineRecording.audioBlob,
        audioUrl: originalAudioBlobRef.current ? undefined : baselineRecording.audioUrl,
        captions: mergedCaptions,
      });
      return;
    }

    const replacements: AudioSpanReplacement[] = replacedSegments.map((seg) => ({
      startMs: seg.start,
      endMs: seg.end,
      samples: seg.replacement!.samples,
    }));

    setRebuildingAudio(true);
    void buildSplicedNarrationBlob({
      baseSamples: baseSamplesRef.current,
      durationMs: baseDurationMs,
      audioOffsetMs,
      replacements,
    }).then(
      ({ samples, blob, peaks: updatedPeaks }) => {
        if (generation !== audioBuildGenRef.current) return;
        currentSplicedSamplesRef.current = samples;
        currentAudioBlobRef.current = blob;
        setPeaks(updatedPeaks);
        setRebuildingAudio(false);
        const retimed = retimeRecordingForSpanEdits(baselineRecording, spanEdits, {
          audioBlob: blob,
          captions: mergedCaptions,
        });
        loadRecording(retimed);
      },
      (error: unknown) => {
        if (generation !== audioBuildGenRef.current) return;
        setRebuildingAudio(false);
        setActionError(
          error instanceof Error ? error.message : "Could not splice replacement audio.",
        );
      },
    );
  }, [
    activeTrackId,
    audioBuildSignature,
    audioOffsetMs,
    baseDurationMs,
    editorActor,
    isStreamReady,
    loadRecording,
    narrationState,
    provider,
    recordingId,
    replacedSegments,
    segments,
    spanEdits,
  ]);

  const pushLiveCaptionUpdate = (nextSegments: readonly EditableSegment[]) => {
    if (!recordingId) return;
    const nextEdits = spanEditsFromSegments(nextSegments);
    const baseTrack =
      originalRecordingRef.current?.captions?.find((track) => track.id === activeTrackId) ??
      captionTracks.find((track) => track.id === activeTrackId) ??
      originalBaseTrackRef.current;
    const fallbackLanguage = narrationLanguageOf(provider);
    const updatedTrack = buildUpdatedCaptionTrack(
      baseTrack,
      nextSegments,
      fallbackLanguage,
      nextEdits,
    );
    if (!activeTrackId) {
      setActiveTrackId(updatedTrack.id);
      originalBaseTrackRef.current = updatedTrack;
    }
    addCaptionTrack(recordingId, updatedTrack);
    captionTrigger.setEnabled({ enabled: true });
    captionTrigger.selectTrack({ trackId: updatedTrack.id, language: updatedTrack.language });
  };

  const updateSegments = (updater: (current: EditableSegment[]) => EditableSegment[]) => {
    setSavePhase((prev) => (prev.kind === "saved" ? { kind: "idle" } : prev));
    setSegments((current) => {
      const next = updater(current);
      pushLiveCaptionUpdate(next);
      return next;
    });
  };

  const handleSwitchTrack = (nextTrackId: string) => {
    const baselineTracks = originalRecordingRef.current?.captions ?? captionTracks;
    const picked = baselineTracks.find((track) => track.id === nextTrackId);
    if (!picked) return;
    if (
      hasPendingChanges &&
      !window.confirm("Switch caption track? Unsaved edits on the current track will be discarded.")
    ) {
      return;
    }
    originalBaseTrackRef.current = picked;
    setActiveTrackId(picked.id);
    const nextSegments = segmentsFromTrack(picked);
    setSegments(nextSegments);
    setSelectedSegmentId(nextSegments[0]?.id ?? null);
    captionTrigger.setEnabled({ enabled: true });
    captionTrigger.selectTrack({ trackId: picked.id, language: picked.language });
  };

  const handleSelectSegment = (segmentId: string) => {
    setSelectedSegmentId(segmentId);
    const found = segments.find((seg) => seg.id === segmentId);
    if (found) {
      setPlaySlotEndMs(null);
      const projected = projectSegmentSpan(found, spanEdits);
      seekTo(projected.start);
    }
  };

  const handleAddSegmentRange = (retimedStart: number, retimedEnd: number) => {
    setActionError(null);
    const baseStart = unmapTimeFromSpanEdits(retimedStart, spanEdits);
    const baseEnd = unmapTimeFromSpanEdits(retimedEnd, spanEdits);
    const created = createManualSegment(baseStart, baseEnd, segments, baseDurationMs);
    if (!created.ok) {
      setActionError(created.error);
      return;
    }
    hasInitializedSegmentsRef.current = true;
    updateSegments((current) => [...current, created.segment].sort((a, b) => a.start - b.start));
    setSelectedSegmentId(created.segment.id);
    seekTo(retimedStart);
  };

  const handlePlayInContext = (segment: EditableSegment) => {
    setActionError(null);
    const projected = projectSegmentSpan(segment, spanEdits);
    seekTo(projected.start);
    setPlaySlotEndMs(projected.end);
    play();
  };

  const handlePlayOriginalSlice = (segment: EditableSegment) => {
    const base = baseSamplesRef.current;
    if (!base) return;
    if (originalPreviewRef.current) {
      originalPreviewRef.current.audio.pause();
      URL.revokeObjectURL(originalPreviewRef.current.url);
      originalPreviewRef.current = null;
    }
    const startFrame = Math.min(
      base.length,
      msToFrame(segment.start - audioOffsetMs, NARRATION_EDIT_SAMPLE_RATE),
    );
    const endFrame = Math.min(
      base.length,
      msToFrame(segment.end - audioOffsetMs, NARRATION_EDIT_SAMPLE_RATE),
    );
    if (endFrame <= startFrame) return;
    const slice = base.subarray(startFrame, endFrame);
    const blob = encodeSamplesToWavBlob(slice, NARRATION_EDIT_SAMPLE_RATE);
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    originalPreviewRef.current = { audio, url };
    audio.onended = () => {
      if (originalPreviewRef.current?.audio === audio) {
        URL.revokeObjectURL(url);
        originalPreviewRef.current = null;
      }
    };
    void audio.play().catch(() => undefined);
  };

  const handleRegenerateTts = async (segment: EditableSegment, seedOverride?: number) => {
    if (synthesizing || recordingMic) return;
    setActionError(null);
    pause();
    const activeSeed = seedOverride ?? ttsSeed;
    setSynthesizing(true);
    setSynthesisPhase("Preparing voice…");

    const outcome = await runTtsTake({
      setup: ttsSetup,
      text: segment.text,
      seed: activeSeed,
      onPhase: setSynthesisPhase,
    });

    setSynthesizing(false);
    setSynthesisPhase(null);

    if (!outcome.ok) {
      setActionError(outcome.error);
      return;
    }

    updateSegments((current) =>
      current.map((item) =>
        item.id === segment.id ? { ...item, replacement: outcome.take } : item,
      ),
    );
  };

  const handleRerollSeed = () => {
    if (!selectedSegment) return;
    const freshSeed = nextRandomSeed(ttsSeed);
    setTtsSeed(freshSeed);
    void handleRegenerateTts(selectedSegment, freshSeed);
  };

  const handleStartMicRecording = async (segment: EditableSegment) => {
    if (recordingMic || synthesizing) return;
    setActionError(null);
    pause();
    setMicElapsedMs(0);
    setMicLevel(0);
    micTargetSegmentIdRef.current = segment.id;

    try {
      const active = await startSegmentMicRecording({
        deviceId: microphoneDeviceId,
        onTick: (elapsed, level) => {
          setMicElapsedMs(elapsed);
          setMicLevel(level);
        },
      });
      micRecorderRef.current = active;
      setRecordingMic(true);
    } catch (error) {
      micTargetSegmentIdRef.current = null;
      setActionError(
        error instanceof Error ? error.message : "Could not access microphone for recording.",
      );
    }
  };

  const handleStopMicRecording = async () => {
    const active = micRecorderRef.current;
    const targetId = micTargetSegmentIdRef.current;
    micRecorderRef.current = null;
    micTargetSegmentIdRef.current = null;
    setRecordingMic(false);
    setMicLevel(0);
    if (!active || !targetId) return;

    const outcome = await stopActiveMicTake(active);
    if (!outcome.ok) {
      setActionError(outcome.error);
      return;
    }

    updateSegments((current) =>
      current.map((item) => (item.id === targetId ? { ...item, replacement: outcome.take } : item)),
    );
  };

  const handleDiscardAll = () => {
    setActionError(null);
    setSavePhase({ kind: "idle" });
    const baseTrack = originalBaseTrackRef.current;
    const resetSegments = segmentsFromTrack(baseTrack);
    setSegments(resetSegments);
    setSelectedSegmentId(resetSegments[0]?.id ?? null);
    if (recordingId && baseTrack) {
      addCaptionTrack(recordingId, baseTrack);
    }
  };

  const handleSaveChanges = async () => {
    if (!currentRecording || !recordingId || !hasPendingChanges) {
      return;
    }
    const audioBlob = currentAudioBlobRef.current;
    if (!audioBlob || audioBlob.size === 0) {
      setSavePhase({
        kind: "error",
        message:
          "This lesson has no narration audio yet — record or generate audio for at least one segment before saving.",
      });
      return;
    }

    setActionError(null);
    pause();
    setSavePhase({ kind: "saving", progress: 0 });

    const baselineRecording =
      originalRecordingRef.current ??
      editorActor.getSnapshot().context.recording ??
      currentRecording;
    const baseTrack =
      baselineRecording.captions?.find((track) => track.id === activeTrackId) ??
      originalBaseTrackRef.current;
    const updatedTrack = buildUpdatedCaptionTrack(
      baseTrack,
      segments,
      narrationLanguageOf(provider),
      spanEdits,
    );
    const finalCaptions = mergeUpdatedCaptionTracks(
      baselineRecording.captions,
      updatedTrack,
      spanEdits,
    );

    const audioChanged = audioBlob !== originalAudioBlobRef.current;
    const retimed = retimeRecordingForSpanEdits(baselineRecording, spanEdits, {
      audioBlob,
      captions: finalCaptions,
      clearCaptionFiles: true,
    });
    const recordingToSave: Recording = {
      ...retimed,
      // Keep any hosted cameraFile reference untouched; never re-upload cameraBlob.
      cameraBlob: undefined,
    };

    const outcome = await saveEditedLesson({
      lessonId: lesson.id,
      recording: recordingToSave,
      previousAudioFile: originalAudioFileRef.current,
      onProgress: (progress) => setSavePhase({ kind: "saving", progress }),
    });

    if (!outcome.ok) {
      setSavePhase({ kind: "error", message: outcome.message });
      return;
    }

    // Advance the in-memory baseline to the newly saved state so subsequent
    // edits in the same session diff cleanly against what's now persisted.
    originalRecordingRef.current = recordingToSave;
    setLoadedDurationMs(recordingToSave.duration);
    originalAudioFileRef.current = outcome.audioFile;
    originalAudioBlobRef.current = audioBlob;
    baseSamplesRef.current = currentSplicedSamplesRef.current;
    setNarrationState(baseSamplesRef.current ? "ready" : "none");
    originalPeaksRef.current = peaks;
    originalBaseTrackRef.current = updatedTrack;
    lastAudioBuildKeyRef.current = "";

    const committedSegments = segmentsFromTrack(updatedTrack);
    setSegments(committedSegments);
    setSelectedSegmentId((current) => {
      if (!current) return committedSegments[0]?.id ?? null;
      const previous = segments.find((seg) => seg.id === current);
      if (!previous) return committedSegments[0]?.id ?? null;
      const prevProjected = projectSegmentSpan(previous, spanEdits);
      const matched = committedSegments.find(
        (seg) =>
          Math.abs(seg.start - prevProjected.start) < 2 &&
          Math.abs(seg.end - prevProjected.end) < 2,
      );
      return matched?.id ?? committedSegments[0]?.id ?? null;
    });

    void invalidateLessonDerivedQueries(queryClient);
    setSavePhase({ kind: "saved", audioChanged });
  };

  const selectedSegment = segments.find((seg) => seg.id === selectedSegmentId) ?? null;
  const selectedProjected = selectedSegment ? projectSegmentSpan(selectedSegment, spanEdits) : null;
  const selectedBounds = selectedSegment
    ? segmentBoundsLimits(segments, selectedSegment.id, baseDurationMs)
    : { minStart: 0, maxEnd: baseDurationMs };

  const isSaving = savePhase.kind === "saving";
  const isBusy = isSaving || synthesizing || recordingMic || rebuildingAudio;
  const canSave = isStreamReady && hasPendingChanges && !isBusy && narrationState !== "loading";

  const captionGenRunning = captionGeneration.state.status === "running";
  const captionGenProgressText = captionGenRunning
    ? describeCaptionGeneration(captionGeneration.state)
    : "";

  return (
    <>
      <SegmentPlaybackStopper stopAtMs={playSlotEndMs} onStopped={() => setPlaySlotEndMs(null)} />

      {/* Full-width top toolbar */}
      <header
        data-testid="lesson-narration-edit-bar"
        className="col-span-full row-start-1 shrink-0 border-b border-white/10 bg-[#11141c] px-4 py-2.5 text-white"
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
            <div className="flex min-w-0 items-center gap-2">
              <Mic className="size-4 shrink-0 text-pinata-purple" aria-hidden="true" />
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

          <div className="flex flex-wrap items-center gap-2">
            {hasPendingChanges ? (
              <span className="text-xs text-slate-300">
                {changedSegments.length} change{changedSegments.length === 1 ? "" : "s"}
                {replacedSegments.length > 0 ? ` · ${replacedSegments.length} audio replaced` : ""}
                {Math.abs(durationDeltaMs) >= 100
                  ? ` · ${formatPlaybackTime(effectiveDurationMs)} total`
                  : ""}
              </span>
            ) : (
              <span className="text-xs text-slate-400">No unsaved edits</span>
            )}

            {hasPendingChanges ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={handleDiscardAll}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Discard
              </button>
            ) : null}

            <button
              type="button"
              disabled={!canSave}
              onClick={() => void handleSaveChanges()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-pinata-purple px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-pinata-purple/90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isSaving || rebuildingAudio ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="size-3.5" aria-hidden="true" />
              )}
              {isSaving
                ? `Saving… ${Math.round(savePhase.progress * 100)}%`
                : rebuildingAudio
                  ? "Updating preview…"
                  : "Save changes"}
            </button>
          </div>
        </div>

        {savePhase.kind === "saved" ? (
          <div
            role="status"
            className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200"
          >
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
              Lesson updated — your edited{" "}
              {savePhase.audioChanged ? "narration audio and subtitles are" : "subtitles are"} now
              saved.
            </span>
            <button
              type="button"
              onClick={() => setSavePhase({ kind: "idle" })}
              className="font-semibold text-white hover:underline"
            >
              Dismiss
            </button>
          </div>
        ) : savePhase.kind === "error" ? (
          <div
            role="alert"
            className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-200"
          >
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
              {savePhase.message}
            </span>
            <button
              type="button"
              onClick={() => setSavePhase({ kind: "idle" })}
              className="font-semibold text-white hover:underline"
            >
              Dismiss
            </button>
          </div>
        ) : null}
      </header>

      {/* Right-hand Narration Editor sidebar (bottom panel on narrow screens) */}
      <aside
        aria-label="Narration editor"
        className="row-start-3 flex min-h-0 flex-col border-t border-white/10 bg-[#0e1118] lg:col-start-2 lg:row-start-2 lg:border-l lg:border-t-0"
      >
        <div className="flex-1 space-y-3 overflow-y-auto p-3">
          {/* Interactive waveform + manual range selector */}
          <NarrationWaveform
            peaks={peaks}
            narrationState={peaks ? "ready" : narrationState}
            durationMs={effectiveDurationMs}
            audioOffsetMs={audioOffsetMs}
            segments={segments}
            spanEdits={spanEdits}
            selectedSegmentId={selectedSegmentId}
            disabled={!isStreamReady || recordingMic || isSaving}
            onSelectSegment={handleSelectSegment}
            onAddSegmentRange={handleAddSegmentRange}
          />

          {/* Reusable Studio TTS provider & voice setup */}
          <StudioTtsSetupPanel
            setup={ttsSetup}
            userId={user?.id ?? null}
            authLoading={authLoading}
            capabilitiesLoading={capabilitiesLoading}
            disabled={isBusy}
            voiceTask={voiceTask}
            onProviderChange={handleProviderChange}
            onAthanLabVoiceChange={reportAthanLabVoice}
            onAthanLabReadyChange={reportAthanLabReadiness}
            onHowardServerChange={reportHowardServer}
            onVoxCpm2LocalServerChange={reportVoxCpm2LocalServer}
            onVoxCpm2OptionsChange={reportVoxCpm2Options}
            onAudioVerificationChange={reportAudioVerification}
            onSelectedVoiceChange={setNarratorVoice}
            onVoiceTaskChange={reportVoiceTask}
            onError={setActionError}
          />

          {actionError ? (
            <div
              role="alert"
              className="flex items-start justify-between gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-2 text-xs text-rose-200"
            >
              <span>{actionError}</span>
              <button
                type="button"
                aria-label="Dismiss error"
                onClick={() => setActionError(null)}
                className="shrink-0 text-rose-300 hover:text-white"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          {/* Selected segment editor */}
          {selectedSegment && selectedProjected ? (
            <SegmentInspector
              segment={selectedSegment}
              projected={selectedProjected}
              bounds={selectedBounds}
              provider={provider}
              voiceSetup={resolvedVoice}
              seed={ttsSeed}
              synthesizing={synthesizing}
              synthesisPhase={synthesisPhase}
              recordingMic={recordingMic}
              micElapsedMs={micElapsedMs}
              micLevel={micLevel}
              disabled={isSaving || rebuildingAudio}
              onSeedChange={setTtsSeed}
              onRerollSeed={handleRerollSeed}
              onTextChange={(nextText) =>
                updateSegments((current) =>
                  current.map((item) =>
                    item.id === selectedSegment.id ? { ...item, text: nextText } : item,
                  ),
                )
              }
              onBoundsChange={(nextStart, nextEnd) =>
                updateSegments((current) =>
                  current.map((item) =>
                    item.id === selectedSegment.id
                      ? { ...item, start: nextStart, end: nextEnd }
                      : item,
                  ),
                )
              }
              onPlayInContext={handlePlayInContext}
              onRegenerateTts={(seg, seedOverride) => void handleRegenerateTts(seg, seedOverride)}
              onStartMicRecording={(seg) => void handleStartMicRecording(seg)}
              onStopMicRecording={() => void handleStopMicRecording()}
              onDiscardReplacement={(segmentId) =>
                updateSegments((current) =>
                  current.map((item) =>
                    item.id === segmentId ? { ...item, replacement: null } : item,
                  ),
                )
              }
              onRevertSegment={(segmentId) =>
                updateSegments((current) =>
                  current.map((item) =>
                    item.id === segmentId
                      ? {
                          ...item,
                          start: item.originalStart,
                          end: item.originalEnd,
                          text: item.originalText,
                          replacement: null,
                        }
                      : item,
                  ),
                )
              }
              onDeleteSegment={(segmentId) => {
                updateSegments((current) => current.filter((item) => item.id !== segmentId));
                setSelectedSegmentId(null);
              }}
              onPlayOriginalSlice={narrationState === "ready" ? handlePlayOriginalSlice : undefined}
            />
          ) : null}

          {/* Segments header + track switcher / auto-caption for uncaptioned lessons */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Captions className="size-3.5 text-slate-400" aria-hidden="true" />
                <span>Segments ({segments.length})</span>
              </div>

              <div className="flex items-center gap-1.5">
                {captionTracks.length > 1 ? (
                  <select
                    aria-label="Caption track"
                    value={activeTrackId ?? ""}
                    disabled={isBusy}
                    onChange={(event) => handleSwitchTrack(event.target.value)}
                    className="rounded-md border border-white/10 bg-[#151924] px-2 py-1 text-[11px] text-slate-200"
                  >
                    {captionTracks.map((track) => (
                      <option key={track.id} value={track.id}>
                        {captionTrackLabel(track)}
                      </option>
                    ))}
                  </select>
                ) : null}

                {segments.length === 0 && currentRecording && narrationState === "ready" ? (
                  captionGenRunning ? (
                    <button
                      type="button"
                      onClick={captionGeneration.cancel}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20"
                    >
                      <X className="size-3" aria-hidden="true" />
                      Cancel
                    </button>
                  ) : (
                    <>
                      <RecognizerSelect
                        alternative="whisper"
                        value={captionGeneration.recognizer}
                        onChange={captionGeneration.setRecognizer}
                        disabled={isBusy}
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void captionGeneration.start(currentRecording)}
                        className="inline-flex items-center gap-1 rounded-md border border-pinata-purple/40 bg-pinata-purple/15 px-2 py-1 text-[11px] font-semibold text-white hover:bg-pinata-purple/25 disabled:opacity-40"
                      >
                        <Sparkles className="size-3" aria-hidden="true" />
                        Auto-generate captions
                      </button>
                    </>
                  )
                ) : null}
              </div>
            </div>

            {captionGenRunning ? (
              <div
                role="status"
                className="flex items-center gap-2 rounded-lg border border-pinata-purple/30 bg-pinata-purple/10 px-3 py-2 text-xs text-slate-200"
              >
                <Loader2 className="size-3.5 animate-spin text-pinata-purple" aria-hidden="true" />
                <span>{captionGenProgressText}</span>
              </div>
            ) : captionGeneration.state.status === "failed" ? (
              <p role="alert" className="text-xs text-rose-300">
                {captionGeneration.state.message}
              </p>
            ) : null}

            {segments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-[#151924]/70 p-4 text-center text-xs text-slate-400">
                <p className="font-medium text-slate-200">This lesson has no subtitles yet</p>
                <p className="mt-1 leading-relaxed">
                  Click <strong className="text-slate-200">Auto-generate captions</strong> above to
                  transcribe the narration automatically, or drag across the waveform (or mark Start
                  &amp; End at the playhead) to select any part and edit or re-record it.
                </p>
              </div>
            ) : (
              <SegmentList
                segments={segments}
                spanEdits={spanEdits}
                selectedSegmentId={selectedSegmentId}
                onSelect={(seg) => handleSelectSegment(seg.id)}
              />
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
