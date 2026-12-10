import { decodeAudioBlob } from "../core/src/utils/audioDecode";
import { encodeMonoPcmToOggOpus, OGG_OPUS_MIME } from "../core/src/utils/oggOpus";
import { encodeWavPcm16, floatTo16BitPcm } from "../core/src/utils/wavPcm16";
import {
  measureIntegratedLoudness,
  NARRATION_LOUDNESS_TARGET_LUFS,
  NARRATION_MAX_GAIN_DB,
  NARRATION_PEAK_CEILING_DBFS,
} from "../studio/tts/loudness";
import { trimSilence } from "../studio/tts/wav";

/**
 * Variable-length narration audio splicing.
 *
 * Speech is edited at 24 kHz mono (matching core's audioEdit.ts and Opus
 * super-wideband coding). Each segment replacement is spliced in at its exact
 * natural length — shorter or longer than the original slot — loudness-matched
 * to the surrounding lesson narration and crossfaded at splice boundaries so
 * edits never click. The caller retimes the recording's visual and caption
 * tracks to match the resulting span durations (retimeRecording.ts).
 */

export const NARRATION_EDIT_SAMPLE_RATE = 24_000;

/** Crossfade length at splice boundaries so edits never click. */
const SPLICE_FADE_MS = 8;

export interface AudioSpanReplacement {
  /** Segment start on the original recording timeline (ms). */
  startMs: number;
  /** Segment end on the original recording timeline (ms). */
  endMs: number;
  /** Replacement mono samples at the working sample rate. */
  samples: Float32Array;
}

export interface SplicedAudioResult {
  samples: Float32Array<ArrayBuffer>;
  durationMs: number;
}

export function msToFrame(ms: number, sampleRate: number): number {
  return Math.max(0, Math.round((ms / 1000) * sampleRate));
}

export function framesToMs(frames: number, sampleRate: number): number {
  return (frames / sampleRate) * 1000;
}

function fadeOut(samples: Float32Array, end: number, length: number): void {
  const start = Math.max(0, end - length);
  const span = end - start;
  for (let index = start; index < end; index++) {
    samples[index] *= (end - index) / (span + 1);
  }
}

function fadeIn(samples: Float32Array, start: number, length: number): void {
  const end = Math.min(samples.length, start + length);
  const span = end - start;
  for (let index = start; index < end; index++) {
    samples[index] *= (index - start + 1) / (span + 1);
  }
}

/**
 * Level a replacement clip to match the surrounding lesson's integrated loudness
 * while respecting the same ±maxGainDb and peak ceiling limits Studio uses.
 */
export function matchClipLoudness(
  clip: Float32Array,
  targetLufs: number | null,
  sampleRate: number = NARRATION_EDIT_SAMPLE_RATE,
): Float32Array<ArrayBuffer> {
  let peak = 0;
  for (let i = 0; i < clip.length; i++) {
    const abs = Math.abs(clip[i]);
    if (abs > peak) peak = abs;
  }
  if (peak === 0) {
    return new Float32Array(clip);
  }

  const measuredLufs = measureIntegratedLoudness(clip, sampleRate);
  if (measuredLufs === null) {
    return new Float32Array(clip);
  }

  const desiredLufs = targetLufs ?? NARRATION_LOUDNESS_TARGET_LUFS;
  const gainDb = Math.min(
    NARRATION_MAX_GAIN_DB,
    Math.max(-NARRATION_MAX_GAIN_DB, desiredLufs - measuredLufs),
  );
  const ceiling = 10 ** (NARRATION_PEAK_CEILING_DBFS / 20);
  const gain = Math.min(10 ** (gainDb / 20), ceiling / peak);
  if (Math.abs(gain - 1) < 1e-4) {
    return new Float32Array(clip);
  }

  const leveled = new Float32Array(clip.length);
  for (let i = 0; i < clip.length; i++) {
    leveled[i] = Math.max(-1, Math.min(1, clip[i] * gain));
  }
  return leveled;
}

/**
 * Pure variable-length audio splice: replaces each segment's `[startMs, endMs]`
 * slice in `baseSamples` with its replacement clip at the replacement's natural
 * length, updating total length accordingly.
 */
