import type { CaptionCue, Recording } from "../core/src/types";
import { decodeAudioBlob } from "../core/src/utils/audioDecode";
import { SPEECH_SAMPLE_RATE, type SpeechProgress, type TimedText } from "../speech/transcription";
import { transcribeWithTinyAsr } from "../speech/tinyasr/client";
import { wordsToCues } from "./wordsToCues";
import { displayLength, MAX_CUE_CHARACTERS, MAX_CUE_MS } from "./cueLimits";
import { transcribeWithWhisperWorker } from "./whisper/client";
import { tinyAsrLocale, type CaptionRecognizer } from "../speech/recognizer";
import { isWorkspaceTextFile } from "../types/workspace";
import { WORKSPACE_LESSON_TYPE_LABELS } from "../types/lessonTypes";

// ============================================================================
// Captions for a human-recorded narration, generated on this device: the audio
// never leaves the browser. Recognition runs in a worker; this
// side decodes the narration, prompts the model with the lesson's vocabulary,
// and turns its segments into caption cues on the recording's clock.
// ============================================================================

/** A long, slow segment is split no finer than this, or its cues would flicker by word. */
const MIN_SPLIT_CHARACTERS = 32;

export type CaptionGenerationProgress = SpeechProgress;

/** The narration as 16 kHz mono samples: every channel averaged. */
async function decodeNarration(
  audio: Blob,
  signal?: AbortSignal,
): Promise<Float32Array<ArrayBuffer>> {
  const buffer = await decodeAudioBlob(audio, SPEECH_SAMPLE_RATE, signal);
  if (buffer.numberOfChannels === 1) return buffer.getChannelData(0).slice();
  const mono = new Float32Array(buffer.length);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let index = 0; index < mono.length; index++) {
      mono[index] += data[index] / buffer.numberOfChannels;
    }
  }
  return mono;
}

/** Display names for libraries the model otherwise hears as ordinary words. */
const LIBRARY_NAMES: Record<string, string> = {
  react: "React",
  "react-dom": "React DOM",
  "react-router": "React Router",
  typescript: "TypeScript",
  vite: "Vite",
  vue: "Vue",
  "solid-js": "Solid",
  svelte: "Svelte",
  htmx: "htmx",
  "htmx.org": "htmx",
  express: "Express",
  axios: "Axios",
  tailwindcss: "Tailwind CSS",
  zod: "Zod",
  xstate: "XState",
  "@tanstack/react-query": "TanStack Query",
  "@tanstack/react-router": "TanStack Router",
  "@tanstack/react-virtual": "TanStack Virtual",
  "@tanstack/react-start": "TanStack Start",
  nitro: "Nitro",
  next: "Next.js",
  prisma: "Prisma",
  jest: "Jest",
  vitest: "Vitest",
};

/**
 * What the lesson is likely to say that a speech model mishears: its libraries (from
 * package.json), its language, and its files, as the lesson ends (by then it has
 * everything it talks about). Both recognizers use this context.
 */
export function buildCaptionPrompt(recording: Recording): string | undefined {
  const snapshot = recording.workspaceEvents?.at(-1)?.snapshot ?? recording.workspaceSnapshot;
  if (!snapshot) return undefined;
  const { project } = snapshot;

  const terms = new Set<string>();
  const lessonLabel = WORKSPACE_LESSON_TYPE_LABELS[project.lessonType];
  if (lessonLabel) terms.add(lessonLabel);

  const manifest = project.files["package.json"];
  if (manifest && isWorkspaceTextFile(manifest)) {
    try {
      const pkg = JSON.parse(manifest.content) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      for (const name of [
        ...Object.keys(pkg.dependencies ?? {}),
        ...Object.keys(pkg.devDependencies ?? {}),
      ]) {
        if (name.startsWith("@types/")) continue;
        terms.add(LIBRARY_NAMES[name] ?? name);
      }
    } catch {
      // A manifest mid-edit is not JSON; the files still help.
    }
  }

  const files = Object.keys(project.files)
    .map((path) => path.split("/").pop() ?? path)
    .filter((name) => !name.startsWith(".") && name !== "package-lock.json")
    .slice(0, 20);

  if (terms.size === 0 && files.length === 0) return undefined;
  const using = [...terms].slice(0, 30).join(", ");
  return `A coding lesson${using ? ` using ${using}` : ""}${
    files.length > 0 ? `, in ${files.join(", ")}` : ""
  }.`;
}

