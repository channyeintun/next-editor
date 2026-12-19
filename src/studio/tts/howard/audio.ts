import type { RajVerificationResult } from "../raj/verify";

/**
 * Chunk-level audio cleanup, quality assessment, and stitching for Howard 0.6B.
 *
 * Howard's Q8_0 / Q4_K_M GGUF outputs occasionally carry long leading/trailing
 * silence (sometimes with an isolated click that defeats peak-only trimming),
 * unnatural multi-second internal pauses, early-EOS truncations, frame-capped
 * runaways, empty 0-frame WAVs, or hard-clipped static. Processing each chunk
 * with frame-RMS trimming, internal long-pause compaction, anti-click edge
 * fades, and defect scoring lets the synthesizer retry broken chunks without
 * distorting healthy speech.
 */

const FRAME_MS = 10;
/** Below this RMS (~ -48 dBFS), a frame counts as silence regardless of chunk level. */
const SILENCE_FLOOR_RMS = 0.004;
/** Adaptive floor relative to the chunk's 95th-percentile frame RMS (~ -26 dB). */
const SILENCE_RATIO = 0.05;
const LOUD_PERCENTILE = 0.95;

/** Silence kept before the first and after the last voiced frame of a chunk. */
const HEAD_PAD_MS = 30;
const TAIL_PAD_MS = 60;

/** Internal quiet runs longer than MAX are compacted to TARGET with a smooth crossfade. */
const MAX_INTERNAL_PAUSE_MS = 450;
const TARGET_INTERNAL_PAUSE_MS = 260;
const PAUSE_CROSSFADE_MS = 16;

/** Outer edge fades that eliminate DC clicks when joining chunks. */
const FADE_IN_MS = 5;
const FADE_OUT_MS = 10;

/** Full-scale Int16 threshold and fraction that identify hard-clipped noise/buzzing. */
const CLIPPED_SAMPLE_LEVEL = 32_760;
const MAX_CLIPPED_FRACTION = 0.02;

/**
 * Duration bounds per estimated spoken syllable (Burmese speech is typically
 * 160–240 ms/syllable). Wide margins avoid rejecting normal fast/slow reads
 * while catching early-EOS truncation and runaway gibberish/repetition.
 */
const EXPECTED_MS_PER_SYLLABLE = 190;
const MIN_SYLLABLES_FOR_SHORT_CHECK = 8;
const MIN_MS_PER_SYLLABLE = 45;
const MAX_MS_PER_SYLLABLE = 480;
const MIN_OVERLONG_FLOOR_MS = 4_500;

export type HowardChunkDefect =
  | "ok"
  | "too-long"
  | "too-short"
  | "transcript-mismatch"
  | "clipped"
  | "frame-cap";

const DEFECT_RANK: Record<HowardChunkDefect, number> = {
  ok: 0,
  "too-long": 1,
  "too-short": 2,
  "transcript-mismatch": 3,
  clipped: 4,
  "frame-cap": 5,
};

export interface HowardChunkAttempt {
  pcm: Int16Array;
  durationMs: number;
  hitFrameCap: boolean;
  defect: HowardChunkDefect;
  expectedMs: number;
  /** Present when Raj 0.6B transcript verification ran on this attempt. */
  verification?: RajVerificationResult;
}

function frameRmsList(pcm: Int16Array, frameLen: number): Float32Array {
  const frameCount = Math.ceil(pcm.length / frameLen);
  const rms = new Float32Array(frameCount);
  const scale = 1 / 0x8000;
  for (let frame = 0; frame < frameCount; frame += 1) {
    const start = frame * frameLen;
    const end = Math.min(pcm.length, start + frameLen);
    let sum = 0;
    for (let i = start; i < end; i += 1) {
      const value = pcm[i] * scale;
      sum += value * value;
    }
    rms[frame] = Math.sqrt(sum / (end - start));
  }
  return rms;
}

function silenceThresholdOf(rms: Float32Array): number {
  const sorted = rms.slice().sort();
  const loud = sorted.length > 0 ? sorted[Math.floor((sorted.length - 1) * LOUD_PERCENTILE)] : 0;
  return Math.max(SILENCE_FLOOR_RMS, loud * SILENCE_RATIO);
}

/**
 * Locate the first and last voiced frame, preferring runs of at least two
 * consecutive voiced frames (20 ms) so an isolated codec pop cannot defeat trim.
 */
function findOuterSpeechSpan(rms: Float32Array, threshold: number): [number, number] | null {
  let firstRun = -1;
  let lastRun = -1;
  let firstAny = -1;
  let lastAny = -1;
  let runStart = -1;

  for (let i = 0; i < rms.length; i += 1) {
    if (rms[i] >= threshold) {
      if (firstAny === -1) firstAny = i;
      lastAny = i;
      if (runStart === -1) runStart = i;
      if (i - runStart + 1 >= 2) {
        if (firstRun === -1) firstRun = runStart;
        lastRun = i;
      }
    } else {
      runStart = -1;
    }
  }

  if (firstRun !== -1) return [firstRun, lastRun];
  if (firstAny !== -1) return [firstAny, lastAny];
  return null;
}

