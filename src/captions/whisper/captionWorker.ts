import { expose } from "comlink";
import * as ort from "onnxruntime-web/wasm";
import ortWasmMjs from "onnxruntime-web/ort-wasm-simd-threaded.mjs?url";
import ortWasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import type { SpeechRequest, SpeechProgress } from "../../speech/transcription";
import { loadWhisperAssets } from "./whisperAssets";
import { transcribeWithWhisper, type Transcript } from "./whisperTranscriber";

// One thread here. ORT's own pthread workers would re-run this entire bundle.
ort.env.wasm.wasmPaths = { mjs: ortWasmMjs, wasm: ortWasm };
ort.env.wasm.numThreads = 1;

const api = {
  async transcribe(
    request: SpeechRequest,
    onProgress?: (progress: SpeechProgress) => void,
  ): Promise<Transcript> {
    const assets = await loadWhisperAssets((loaded, total) =>
      onProgress?.({ phase: "model", fraction: total ? loaded / total : 0 }),
    );
    return transcribeWithWhisper(ort, assets, request.samples, {
      language: request.language,
      prompt: request.prompt,
      onProgress: (done, total) =>
        onProgress?.({ phase: "transcribe", fraction: total ? done / total : 0 }),
    });
  },
};

export type CaptionWorkerApi = typeof api;

expose(api);
