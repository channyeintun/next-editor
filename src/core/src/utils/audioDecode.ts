/**
 * Decodes `blob` on an OfflineAudioContext: it opens no audio device and is not
 * subject to the autoplay policy. Never decode on the page's shared realtime context
 * (audioContext.ts); measuring a take's duration once did, on load, before any user
 * gesture.
 *
 * Decoding resamples the whole file to `sampleRate` as Float32, so the rate sets the
 * memory cost: each caller picks the lowest rate its use can live with.
 */
export async function decodeAudioBlob(
  blob: Blob,
  sampleRate: number,
  signal?: AbortSignal,
): Promise<AudioBuffer> {
  signal?.throwIfAborted();
  const context = new OfflineAudioContext(1, 1, sampleRate);
  const bytes = await blob.arrayBuffer();
  signal?.throwIfAborted();
  // Web Audio cannot interrupt a running decode. Skip all downstream work
  // (especially re-encoding) if a newer load won while it was running.
  const buffer = await context.decodeAudioData(bytes);
  signal?.throwIfAborted();
  return buffer;
}
