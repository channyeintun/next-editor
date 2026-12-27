import { proxy, transfer } from "comlink";
import type { SpeechProgress, SpeechRequest } from "../../speech/transcription";
import { speechWorkerClient } from "../../speech/workerClient";
import type { CaptionWorkerApi } from "./captionWorker";

export async function transcribeWithWhisperWorker(
  request: SpeechRequest,
  { signal, onProgress }: { signal?: AbortSignal; onProgress?: (progress: SpeechProgress) => void },
) {
  const worker = new Worker(new URL("./captionWorker.ts", import.meta.url), {
    name: "next-editor-captions",
    type: "module",
  });
  const client = speechWorkerClient<CaptionWorkerApi>(worker, signal);
  try {
    return await client.run((api) =>
      api.transcribe(transfer(request, [request.samples.buffer]), onProgress && proxy(onProgress)),
    );
  } finally {
    client.close();
  }
}
