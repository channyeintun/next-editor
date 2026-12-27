import type { SpeechProgress, SpeechRequest } from "../transcription";
import { loadTinyAsrAsset } from "./assets";
import { tinyAsrLanguage } from "./languages";
import { createTinyAsrRuntime } from "./runtime";

type Report = (progress: SpeechProgress) => void;

async function prepare(language?: string, samples?: Float32Array, report?: Report) {
  // The size of the pack is only known after detection. Reserve the first
  // portion for the runtime, Silero and (only for automatic detection) TinyLID.
  let lastPercent = -1;
  function progress(fraction: number) {
    const percent = Math.floor(fraction * 100);
    if (percent <= lastPercent) return;
    lastPercent = percent;
    report?.({ phase: "model", fraction });
  }
  let selected = language ? tinyAsrLanguage(language) : null;
  progress(0);
  const wasm = await loadTinyAsrAsset("wasm", (f) => progress(f * 0.02));
  const vad = await loadTinyAsrAsset("silero_vad.onnx", (f) => progress(0.02 + f * 0.05));
  const runtime = await createTinyAsrRuntime(wasm, vad);
  const start = selected ? 0.07 : 0.17;
  if (!selected) {
    if (!samples) throw new Error("TinyASR needs a language for verification.");
    const lid = await loadTinyAsrAsset("tinylid.bin", (f) => progress(0.07 + f * 0.1));
    const detected = runtime.detectLanguage(lid, samples);
    if (!detected) return null;
    selected = tinyAsrLanguage(detected);
  }
  const { pack, code } = selected;
  const model = await loadTinyAsrAsset(pack, (f) => progress(start + f * (1 - start)));
  return { language: selected.language, recognize: runtime.loadModel(model, code) };
}

/** A verification batch fixes its locale up front. Other jobs run once with optional detection. */
export function createTinyAsrRecognizer() {
  let loaded: ReturnType<typeof prepare> | undefined;
  return {
    async preload(language: string) {
      loaded ??= prepare(language);
      await loaded;
    },
    async transcribe({ samples, prompt, language }: SpeechRequest, report?: Report) {
      if (!samples.length) return { language: language ?? "und", words: [] };
      const model = await (loaded ?? prepare(language, samples, report));
      if (!model) return { language: "und", words: [] };
      report?.({ phase: "transcribe", fraction: 0 });
      const words = model.recognize(samples, prompt, (fraction) =>
        report?.({ phase: "transcribe", fraction }),
      );
      return { language: model.language, words };
    },
  };
}
