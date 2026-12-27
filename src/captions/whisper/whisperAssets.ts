import { loadSpeechFile } from "../../speech/modelFile";
import type { WhisperAssets } from "./whisperTranscriber";

// ============================================================================
// The Whisper model files: whisper-base, int8, from a pinned revision of the
// ONNX export on Hugging Face (immutable URLs). They go through a Cache
// storage bucket, so the ~79 MB download happens once per browser profile.
// ============================================================================

const REPOSITORY = "onnx-community/whisper-base";
const REVISION = "1846881b6b3a3024392c1eea3ad983695bc23925";
const BASE_URL = `https://huggingface.co/${REPOSITORY}/resolve/${REVISION}`;
const CACHE_NAME = "next-editor-whisper-base-v1";

const FILES = {
  encoder: "onnx/encoder_model_quantized.onnx",
  decoder: "onnx/decoder_model_merged_quantized.onnx",
  config: "config.json",
  generationConfig: "generation_config.json",
  tokenizer: "tokenizer.json",
} as const;

/** Rough sizes, for progress before the server reports the real ones. */
const EXPECTED_BYTES: Record<keyof typeof FILES, number> = {
  encoder: 23_201_314,
  decoder: 53_693_315,
  config: 2_243,
  generationConfig: 3_832,
  tokenizer: 2_480_466,
};

export type ModelProgress = (loadedBytes: number, totalBytes: number) => void;

/** Downloads (or reads from the cache) every file the transcriber needs. */
export async function loadWhisperAssets(
  onProgress?: ModelProgress,
  signal?: AbortSignal,
): Promise<WhisperAssets> {
  const total = Object.values(EXPECTED_BYTES).reduce((sum, bytes) => sum + bytes, 0);
  let loaded = 0;
  const onBytes = (bytes: number) => {
    loaded += bytes;
    onProgress?.(Math.max(0, Math.min(loaded, total)), total);
  };
  const fetchFile = (path: string) =>
    loadSpeechFile(CACHE_NAME, `${BASE_URL}/${path}`, onBytes, signal);
  const text = async (path: string) => JSON.parse(new TextDecoder().decode(await fetchFile(path)));

  const [encoder, decoder, config, generationConfig, tokenizer] = await Promise.all([
    fetchFile(FILES.encoder),
    fetchFile(FILES.decoder),
    text(FILES.config),
    text(FILES.generationConfig),
    text(FILES.tokenizer),
  ]);
  return { encoder, decoder, config, generationConfig, tokenizer };
}
