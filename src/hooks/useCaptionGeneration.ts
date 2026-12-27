import { useEffect, useRef, useState } from "react";
import type { CaptionCue, Recording } from "../core/src";
import { useNextEditorActions } from "./useNextEditorContext";
import { useCaptionStoreTrigger } from "./useCaptionStore";
import type { CaptionRecognizer } from "../speech/recognizer";
import type { CaptionGenerationProgress } from "../captions/generateCaptions";
import { captionTrackLabel, createCaptionTrack } from "../captions/captionTracks";
import { loadRecordingNarration } from "../storage/recordingSiblingMedia";
import { importWithChunkRecovery } from "../routeRecovery";

export type CaptionGenerationState =
  | { status: "idle" }
  | { status: "running"; progress: CaptionGenerationProgress | null }
  | { status: "failed"; message: string };

/**
 * Captions that were generated or imported, for the player's status region. A new `at`
 * makes the same words heard again.
 */
export interface CaptionNotice {
  text: string;
  at: number;
}

/**
 * One captioning job: transcribes the narration, reports each state it goes through to
 * `update`, and hands the captions to `onCaptions` before it goes idle. `onSettled` runs last,
 * however the job ends. Outside the hook because the React Compiler cannot compile a function
 * holding `import()` or a `finally`.
 */
async function runCaptionJob(
  recording: Recording,
  controller: AbortController,
  recognizer: CaptionRecognizer,
  job: {
    update: (state: CaptionGenerationState) => void;
    onCaptions: (language: string, cues: CaptionCue[]) => void;
    onSettled: () => void;
  },
): Promise<void> {
  try {
    // Loaded on demand: the model code is only paid for by authors who caption. A chunk
    // gone after a deploy reloads the page once, like the panels' chunks.
    const { generateCaptions } = await importWithChunkRecovery(
      () => import("../captions/generateCaptions"),
      "generateCaptions",
    );
    const narration = await loadRecordingNarration(recording);
    if (!narration) throw new Error("This recording has no narration to caption.");
    const { language, cues } = await generateCaptions(recording, narration, {
      recognizer,
      signal: controller.signal,
      onProgress: (progress) => {
        if (!controller.signal.aborted) job.update({ status: "running", progress });
      },
    });
    if (cues.length === 0) {
      job.update({ status: "failed", message: "No speech was found in the narration." });
      return;
    }
    job.onCaptions(language, cues);
    job.update({ status: "idle" });
  } catch (error) {
    if (controller.signal.aborted) {
      job.update({ status: "idle" });
      return;
    }
    console.error("Caption generation failed:", error);
    job.update({
      status: "failed",
      message: error instanceof Error ? error.message : "Captions could not be generated.",
    });
  } finally {
    job.onSettled();
  }
}

/**
 * Generates captions for a recording's narration on this device (see
 * captions/generateCaptions.ts) and adds them as a track, shown at once. A job belongs to
 * the recording loaded as `recordingId`: loading another one (or none) stops it.
 */
export function useCaptionGeneration(recordingId: string | null) {
  const { addCaptionTrack } = useNextEditorActions();
  const captionTrigger = useCaptionStoreTrigger();
  const [recognizer, setRecognizer] = useState<CaptionRecognizer>("tinyasr");
  const [state, setState] = useState<CaptionGenerationState>({ status: "idle" });
  // A finished job is otherwise silent: its menu row is in Settings, usually closed by then.
  const [notice, setNotice] = useState<CaptionNotice | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // A job outliving the player would keep its worker (and the model) alive. One outliving
  // its recording would switch captions on in whichever lesson is loaded when it ends, and
  // its track would be dropped. A stopped job's own idle write is ignored, so this sets it.
  useEffect(
    () => () => {
      abortRef.current?.abort();
      abortRef.current = null;
      setState({ status: "idle" });
      setNotice(null);
    },
    [recordingId],
  );

  const start = async (recording: Recording) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setState({ status: "running", progress: null });
    setNotice(null);
    await runCaptionJob(recording, controller, recognizer, {
      // A cancelled or replaced job settles later; cancel() has already set idle, and
      // its late write must not reset the job that replaced it.
      update: (next) => {
        if (!controller.signal.aborted) setState(next);
      },
      onCaptions: (language, cues) => {
        const trackId = `auto-${language}-${Date.now()}`;
        const track = createCaptionTrack({
          id: trackId,
          language,
          cues,
          generated: true,
          isDefault: !recording.captions?.length,
        });
        addCaptionTrack(recording.id, track);
        // By id: the lesson may already have a track in this language.
        captionTrigger.selectTrack({ trackId, language });
        captionTrigger.setEnabled({ enabled: true });
        setNotice({
          text: `Captions generated: ${captionTrackLabel(track)}`,
          at: performance.now(),
        });
      },
      onSettled: () => {
        if (abortRef.current === controller) abortRef.current = null;
      },
    });
  };

  const cancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setState({ status: "idle" });
    setNotice(null);
  };

  return { state, notice, start, cancel, recognizer, setRecognizer };
}

/** One player's captioning job, as useCaptionGeneration hands it out. */
export type CaptionGeneration = ReturnType<typeof useCaptionGeneration>;

/** "Downloading the speech model… 40%" and the like. */
export function describeCaptionGeneration(state: CaptionGenerationState): string {
  if (state.status === "failed") return state.message;
  if (state.status !== "running") return "";
  const progress = state.progress;
  if (!progress) return "Preparing the narration…";
  const percent = Math.round(progress.fraction * 100);
  return progress.phase === "model"
    ? `Downloading the speech model… ${percent}%`
    : `Transcribing… ${percent}%`;
}
