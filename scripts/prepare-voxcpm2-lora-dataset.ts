/**
 * Prepare and validate a VoxCPM2 LoRA fine-tuning JSONL manifest from a folder
 * of `.wav` + `.txt` clip pairs (10–15 minutes of clean narrator recordings).
 *
 * Usage:
 *   bun scripts/prepare-voxcpm2-lora-dataset.ts <clips-dir> \
 *     --out <train.jsonl> [--locale=my-MM] [--ref=reference.wav]
 */

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { narrationIssues } from "../src/studio/script/narrationLint";

export const MIN_LORA_CLIP_SECONDS = 1.5;
export const MAX_LORA_CLIP_SECONDS = 25;
export const MIN_LORA_SAMPLE_RATE = 16_000;

export interface WavHeaderInfo {
  channels: number;
  sampleRate: number;
  bitsPerSample: number;
  durationSeconds: number;
}

export interface LoraDatasetEntry {
  audio: string;
  text: string;
  ref_audio?: string;
  durationSeconds: number;
}

export interface LoraDatasetReport {
  entries: LoraDatasetEntry[];
  totalSeconds: number;
  warnings: string[];
  errors: string[];
}

/** Parse a RIFF/WAVE PCM16 header and report channel count, sample rate, and duration. */
export function inspectWavHeader(bytes: Uint8Array): WavHeaderInfo {
  if (bytes.byteLength < 44) {
    throw new Error("WAV file is shorter than 44 bytes");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const wave = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff !== "RIFF" || wave !== "WAVE") {
    throw new Error("File is not a RIFF/WAVE recording");
  }

  let offset = 12;
  let audioFormat = 0;
  let channels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataBytes = -1;

  while (offset + 8 <= bytes.byteLength) {
    const chunkId = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3],
    );
    const chunkSize = view.getUint32(offset + 4, true);
    const bodyStart = offset + 8;
    if (chunkId === "fmt " && bodyStart + 16 <= bytes.byteLength) {
      audioFormat = view.getUint16(bodyStart, true);
      channels = view.getUint16(bodyStart + 2, true);
      sampleRate = view.getUint32(bodyStart + 4, true);
      bitsPerSample = view.getUint16(bodyStart + 14, true);
    } else if (chunkId === "data") {
      dataBytes = Math.min(chunkSize, bytes.byteLength - bodyStart);
    }
    offset = bodyStart + chunkSize + (chunkSize % 2);
  }

  if (
    audioFormat !== 1 ||
    bitsPerSample !== 16 ||
    channels < 1 ||
    sampleRate <= 0 ||
    dataBytes < 0
  ) {
    throw new Error("WAV must be uncompressed 16-bit PCM");
  }
  const bytesPerSecond = sampleRate * channels * (bitsPerSample / 8);
  return {
    channels,
    sampleRate,
    bitsPerSample,
    durationSeconds: dataBytes / bytesPerSecond,
  };
}

export interface RawLoraClipInput {
  audioPath: string;
  wavBytes: Uint8Array;
  transcript: string;
}

