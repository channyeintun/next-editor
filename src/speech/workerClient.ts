import { wrap, type Remote } from "comlink";

/** Comlink waits for a reply even if a worker dies or is terminated on cancel. */
export function speechWorkerClient<Api>(worker: Worker, signal?: AbortSignal) {
  const api = wrap<Api>(worker);
  return {
    async run<T>(call: (remote: Remote<Api>) => Promise<T>): Promise<T> {
      signal?.throwIfAborted();
      const listeners = new AbortController();
      const stopped = new Promise<never>((_, reject) => {
        const options = { signal: listeners.signal };
        signal?.addEventListener("abort", () => reject(signal.reason), options);
        worker.addEventListener(
          "error",
          (event) => reject(new Error(event.message || "Speech recognition failed")),
          options,
        );
      });
      try {
        return await Promise.race([call(api), stopped]);
      } finally {
        listeners.abort();
      }
    },
    close: () => worker.terminate(),
  };
}
