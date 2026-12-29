import { useState } from "react";
import type { Recording } from "@app/core/src";
import { parseCaptionFile } from "@app/captions/importCaptionFile";
import { serializeCuesToVtt } from "@app/captions/serializeVtt";
import { describeCaptionGeneration, useCaptionJob } from "@app/hooks/useCaptionJob";
import type { TinyAsrChoice } from "@app/speech/recognizer";
import { MAX_CAPTION_BYTES } from "../../lessons/uploadLimits";
import type { UploadCaptionInput } from "./uploadLesson";

interface SelectedCaption extends UploadCaptionInput {
  label: string;
}

type UploadRecognizer = TinyAsrChoice | "raj";

/** The share form owns these tracks, including when opened outside the editor after sign-in. */
export function useUploadCaptions(recording: Recording) {
  const [tracks, setTracks] = useState<SelectedCaption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [recognizer, setRecognizer] = useState<UploadRecognizer>("tinyasr");
  const job = useCaptionJob(recording.id);
  const running = job.state.status === "running";
  const busy = running || reading;
  const unavailable = recording.pendingAudioEdit
    ? "Wait for audio edits to finish before transcribing."
    : !recording.audioBlob && !recording.audioUrl
      ? "Transcription needs a recording with audio."
      : null;

  const clearError = () => {
    setError(null);
    if (job.state.status === "failed") job.cancel();
  };

  // Check the whole selection before attaching any of it. Both sources become
  // WebVTT files, which can be larger than the original SRT or transcript.
  const attach = (additions: SelectedCaption[]) => {
    const next = [...tracks];
    for (const track of additions) {
      if (next.some(({ language }) => language === track.language)) {
        setError(
          `A "${track.language}" track is already attached. Remove it first or add a file named lesson.<lang>.vtt for a different language.`,
        );
        return;
      }
      if (new Blob([serializeCuesToVtt(track.cues)]).size > MAX_CAPTION_BYTES) {
        setError(`"${track.label}" exceeds the 2 MB caption limit as WebVTT.`);
        return;
      }
      next.push(track);
    }
    setTracks(next);
  };

  const addFiles = async (files: File[]) => {
    if (busy || !files.length) return;
    clearError();
    setReading(true);
    const additions: SelectedCaption[] = [];
    for (const file of files) {
      if (file.size > MAX_CAPTION_BYTES) {
        setError(`"${file.name}" is too large — 2MB max.`);
        break;
      }
      const parsed = await parseCaptionFile(file, { reloadOnChunkError: false });
      if ("error" in parsed) {
        setError(parsed.error);
        break;
      }
      additions.push({ ...parsed, label: file.name });
    }
    setReading(false);
    if (additions.length === files.length) attach(additions);
  };

  const transcribe = () => {
    if (busy || unavailable) return;
    setError(null);
    void job.start(recording, recognizer, (language, cues) => {
      const model = recognizer === "raj" ? "Raj 0.6B" : "TinyASR";
      attach([{ language, cues, label: `Transcribed with ${model}` }]);
    });
  };

  const remove = (language: string) => {
    clearError();
    setTracks(tracks.filter((track) => track.language !== language));
  };

  return {
    tracks,
    busy,
    unavailable,
    error: job.state.status === "failed" ? job.state.message : error,
    progress: running ? describeCaptionGeneration(job.state) : null,
    recognizer,
    selectRecognizer: (choice: UploadRecognizer) => {
      clearError();
      setRecognizer(choice);
    },
    addFiles,
    remove,
    transcribe,
    cancel: job.cancel,
  };
}
