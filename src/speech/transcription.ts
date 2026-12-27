/** The mono PCM input rate shared by the speech recognizers. */
export const SPEECH_SAMPLE_RATE = 16_000;

export interface TimedText {
  /** Seconds from the start of the audio. */
  start: number;
  end: number;
  text: string;
}

export type SpeechProgress = {
  phase: "model" | "transcribe";
  fraction: number;
};

export interface SpeechRequest {
  samples: Float32Array;
  language?: string;
  prompt?: string;
}
