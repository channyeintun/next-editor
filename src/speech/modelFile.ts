/** A large file's connection can drop mid-download; each retry resumes where it stopped. */
const MAX_ATTEMPTS = 4;
const RETRY_DELAY_MS = 1_000;

class DownloadStatusError extends Error {
  readonly status: number;
  constructor(path: string, status: number) {
    super(`The speech model could not be downloaded (${path}: HTTP ${status})`);
    this.status = status;
  }
}

function concatenate(chunks: readonly Uint8Array[], length: number): ArrayBuffer {
  const buffer = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return buffer.buffer;
}

/**
 * Downloads `url` in full, reporting bytes as they arrive (negative when a retry has to
 * start over). A dropped connection is retried with a Range request from the bytes
 * already received; a server error is retried too, a missing file is not.
 */
async function download(
  url: string,
  path: string,
  onBytes: (bytes: number) => void,
  signal?: AbortSignal,
): Promise<ArrayBuffer> {
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, {
        signal,
        headers: received > 0 ? { Range: `bytes=${received}-` } : undefined,
      });
      // Every byte had arrived when the connection dropped: nothing is left to send.
      if (response.status === 416 && received > 0) return concatenate(chunks, received);
      if (!response.ok) throw new DownloadStatusError(path, response.status);
      if (received > 0 && response.status !== 206) {
        // The server ignored the range and sent the whole file again.
        onBytes(-received);
        chunks.length = 0;
        received = 0;
      }
      if (!response.body) {
        const buffer = new Uint8Array(await response.arrayBuffer());
        chunks.push(buffer);
        received += buffer.byteLength;
        onBytes(buffer.byteLength);
      } else {
        const reader = response.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.byteLength;
          onBytes(value.byteLength);
        }
      }
      return concatenate(chunks, received);
    } catch (error) {
      const retryable =
        !signal?.aborted &&
        attempt < MAX_ATTEMPTS &&
        (!(error instanceof DownloadStatusError) || error.status >= 500);
      if (!retryable) {
        if (error instanceof DownloadStatusError || signal?.aborted) throw error;
        throw new Error(
          "The speech model could not be downloaded. Check the connection and try again.",
          {
            cause: error,
          },
        );
      }
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * attempt));
    }
  }
}

export async function loadSpeechFile(
  cacheName: string,
  url: string,
  onBytes: (bytes: number) => void,
  signal?: AbortSignal,
  validate?: (buffer: ArrayBuffer) => Promise<void>,
): Promise<ArrayBuffer> {
  // The cache only saves a download, so a cache that fails (storage blocked, or full) is
  // skipped: the model is still downloaded and used.
  const cache =
    typeof caches === "undefined" ? null : await caches.open(cacheName).catch(() => null);
  const cached = await cache?.match(url).catch(() => undefined);
  if (cached) {
    const buffer = await cached.arrayBuffer();
    try {
      await validate?.(buffer);
      onBytes(buffer.byteLength);
      return buffer;
    } catch {
      await cache?.delete(url).catch(() => {});
    }
  }
  const buffer = await download(url, url.slice(url.lastIndexOf("/") + 1), onBytes, signal);
  await validate?.(buffer);
  // Only a complete file is cached, so an interrupted run never leaves a broken model.
  // A Response copies the bytes it is given, so the buffer stays whole for the caller.
  await cache?.put(url, new Response(buffer)).catch(() => {});
  return buffer;
}
