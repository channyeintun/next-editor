import { useEffect, useState } from "react";
import type { Recording } from "../core/src";
import { useNextEditorActions } from "./useNextEditorContext";
import { useCaptionStoreTrigger } from "./useCaptionStore";
import type { CaptionRecognizer } from "../speech/recognizer";
import { captionTrackLabel, createCaptionTrack } from "../captions/captionTracks";
import { useCaptionJob } from "./useCaptionJob";

export { describeCaptionGeneration, type CaptionGenerationState } from "./useCaptionJob";

/**
 * Captions that were generated or imported, for the player's status region. A new `at`
 * makes the same words heard again.
 */
export interface CaptionNotice {
  text: string;
  at: number;
}

/** Generate a caption track for the loaded recording and show it in the player. */
export function useCaptionGeneration(recordingId: string | null) {
  const { addCaptionTrack } = useNextEditorActions();
  const captionTrigger = useCaptionStoreTrigger();
  const [recognizer, setRecognizer] = useState<CaptionRecognizer>("tinyasr");
  const job = useCaptionJob(recordingId, { reloadOnChunkError: true });
  // A finished job is otherwise silent: its menu row is in Settings, usually closed by then.
  const [notice, setNotice] = useState<CaptionNotice | null>(null);
  useEffect(() => () => setNotice(null), [recordingId]);

  const start = (recording: Recording) => {
    setNotice(null);
    return job.start(recording, recognizer, (language, cues) => {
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
    });
  };

  const cancel = () => {
    job.cancel();
    setNotice(null);
  };

  return { state: job.state, notice, start, cancel, recognizer, setRecognizer };
}

/** One player's captioning job, as useCaptionGeneration hands it out. */
export type CaptionGeneration = ReturnType<typeof useCaptionGeneration>;
