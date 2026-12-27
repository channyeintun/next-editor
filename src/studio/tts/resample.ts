import { SPEECH_SAMPLE_RATE } from "../../speech/transcription";
/**
 * Deterministic, environment-agnostic rational polyphase Kaiser-windowed sinc
 * resampler. Shared by AthanLab WAV normalization (arbitrary rate → 48 kHz)
 * and audio verification (synthesizer rate → 16 kHz).
 */

/** Rates this module reads and writes; outside them a header is not trusted. */
const MIN_SAMPLE_RATE = 8_000;
const MAX_SAMPLE_RATE = 384_000;

/** Zero crossings of the windowed sinc on each side of its centre. */
const ZERO_CROSSINGS = 16;
/** Passband edge as a share of the lower rate's Nyquist frequency. */
const CUTOFF_RATIO = 0.95;
/** Kaiser window shape: about 86 dB of stopband attenuation. */
const KAISER_BETA = 8.6;

export function assertSampleRate(sampleRate: number, what: string): void {
  if (
    !Number.isInteger(sampleRate) ||
    sampleRate < MIN_SAMPLE_RATE ||
    sampleRate > MAX_SAMPLE_RATE
  ) {
    throw new Error(
      `${what} sample rate ${sampleRate} Hz is outside ${MIN_SAMPLE_RATE}–${MAX_SAMPLE_RATE} Hz`,
    );
  }
}

function greatestCommonDivisor(left: number, right: number): number {
  let a = left;
  let b = right;
  while (b !== 0) {
    [a, b] = [b, a % b];
  }
  return a;
}

/** Zeroth-order modified Bessel function of the first kind (power series). */
function besselI0(x: number): number {
  const halfX = x / 2;
  let sum = 1;
  let term = 1;
  for (let k = 1; k < 64; k++) {
    term *= (halfX / k) * (halfX / k);
    sum += term;
    if (term < sum * 1e-15) {
      break;
    }
  }
  return sum;
}

interface PolyphaseFilter {
  /** Interpolation factor L: output samples per `down` input samples. */
  up: number;
  /** Decimation factor M. */
  down: number;
  /** Input samples each output sample reads. */
  taps: number;
  /** Phase p's taps are `coefficients[p * taps … (p + 1) * taps)`. */
  coefficients: Float64Array;
}

/**
 * The resampling filter for fromRate → toRate: a lowpass sinc cut at
 * CUTOFF_RATIO of the lower rate's Nyquist frequency, Kaiser-windowed across
 * ZERO_CROSSINGS zero crossings each side, sampled at the `up` fractional
 * offsets an output sample can fall on between two input samples. Each phase
 * sums to exactly 1, so no phase changes the level of the signal (or adds a
 * ripple at the phase rate).
 */
function designPolyphaseFilter(fromRate: number, toRate: number): PolyphaseFilter {
  const divisor = greatestCommonDivisor(fromRate, toRate);
  const up = toRate / divisor;
  const down = fromRate / divisor;
  // Cutoff in cycles per input sample; the sinc crosses zero every 1 / (2 · cutoff).
  const cutoff = (CUTOFF_RATIO * Math.min(fromRate, toRate)) / 2 / fromRate;
  const halfWidth = ZERO_CROSSINGS / (2 * cutoff);
  const reach = Math.ceil(halfWidth);
  const taps = 2 * reach;
  const coefficients = new Float64Array(up * taps);
  const windowNorm = besselI0(KAISER_BETA);

  for (let phase = 0; phase < up; phase++) {
    const fraction = phase / up;
    const row = phase * taps;
    let sum = 0;
    for (let tap = 0; tap < taps; tap++) {
      // Tap `tap` reads input sample n0 + 1 − reach + tap, for an output at n0 + fraction.
      const distance = fraction - (tap + 1 - reach);
      const position = distance / halfWidth;
      if (Math.abs(position) >= 1) {
        continue;
      }
      const window = besselI0(KAISER_BETA * Math.sqrt(1 - position * position)) / windowNorm;
      const argument = Math.PI * 2 * cutoff * distance;
      const sinc = argument === 0 ? 1 : Math.sin(argument) / argument;
      coefficients[row + tap] = window * sinc;
      sum += window * sinc;
    }
    for (let tap = 0; tap < taps; tap++) {
      coefficients[row + tap] /= sum;
    }
  }
  return { up, down, taps, coefficients };
}

/**
 * Resample with a rational polyphase Kaiser-windowed sinc filter. The output
 * holds `ceil(n · toRate / fromRate)` samples; equal rates return the input.
 */
export function resampleKaiserSinc(
  samples: Float32Array,
  fromRate: number,
  toRate: number,
): Float32Array {
  assertSampleRate(fromRate, "Source");
  assertSampleRate(toRate, "Target");
  if (fromRate === toRate) {
    return samples;
  }
  const { up, down, taps, coefficients } = designPolyphaseFilter(fromRate, toRate);
  const reach = taps / 2;
  const outputLength = Math.ceil((samples.length * up) / down);
  // Zeros stand in for the signal before and after the take, so every tap
  // reads inside the array.
  const padded = new Float32Array(samples.length + taps);
  padded.set(samples, reach);
  const output = new Float32Array(outputLength);

  let inputIndex = 0;
  let phase = 0;
  for (let index = 0; index < outputLength; index++) {
    const row = phase * taps;
    // padded[inputIndex + 1 + tap] is input sample inputIndex + 1 − reach + tap.
    const first = inputIndex + 1;
    let accumulator = 0;
    for (let tap = 0; tap < taps; tap++) {
      accumulator += coefficients[row + tap] * padded[first + tap];
    }
    output[index] = accumulator;
    phase += down;
    if (phase >= up) {
      const steps = Math.floor(phase / up);
      inputIndex += steps;
      phase -= steps * up;
    }
  }
  return output;
}

/** Normalize a synthesized mono PCM16 take for on-device recognition. */
export function speechSamples(pcm: Int16Array, sampleRate: number): Float32Array {
  const floats = Float32Array.from(pcm, (value) => (value < 0 ? value / 0x8000 : value / 0x7fff));
  return resampleKaiserSinc(floats, sampleRate, SPEECH_SAMPLE_RATE);
}
