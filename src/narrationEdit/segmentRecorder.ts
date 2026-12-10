import type { ReplacementAudio } from "./narrationSegments";
import {
  decodeBlobToMono,
  encodeSamplesToWavBlob,
  framesToMs,
  NARRATION_EDIT_SAMPLE_RATE,
  trimMicClipSilence,
} from "./narrationSplice";

const PREFERRED_AUDIO_MIMES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
  "audio/mp4",
];

function pickSupportedAudioMime(): string | undefined {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return undefined;
  }
  return PREFERRED_AUDIO_MIMES.find((mime) => MediaRecorder.isTypeSupported(mime));
}

export interface ActiveMicRecording {
  /** Stop recording, trim accidental lead-in/tail silence, and return the decoded take. */
  stop(): Promise<ReplacementAudio>;
  /** Abort immediately and release the microphone. */
  cancel(): void;
}

export interface StartSegmentMicOptions {
  /** Optional audio input device ID from user recording settings. */
  deviceId?: string | null;
  /** Periodic callback with elapsed ms and normalized mic level (0..1). */
  onTick?: (elapsedMs: number, level: number) => void;
}

/**
 * Start a browser microphone recording for one narration segment.
 * Releases the microphone cleanly on both `stop()` and `cancel()`.
 */
export async function startSegmentMicRecording(
  options: StartSegmentMicOptions = {},
): Promise<ActiveMicRecording> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
    throw new Error("Microphone recording is not supported in this browser.");
  }

  const audioConstraints: MediaTrackConstraints | boolean = options.deviceId
    ? { deviceId: { exact: options.deviceId } }
    : true;
  const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });

  const mimeType = pickSupportedAudioMime();
  let recorder: MediaRecorder;
  try {
    recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  } catch (error) {
    for (const track of stream.getTracks()) track.stop();
    throw error;
  }

  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };

  // Optional live level meter via Web Audio AnalyserNode.
  let audioCtx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let meterData: Uint8Array<ArrayBuffer> | null = null;
  try {
    if (typeof AudioContext !== "undefined") {
      audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      meterData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    }
  } catch {
    audioCtx?.close().catch(() => undefined);
    audioCtx = null;
    analyser = null;
  }

  const startedAt = performance.now();
  const tickTimer = window.setInterval(() => {
    let level = 0;
    if (analyser && meterData) {
      analyser.getByteTimeDomainData(meterData);
      let peak = 0;
      for (let i = 0; i < meterData.length; i++) {
        const centered = Math.abs(meterData[i] - 128) / 128;
        if (centered > peak) peak = centered;
      }
      level = Math.min(1, peak * 1.8);
    }
    options.onTick?.(performance.now() - startedAt, level);
  }, 60);

  const cleanup = () => {
    window.clearInterval(tickTimer);
    for (const track of stream.getTracks()) track.stop();
    audioCtx?.close().catch(() => undefined);
    audioCtx = null;
  };

  let settled = false;
  recorder.start(100);

  return {
    stop: () =>
      new Promise<ReplacementAudio>((resolve, reject) => {
        if (settled) {
          reject(new Error("Recording has already ended."));
          return;
        }
        settled = true;

        recorder.onerror = () => {
          cleanup();
          reject(new Error("Microphone recording failed."));
        };
        recorder.onstop = () => {
          cleanup();
          const recordedBlob = new Blob(chunks, {
            type: recorder.mimeType || mimeType || "audio/webm",
          });
          if (recordedBlob.size === 0) {
            reject(new Error("No audio was captured from the microphone."));
            return;
          }
          void decodeBlobToMono(recordedBlob, NARRATION_EDIT_SAMPLE_RATE)
            .then((rawSamples) => {
              const trimmed = trimMicClipSilence(rawSamples, NARRATION_EDIT_SAMPLE_RATE);
              if (trimmed.length === 0) {
                throw new Error("No speech was detected in the recording.");
              }
              const durationMs = framesToMs(trimmed.length, NARRATION_EDIT_SAMPLE_RATE);
              resolve({
                samples: trimmed,
                sampleRate: NARRATION_EDIT_SAMPLE_RATE,
                durationMs,
                previewBlob: encodeSamplesToWavBlob(trimmed, NARRATION_EDIT_SAMPLE_RATE),
                source: "mic",
              });
            })
            .catch(reject);
        };

        if (recorder.state !== "inactive") {
          recorder.stop();
        } else {
          cleanup();
          reject(new Error("Microphone recorder stopped unexpectedly."));
        }
      }),

    cancel: () => {
      if (settled) return;
      settled = true;
      recorder.onstop = null;
      recorder.onerror = null;
      if (recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          // Ignore stop errors during cancel.
        }
      }
      cleanup();
    },
  };
}