/** Validate raw `(audio, transcript)` pairs and build a VoxCPM2 JSONL manifest report. */
export function prepareLoraDatasetEntries(
  clips: readonly RawLoraClipInput[],
  options: { locale?: string; refAudio?: string } = {},
): LoraDatasetReport {
  const locale = options.locale ?? "my-MM";
  const entries: LoraDatasetEntry[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];
  let totalSeconds = 0;

  for (const clip of clips) {
    const label = basename(clip.audioPath);
    let header: WavHeaderInfo;
    try {
      header = inspectWavHeader(clip.wavBytes);
    } catch (error) {
      errors.push(`${label}: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }
    if (header.sampleRate < MIN_LORA_SAMPLE_RATE) {
      errors.push(
        `${label}: sample rate ${header.sampleRate} Hz is below ${MIN_LORA_SAMPLE_RATE} Hz`,
      );
      continue;
    }
    if (
      header.durationSeconds < MIN_LORA_CLIP_SECONDS ||
      header.durationSeconds > MAX_LORA_CLIP_SECONDS
    ) {
      errors.push(
        `${label}: duration ${header.durationSeconds.toFixed(1)} s must be within ${MIN_LORA_CLIP_SECONDS}–${MAX_LORA_CLIP_SECONDS} s`,
      );
      continue;
    }

    const text = clip.transcript.replace(/\s+/g, " ").trim();
    if (!text) {
      errors.push(`${label}: transcript is empty`);
      continue;
    }

    const lint = narrationIssues(locale, {
      dialogs: [{ id: label, sceneId: label, firstTokenIndex: 0, tokens: text.split(" ") }],
      speechTexts: [text],
    });
    for (const issue of lint) {
      if (issue.severity === "error") {
        errors.push(`${label}: ${issue.message}`);
      } else {
        warnings.push(`${label}: ${issue.message}`);
      }
    }

    totalSeconds += header.durationSeconds;
    entries.push({
      audio: clip.audioPath,
      text,
      ...(options.refAudio ? { ref_audio: options.refAudio } : {}),
      durationSeconds: header.durationSeconds,
    });
  }

  if (totalSeconds > 0 && totalSeconds < 5 * 60) {
    warnings.push(
      `Total speech is ${(totalSeconds / 60).toFixed(1)} min — VoxCPM2 LoRA typically recommends 5–15 min of clean audio.`,
    );
  }

  return { entries, totalSeconds, warnings, errors };
}

/** Serialize validated entries as VoxCPM2 JSONL (`audio`, `text`, optional `ref_audio`). */
export function formatJsonlManifest(entries: readonly LoraDatasetEntry[]): string {
  return (
    entries
      .map(({ audio, text, ref_audio }) =>
        JSON.stringify(ref_audio ? { audio, text, ref_audio } : { audio, text }),
      )
      .join("\n") + (entries.length > 0 ? "\n" : "")
  );
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const dirArg = args.find((arg) => !arg.startsWith("--"));
  if (!dirArg) {
    console.error(
      "Usage: bun scripts/prepare-voxcpm2-lora-dataset.ts <clips-dir> [--out=train.jsonl] [--locale=my-MM] [--ref=ref.wav]",
    );
    process.exit(1);
  }
  const flagOf = (name: string) =>
    args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  const clipsDir = resolve(dirArg);
  const outPath = resolve(flagOf("out") ?? join(clipsDir, "train.jsonl"));
  const locale = flagOf("locale") ?? "my-MM";
  const refAudio = flagOf("ref");

  const wavNames = readdirSync(clipsDir)
    .filter((name) => name.toLowerCase().endsWith(".wav"))
    .sort();
  const rawClips: RawLoraClipInput[] = [];
  for (const wavName of wavNames) {
    const txtName = wavName.replace(/\.wav$/i, ".txt");
    const wavPath = join(clipsDir, wavName);
    const txtPath = join(clipsDir, txtName);
    let transcript = "";
    try {
      transcript = readFileSync(txtPath, "utf8");
    } catch {
      console.error(`Missing sidecar transcript ${txtName} for ${wavName}`);
      process.exit(1);
    }
    rawClips.push({
      audioPath: wavName,
      wavBytes: new Uint8Array(readFileSync(wavPath)),
      transcript,
    });
  }

  const report = prepareLoraDatasetEntries(rawClips, { locale, refAudio });
  for (const warning of report.warnings) console.warn(`warn: ${warning}`);
  for (const error of report.errors) console.error(`error: ${error}`);
  if (report.errors.length > 0 || report.entries.length === 0) {
    process.exit(1);
  }
  writeFileSync(outPath, formatJsonlManifest(report.entries), "utf8");
  console.log(
    `Wrote ${report.entries.length} clips (${(report.totalSeconds / 60).toFixed(1)} min) to ${outPath}`,
  );
  console.log("Next steps:");
  console.log(`  1. modal volume put next-editor-voxcpm2-datasets "${clipsDir}" /<dataset-name>`);
  console.log(
    "  2. modal run integrations/modal/voxcpm2_finetune_lora.py --dataset-name <dataset-name> --lora-id <lora-id>",
  );
}
