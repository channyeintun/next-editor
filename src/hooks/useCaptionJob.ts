import { useEffect, useRef, useState } from "react";
import type { CaptionCue, Recording } from "../core/src";
import type { CaptionRecognizer } from "../speech/recognizer";
import type { CaptionGenerationProgress } from "../captions/generateCaptions";
import { loadRecordingNarration } from "../storage/recordingSiblingMedia";
import { importWithChunkRecovery } from "../routeRecovery";

export type CaptionGenerationState =
  | { status: "idle" }
  | { status: "running"; progress: CaptionGenerationProgress | null }
  | { status: "failed"; message: string };

type OnCaptions = (language: string, cues: CaptionCue[]) => void;

// Keep the dynamic import outside the hook for the React Compiler. The player can
// recover a stale chunk by reloading. A share form would lose its unsaved take.
async function runCaptionJob(
  recording: Recording,
  recognizer: CaptionRecognizer,
  signal: AbortSignal,
  reloadOnChunkError: boolean,
  update: (state: CaptionGenerationState) => void,
  onCaptions: OnCaptions,
): Promise<void> {
  try {
    const load = () => import("../captions/generateCaptions");
    const { generateCaptions } = await (reloadOnChunkError
      ? importWithChunkRecovery(load, "generateCaptions")
      : load());
    signal.throwIfAborted();
    const narration = await loadRecordingNarration(recording, signal);
    if (!narration) throw new Error("This recording has no narration to caption.");
    const { language, cues } = await generateCaptions(recording, narration, {
      recognizer,
      signal,
      onProgress: (progress) => update({ status: "running", progress }),
    });
    // A worker or a local server can still answer after the user cancels or starts over.
    if (signal.aborted) return;
    if (cues.length === 0) {
      update({ status: "failed", message: "No speech was found in the narration." });
      return;
    }
    onCaptions(language, cues);
    update({ status: "idle" });
  } catch (error) {
    if (signal.aborted) return;
    console.error("Caption generation failed:", error);
    update({
      status: "failed",
      message: error instanceof Error ? error.message : "Captions could not be generated.",
    });
  }
}

/** One cancellable transcription. The caller decides where the resulting track belongs. */
export function useCaptionJob(recordingId: string | null, { reloadOnChunkError = false } = {}) {
  const [state, setState] = useState<CaptionGenerationState>({ status: "idle" });
  const abortRef = useRef<AbortController | null>(null);

  const cancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setState({ status: "idle" });
  };

  useEffect(() => cancel, [recordingId]);

  const start = async (
    recording: Recording,
    recognizer: CaptionRecognizer,
    onCaptions: OnCaptions,
  ) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setState({ status: "running", progress: null });
    // Worker progress travels on a separate port and can arrive after the result.
    const update = (next: CaptionGenerationState) => {
      if (abortRef.current === controller) setState(next);
    };
    await runCaptionJob(
      recording,
      recognizer,
      controller.signal,
      reloadOnChunkError,
      update,
      onCaptions,
    );
    if (abortRef.current === controller) abortRef.current = null;
  };

  return { state, start, cancel };
}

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
