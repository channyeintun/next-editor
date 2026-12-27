import { proxy, transfer } from "comlink";
import { speechWorkerClient } from "../workerClient";
import type { SpeechProgress } from "../transcription";
import type { createTinyAsrRecognizer } from "./recognizer";
import type { TinyAsrWord } from "./runtime";

function openWorker(signal?: AbortSignal) {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), {
    type: "module",
    name: "next-editor-tinyasr",
  });
  return speechWorkerClient<ReturnType<typeof createTinyAsrRecognizer>>(worker, signal);
}

export function transcriptText(words: readonly TinyAsrWord[]) {
  return words
    .map((word, i) => (i && !word.join ? " " : "") + word.text)
    .join("")
    .trim();
}

/** One recording or reference clip. Takes ownership of the 16 kHz samples. */
export async function transcribeWithTinyAsr(
  samples: Float32Array,
  options: {
    language?: string;
    prompt?: string;
    signal?: AbortSignal;
    onProgress?: (progress: SpeechProgress) => void;
  } = {},
) {
  const client = openWorker(options.signal);
  try {
    const { language, prompt, onProgress } = options;
    return await client.run((api) =>
      api.transcribe(
        transfer({ samples, language, prompt }, [samples.buffer]),
        onProgress && proxy(onProgress),
      ),
    );
  } finally {
    client.close();
  }
}

function startBatch(language: string) {
  const client = openWorker();
  const ready = client.run((api) => api.preload(language));
  let pending = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function close() {
    if (batches.get(language) === run) batches.delete(language);
    client.close();
  }

  async function run(samples?: Float32Array) {
    clearTimeout(timer);
    pending++;
    try {
      await ready;
      if (!samples) return "";
      const { words } = await client.run((api) =>
        api.transcribe(transfer({ samples }, [samples.buffer])),
      );
      return transcriptText(words);
    } catch (error) {
      // A worker that failed to load must not poison the next attempt.
      if (batches.get(language) === run) batches.delete(language);
      throw error;
    } finally {
      if (--pending === 0) {
        if (batches.get(language) === run) timer = setTimeout(close, 60_000);
        else close();
      }
    }
  }
  return run;
}

// Reuse the same pack across adjacent renders and segment edits, then release
// the worker's model and WASM memory after a minute without active checks.
const batches = new Map<string, ReturnType<typeof startBatch>>();

export function tinyAsrBatch(language: string) {
  function run(samples?: Float32Array) {
    let batch = batches.get(language);
    if (!batch) {
      batch = startBatch(language);
      batches.set(language, batch);
    }
    return batch(samples);
  }
  return {
    async preload() {
      await run();
    },
    transcribe: (samples: Float32Array) => run(samples),
  };
}