/** Isolated 1–2 frame blips surrounded by at least this much silence count as quiet. */
const ISOLATED_BLIP_MAX_FRAMES = 2;
const ISOLATED_BLIP_SURROUND_FRAMES = 10;

/**
 * Mark each frame as voiced (1) or quiet (0), suppressing isolated 10–20 ms
 * codec clicks that sit inside >= 100 ms of silence on both sides so periodic
 * ticks cannot defeat internal-pause compaction.
 */
function voicedMaskOf(rms: Float32Array, threshold: number): Uint8Array {
  const voiced = new Uint8Array(rms.length);
  for (let i = 0; i < rms.length; i += 1) {
    voiced[i] = rms[i] >= threshold ? 1 : 0;
  }
  let i = 0;
  while (i < voiced.length) {
    if (!voiced[i]) {
      i += 1;
      continue;
    }
    const runStart = i;
    while (i < voiced.length && voiced[i]) {
      i += 1;
    }
    const runLen = i - runStart;
    if (runLen > ISOLATED_BLIP_MAX_FRAMES) continue;
    let quietLeft = 0;
    for (
      let j = runStart - 1;
      j >= 0 && !voiced[j] && quietLeft < ISOLATED_BLIP_SURROUND_FRAMES;
      j -= 1
    ) {
      quietLeft += 1;
    }
    let quietRight = 0;
    for (
      let j = i;
      j < voiced.length && !voiced[j] && quietRight < ISOLATED_BLIP_SURROUND_FRAMES;
      j += 1
    ) {
      quietRight += 1;
    }
    if (quietLeft >= ISOLATED_BLIP_SURROUND_FRAMES && quietRight >= ISOLATED_BLIP_SURROUND_FRAMES) {
      voiced.fill(0, runStart, i);
    }
  }
  return voiced;
}

function compactInternalPauses(
  pcm: Int16Array,
  voiced: Uint8Array,
  frameLen: number,
  sampleRate: number,
  startSample: number,
  endSample: number,
  firstVoicedFrame: number,
  lastVoicedFrame: number,
): Int16Array {
  const maxPauseFrames = Math.ceil(MAX_INTERNAL_PAUSE_MS / FRAME_MS);
  const crossfadeSamples = Math.round((PAUSE_CROSSFADE_MS / 1000) * sampleRate);
  const halfKeepSamples = Math.round(
    ((TARGET_INTERNAL_PAUSE_MS + PAUSE_CROSSFADE_MS) / 2 / 1000) * sampleRate,
  );

  const pieces: Int16Array[] = [];
  let cursor = startSample;
  let frame = firstVoicedFrame;

  while (frame <= lastVoicedFrame) {
    if (voiced[frame]) {
      frame += 1;
      continue;
    }
    const quietStartFrame = frame;
    while (frame <= lastVoicedFrame && !voiced[frame]) {
      frame += 1;
    }
    const quietLengthFrames = frame - quietStartFrame;
    if (quietLengthFrames <= maxPauseFrames) {
      continue;
    }
    const quietStartSample = quietStartFrame * frameLen;
    const quietEndSample = Math.min(endSample, frame * frameLen);
    if (quietEndSample - quietStartSample <= 2 * halfKeepSamples - crossfadeSamples) {
      continue;
    }

    // Keep the preceding speech plus the opening tail of the pause, crossfade
    // into the closing breath before the next syllable.
    const seamHeadStart = quietStartSample + halfKeepSamples - crossfadeSamples;
    const seamTailStart = quietEndSample - halfKeepSamples;
    pieces.push(pcm.slice(cursor, seamHeadStart));
    const seam = new Int16Array(crossfadeSamples);
    for (let i = 0; i < crossfadeSamples; i += 1) {
      const t = i / crossfadeSamples;
      seam[i] = Math.round(pcm[seamHeadStart + i] * (1 - t) + pcm[seamTailStart + i] * t);
    }
    pieces.push(seam);
    cursor = seamTailStart + crossfadeSamples;
  }

  if (pieces.length === 0) {
    return pcm.slice(startSample, endSample);
  }
  pieces.push(pcm.slice(cursor, endSample));
  const total = pieces.reduce((sum, piece) => sum + piece.length, 0);
  const out = new Int16Array(total);
  let offset = 0;
  for (const piece of pieces) {
    out.set(piece, offset);
    offset += piece.length;
  }
  return out;
}

function applyEdgeFades(pcm: Int16Array, sampleRate: number): void {
  const maxFade = Math.floor(pcm.length / 4);
  const fadeIn = Math.min(Math.round((FADE_IN_MS / 1000) * sampleRate), maxFade);
  const fadeOut = Math.min(Math.round((FADE_OUT_MS / 1000) * sampleRate), maxFade);
  for (let i = 0; i < fadeIn; i += 1) {
    pcm[i] = Math.round(pcm[i] * (i / fadeIn));
  }
  for (let i = 0; i < fadeOut; i += 1) {
    const idx = pcm.length - fadeOut + i;
    pcm[idx] = Math.round(pcm[idx] * (1 - i / fadeOut));
  }
}