/**
 * Where a long cue may break: between sentences, then clauses, then words. Burmese
 * ends a sentence with ။ and a phrase with ၊, often with no space after either. Each
 * pattern captures the break, so parts joined back together keep a space only where
 * the text had one.
 */
const BREAKS = [/((?<=[.!?])\s+|(?<=။)\s*)/, /((?<=[,;:])\s+|(?<=၊)\s*)/, /(\s+)/];

/** A part of a split, and what joins it to the part before: a space, or nothing. */
interface SplitPart {
  text: string;
  joiner: string;
}

/** `text` split at `pattern`, without empty parts. */
function splitParts(text: string, pattern: RegExp): SplitPart[] {
  // With the capture group, odd entries are the breaks between the even ones.
  const tokens = text.split(pattern);
  const parts: SplitPart[] = [];
  let joiner = "";
  for (let index = 0; index < tokens.length; index += 2) {
    if (tokens[index]) {
      parts.push({ text: tokens[index], joiner: parts.length > 0 ? joiner : "" });
      joiner = "";
    }
    if (tokens[index + 1]) joiner = " ";
  }
  return parts;
}

/** Joins parts greedily into pieces of at most `limit` characters. */
function pack(parts: readonly SplitPart[], limit: number): string[] {
  const pieces: string[] = [];
  let current = "";
  for (const part of parts) {
    const next = current ? `${current}${part.joiner}${part.text}` : part.text;
    if (displayLength(next) > limit && current) {
      pieces.push(current);
      current = part.text;
    } else {
      current = next;
    }
  }
  if (current) pieces.push(current);
  return pieces;
}

/** Splits `text` into pieces of at most `limit` characters, at the widest break that does. */
function splitText(text: string, limit: number, level = 0): string[] {
  if (displayLength(text) <= limit || level >= BREAKS.length) return [text];
  const parts = splitParts(text, BREAKS[level]);
  if (parts.length < 2) return splitText(text, limit, level + 1);
  return pack(parts, limit).flatMap((piece) => splitText(piece, limit, level + 1));
}

/**
 * Caption cues from timed segments: on the recording's clock (the narration starts
 * `offsetMs` into it), within its length, and split so no cue runs long in text or in
 * time. A split shares its segment's time by characters.
 */
export function segmentsToCues(
  segments: readonly TimedText[],
  offsetMs: number,
  durationMs: number,
): CaptionCue[] {
  const cues: CaptionCue[] = [];
  for (const segment of segments) {
    const start = Math.min(durationMs, offsetMs + segment.start * 1000);
    const end = Math.min(durationMs, offsetMs + segment.end * 1000);
    if (end <= start) continue;
    // Characters that fit in MAX_CUE_MS at this segment's pace.
    const paced = Math.floor((displayLength(segment.text) * MAX_CUE_MS) / (end - start));
    const limit = Math.min(MAX_CUE_CHARACTERS, Math.max(MIN_SPLIT_CHARACTERS, paced));
    const pieces = splitText(segment.text, limit);
    const lengths = pieces.map(displayLength);
    const characters = lengths.reduce((total, length) => total + length, 0);
    let cursor = start;
    for (const [index, piece] of pieces.entries()) {
      const pieceEnd = cursor + ((end - start) * lengths[index]) / characters;
      cues.push({ start: Math.round(cursor), end: Math.round(pieceEnd), text: piece });
      cursor = pieceEnd;
    }
  }
  return cues;
}

/** Transcribe on-device with the selected recognizer. Audio never leaves the browser. */
export async function generateCaptions(
  recording: Recording,
  audio: Blob,
  options: {
    recognizer?: CaptionRecognizer;
    onProgress?: (progress: CaptionGenerationProgress) => void;
    signal?: AbortSignal;
  } = {},
): Promise<{ language: string; cues: CaptionCue[] }> {
  const samples = await decodeNarration(audio, options.signal);
  options.signal?.throwIfAborted();
  const prompt = buildCaptionPrompt(recording);
  const recognition =
    options.recognizer === "whisper"
      ? await transcribeWithWhisperWorker({ samples, prompt }, options)
      : await transcribeWithTinyAsr(samples, {
          ...options,
          prompt,
          language: tinyAsrLocale(options.recognizer ?? "tinyasr"),
        });
  const offset = recording.audioStartOffsetMs ?? 0;
  const cues =
    "words" in recognition
      ? wordsToCues(recognition.words, offset, recording.duration)
      : segmentsToCues(recognition.segments, offset, recording.duration);
  return { language: recognition.language, cues };
}