export function spliceReplacementsIntoSamples(
  baseSamples: Float32Array<ArrayBuffer>,
  sampleRate: number,
  replacements: readonly AudioSpanReplacement[],
  audioStartOffsetMs = 0,
): SplicedAudioResult {
  if (replacements.length === 0) {
    return {
      samples: baseSamples.slice(),
      durationMs: framesToMs(baseSamples.length, sampleRate),
    };
  }

  const baseLufs = measureIntegratedLoudness(baseSamples, sampleRate);
  const fadeFrames = Math.max(1, msToFrame(SPLICE_FADE_MS, sampleRate));
  const sorted = [...replacements].sort((a, b) => a.startMs - b.startMs);

  const normalized = sorted.map((item) => {
    const startFrame = Math.min(
      baseSamples.length,
      msToFrame(item.startMs - audioStartOffsetMs, sampleRate),
    );
    const endFrame = Math.max(
      startFrame,
      Math.min(baseSamples.length, msToFrame(item.endMs - audioStartOffsetMs, sampleRate)),
    );
    return {
      startFrame,
      endFrame,
      leveled: matchClipLoudness(item.samples, baseLufs, sampleRate),
    };
  });

  // Compute exact total output frame count.
  let totalFrames = 0;
  let cursor = 0;
  for (const item of normalized) {
    const start = Math.max(cursor, item.startFrame);
    const end = Math.max(start, item.endFrame);
    totalFrames += start - cursor + item.leveled.length;
    cursor = end;
  }
  totalFrames += baseSamples.length - cursor;

  const output = new Float32Array(Math.max(1, totalFrames));
  let readCursor = 0;
  let writeCursor = 0;
  let justSpliced = false;

  for (const item of normalized) {
    const start = Math.max(readCursor, item.startFrame);
    const end = Math.max(start, item.endFrame);

    // Copy untouched original audio before this replacement.
    const untouchedLen = start - readCursor;
    if (untouchedLen > 0) {
      output.set(baseSamples.subarray(readCursor, start), writeCursor);
      if (justSpliced) {
        fadeIn(output, writeCursor, Math.min(fadeFrames, untouchedLen));
      }
      writeCursor += untouchedLen;
      fadeOut(output, writeCursor, Math.min(fadeFrames, untouchedLen));
    }

    // Copy loudness-matched replacement clip at its exact natural length.
    const clip = item.leveled;
    if (clip.length > 0) {
      const clipFade = Math.min(fadeFrames, Math.floor(clip.length / 2));
      if (clipFade > 0) {
        fadeIn(clip, 0, clipFade);
        fadeOut(clip, clip.length, clipFade);
      }
      output.set(clip, writeCursor);
      writeCursor += clip.length;
    }

    readCursor = end;
    justSpliced = true;
  }

  // Copy remaining original audio tail after the last replacement.
  const tailLen = baseSamples.length - readCursor;
  if (tailLen > 0) {
    output.set(baseSamples.subarray(readCursor), writeCursor);
    if (justSpliced) {
      fadeIn(output, writeCursor, Math.min(fadeFrames, tailLen));
    }
  }

  return {
    samples: output,
    durationMs: framesToMs(output.length, sampleRate),
  };
}

/** Decode any browser-playable audio Blob into mono Float32 samples at `sampleRate`. */
export async function decodeBlobToMono(
  blob: Blob,
  sampleRate: number = NARRATION_EDIT_SAMPLE_RATE,
): Promise<Float32Array<ArrayBuffer>> {
  const buffer = await decodeAudioBlob(blob, sampleRate);
  if (buffer.numberOfChannels === 1) {
    return new Float32Array(buffer.getChannelData(0));
  }
  const mono = new Float32Array(buffer.length);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < mono.length; i++) {
      mono[i] += data[i] / buffer.numberOfChannels;
    }
  }
  return mono;
}

/** Create a silent mono buffer matching a silent lesson's duration. */
export function createSilentSamples(
  durationMs: number,
  sampleRate: number = NARRATION_EDIT_SAMPLE_RATE,
): Float32Array<ArrayBuffer> {
  return new Float32Array(Math.max(1, msToFrame(durationMs, sampleRate)));
}

/**
 * Trim accidental leading/trailing silence from a manual mic take so pressing
 * Start/Stop a fraction of a second early/late does not add dead air.
 */
export function trimMicClipSilence(
  samples: Float32Array,
  sampleRate: number = NARRATION_EDIT_SAMPLE_RATE,
): Float32Array<ArrayBuffer> {
  const trimmed = trimSilence(samples, sampleRate, { headPadMs: 30, tailPadMs: 80 });
  return new Float32Array(trimmed);
}

/** Synchronous 16-bit PCM WAV Blob for immediate in-browser A/B take preview. */
export function encodeSamplesToWavBlob(
  samples: Float32Array,
  sampleRate: number = NARRATION_EDIT_SAMPLE_RATE,
): Blob {
  const wav = encodeWavPcm16(floatTo16BitPcm(samples), sampleRate);
  return new Blob([wav], { type: "audio/wav" });
}

/** Encode edited mono narration as Ogg/Opus (matching core's audioEdit.ts), with WAV fallback. */
export async function encodeNarrationSamples(
  samples: Float32Array<ArrayBuffer>,
  sampleRate: number = NARRATION_EDIT_SAMPLE_RATE,
): Promise<Blob> {
  if (samples.length === 0) {
    throw new Error("The edited narration is empty.");
  }
  if (typeof AudioEncoder !== "undefined") {
    try {
      const bytes = await encodeMonoPcmToOggOpus(
        {
          length: samples.length,
          sampleRate,
          read: (offset, frames) => samples.subarray(offset, offset + frames),
        },
        { vendor: "next-editor" },
      );
      return new Blob([bytes], { type: OGG_OPUS_MIME });
    } catch (error) {
      console.warn("Could not encode the edited narration as Opus; saving it as WAV:", error);
    }
  }
  return encodeSamplesToWavBlob(samples, sampleRate);
}