/**
 * Trim leading/trailing silence by frame RMS, compact unnatural internal pauses
 * longer than 450 ms down to 260 ms, and apply short anti-click edge fades.
 * Returns null when the chunk has no voiced audio.
 */
export function processHowardChunkPcm(pcm: Int16Array, sampleRate: number): Int16Array | null {
  if (pcm.length === 0) return null;
  const frameLen = Math.max(1, Math.round((FRAME_MS / 1000) * sampleRate));
  const rms = frameRmsList(pcm, frameLen);
  const threshold = silenceThresholdOf(rms);
  const span = findOuterSpeechSpan(rms, threshold);
  if (!span) return null;

  const [firstFrame, lastFrame] = span;
  const headPad = Math.round((HEAD_PAD_MS / 1000) * sampleRate);
  const tailPad = Math.round((TAIL_PAD_MS / 1000) * sampleRate);
  const startSample = Math.max(0, firstFrame * frameLen - headPad);
  const endSample = Math.min(pcm.length, (lastFrame + 1) * frameLen + tailPad);

  const voiced = voicedMaskOf(rms, threshold);
  const compacted = compactInternalPauses(
    pcm,
    voiced,
    frameLen,
    sampleRate,
    startSample,
    endSample,
    firstFrame,
    lastFrame,
  );
  applyEdgeFades(compacted, sampleRate);
  return compacted;
}

function isHardClipped(pcm: Int16Array): boolean {
  if (pcm.length === 0) return false;
  let clipped = 0;
  for (let i = 0; i < pcm.length; i += 1) {
    if (Math.abs(pcm[i]) >= CLIPPED_SAMPLE_LEVEL) clipped += 1;
  }
  return clipped / pcm.length >= MAX_CLIPPED_FRACTION;
}

/**
 * Classify one processed chunk attempt. `hitFrameCap` must come from the raw
 * pre-trim PCM so trimming trailing silence never hides a runaway take.
 */
export function assessHowardChunkAttempt(
  pcm: Int16Array,
  sampleRate: number,
  hitFrameCap: boolean,
  syllables: number,
): HowardChunkAttempt {
  const durationMs = Math.round((pcm.length / sampleRate) * 1000);
  const expectedMs = syllables * EXPECTED_MS_PER_SYLLABLE;
  const minMs = syllables >= MIN_SYLLABLES_FOR_SHORT_CHECK ? syllables * MIN_MS_PER_SYLLABLE : 0;
  const maxMs = Math.max(MIN_OVERLONG_FLOOR_MS, syllables * MAX_MS_PER_SYLLABLE);

  let defect: HowardChunkDefect = "ok";
  if (hitFrameCap) {
    defect = "frame-cap";
  } else if (isHardClipped(pcm)) {
    defect = "clipped";
  } else if (durationMs < minMs) {
    defect = "too-short";
  } else if (durationMs > maxMs) {
    defect = "too-long";
  }

  return { pcm, durationMs, hitFrameCap, defect, expectedMs };
}

/** Return the healthier of two non-empty chunk attempts. */
export function pickBetterHowardAttempt(
  current: HowardChunkAttempt | null,
  candidate: HowardChunkAttempt,
): HowardChunkAttempt {
  if (!current) return candidate;
  const currentRank = DEFECT_RANK[current.defect];
  const candidateRank = DEFECT_RANK[candidate.defect];
  if (candidateRank !== currentRank) {
    return candidateRank < currentRank ? candidate : current;
  }
  if (
    current.defect === "transcript-mismatch" &&
    current.verification &&
    candidate.verification &&
    candidate.verification.cer !== current.verification.cer
  ) {
    return candidate.verification.cer < current.verification.cer ? candidate : current;
  }
  const currentDelta = Math.abs(current.durationMs - current.expectedMs);
  const candidateDelta = Math.abs(candidate.durationMs - candidate.expectedMs);
  return candidateDelta < currentDelta ? candidate : current;
}

/** Concatenate processed chunks with the exact silence gap assigned to each boundary. */
export function joinHowardChunks(
  chunks: readonly { pcm: Int16Array; gapAfterMs: number }[],
  sampleRate: number,
): Int16Array {
  let total = 0;
  const gapSamples = chunks.map((chunk, index) => {
    const gap =
      index === chunks.length - 1
        ? 0
        : Math.max(0, Math.round((chunk.gapAfterMs / 1000) * sampleRate));
    total += chunk.pcm.length + gap;
    return gap;
  });

  const out = new Int16Array(total);
  let offset = 0;
  for (let i = 0; i < chunks.length; i += 1) {
    out.set(chunks[i].pcm, offset);
    offset += chunks[i].pcm.length + gapSamples[i];
  }
  return out;
}
