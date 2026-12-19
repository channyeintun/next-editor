/**
 * Content-addressed per-dialog audio cache in the browser's Cache storage.
 * Keys are synthetic same-origin URLs derived from the TTS request hash, so a
 * dialog whose text/profile/lexicon is unchanged is never re-synthesized —
 * across renders and across page reloads. Storage is per-origin and private;
 * clearing site data resets it (the next render just re-synthesizes).
 *
 * The cache is an optimization only, so it never fails a render: a storage
 * error (quota exceeded, Cache storage blocked) is a miss or a no-op, reported
 * through the optional `onUnavailable` so the caller can warn about it.
 */

const CACHE_NAME = "next-editor-studio-tts-v1";

/**
 * Marks a take whose synthesis hit Pocket's per-chunk frame cap, so a cache
 * hit repeats the Director's warning instead of silently replaying it.
 */
const FRAME_CAP_HEADER = "X-Studio-Tts-Frame-Cap";
/**
 * Optional URI-encoded verification warning (e.g. from Raj 0.6B ASR checks),
 * stored ASCII-safe in headers so Burmese transcripts survive Cache Storage.
 */
const VERIFICATION_WARNING_HEADER = "X-Studio-Tts-Verification-Warning";
/** Identifier of the audio verifier (model + version) that checked this take. */
const VERIFIED_BY_HEADER = "X-Studio-Tts-Verified-By";

function cacheUrlFor(requestHash: string): string {
  return `/__studio-tts-cache/${requestHash}.wav`;
}

function cacheAvailable(): boolean {
  return typeof caches !== "undefined";
}

/** Told why Cache storage failed; the operation was treated as a miss or a no-op. */
export type OnDialogCacheUnavailable = (reason: string) => void;

function reasonOf(error: unknown): string {
  // Cache storage rejects with DOMExceptions, which not every environment
  // makes Errors; a QuotaExceededError may come without a message.
  if (error instanceof Error || error instanceof DOMException) {
    return error.message || error.name;
  }
  return String(error);
}

export interface CachedDialogWav {
  wav: Uint8Array;
  hitFrameCap: boolean;
  /** Identifier of the audio verifier that already checked this take. */
  verifiedBy?: string;
  /** Optional audio-verification warning to repeat on cache hits (e.g. Raj 0.6B mismatch). */
  verificationWarning?: string;
}

export async function getCachedDialogWav(
  requestHash: string,
  onUnavailable?: OnDialogCacheUnavailable,
): Promise<CachedDialogWav | null> {
  if (!cacheAvailable()) {
    return null;
  }
  try {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(cacheUrlFor(requestHash));
    if (!hit) {
      return null;
    }
    const encodedWarning = hit.headers.get(VERIFICATION_WARNING_HEADER);
    let verificationWarning: string | undefined;
    if (encodedWarning) {
      try {
        verificationWarning = decodeURIComponent(encodedWarning);
      } catch {
        verificationWarning = encodedWarning;
      }
    }
    const verifiedBy = hit.headers.get(VERIFIED_BY_HEADER);
    const entry: CachedDialogWav = {
      wav: new Uint8Array(await hit.arrayBuffer()),
      hitFrameCap: hit.headers.get(FRAME_CAP_HEADER) === "1",
    };
    if (verifiedBy) {
      entry.verifiedBy = verifiedBy;
    }
    if (verificationWarning !== undefined) {
      entry.verificationWarning = verificationWarning;
    }
    return entry;
  } catch (error) {
    onUnavailable?.(reasonOf(error));
    return null;
  }
}

/**
 * Whether Cache storage exists in this page at all. Where it does not, reads
 * miss and writes do nothing without a report, so a caller that synthesizes
 * only to fill the cache asks this first.
 */
export function isDialogCacheAvailable(): boolean {
  return cacheAvailable();
}

/**
 * Whether a take is kept for this request, without reading it: a workflow
 * that narrates ahead asks this for every dialog of every lesson, and reading
 * megabytes of audio it will not use would take minutes. The entry is not
 * validated here; the build that reads it does that.
 */
export async function hasCachedDialogWav(
  requestHash: string,
  onUnavailable?: OnDialogCacheUnavailable,
): Promise<boolean> {
  if (!cacheAvailable()) {
    return false;
  }
  try {
    const cache = await caches.open(CACHE_NAME);
    // keys() lists the matching entry without opening its body.
    return (await cache.keys(cacheUrlFor(requestHash))).length > 0;
  } catch (error) {
    onUnavailable?.(reasonOf(error));
    return false;
  }
}

export async function putCachedDialogWav(
  requestHash: string,
  { wav, hitFrameCap, verifiedBy, verificationWarning }: CachedDialogWav,
  onUnavailable?: OnDialogCacheUnavailable,
): Promise<void> {
  if (!cacheAvailable()) {
    return;
  }
  const headers: Record<string, string> = { "Content-Type": "audio/wav" };
  if (hitFrameCap) {
    headers[FRAME_CAP_HEADER] = "1";
  }
  if (verifiedBy) {
    headers[VERIFIED_BY_HEADER] = verifiedBy;
  }
  if (verificationWarning) {
    headers[VERIFICATION_WARNING_HEADER] = encodeURIComponent(verificationWarning);
  }
  try {
    const cache = await caches.open(CACHE_NAME);
    // Response copies the bytes it is given; only a view on a SharedArrayBuffer,
    // which a body cannot be, is copied into a plain buffer first.
    const body = wav.buffer instanceof ArrayBuffer ? (wav as Uint8Array<ArrayBuffer>) : wav.slice();
    await cache.put(cacheUrlFor(requestHash), new Response(body, { headers }));
  } catch (error) {
    onUnavailable?.(reasonOf(error));
  }
}

/** Drop one entry, e.g. a cached take that no longer passes validation. */
export async function deleteCachedDialogWav(
  requestHash: string,
  onUnavailable?: OnDialogCacheUnavailable,
): Promise<void> {
  if (!cacheAvailable()) {
    return;
  }
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.delete(cacheUrlFor(requestHash));
  } catch (error) {
    onUnavailable?.(reasonOf(error));
  }
}
