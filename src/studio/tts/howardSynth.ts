import { getCustomVoice, MAX_SAMPLE_SECONDS, type SavedCustomVoice } from "./customVoices";
import type { CachedDialogWav } from "./dialogCache";
import {
  assessHowardChunkAttempt,
  joinHowardChunks,
  pickBetterHowardAttempt,
  processHowardChunkPcm,
  type HowardChunkAttempt,
} from "./howard/audio";
import {
  HOWARD_MIN_REFERENCE_SECONDS,
  HOWARD_SAMPLE_RATE,
  howardFrameCapOf,
  howardTakeHitFrameCap,
  isHowardReferenceReady,
} from "./howard/protocol";
import {
  fetchHowardServerModel,
  howardServerUrl,
  HowardServerError,
  isUnknownHowardVoice,
  registerHowardVoice,
  requestHowardSpeech,
  type HowardServerReport,
} from "./howard/server";
import { estimateHowardSyllables, prepareHowardChunks } from "./howard/textPrep";
import { howardProfileOf, type HowardVoiceProfile } from "./profiles";
import type { DialogAudioVerifier } from "./verification/audioVerifier";
import type { DialogSynthProvider } from "./synthProvider";
import { decodeWavPcm16, encodeWavPcm16, floatTo16BitPcm, trimWavSilence } from "./wav";
import { bytesToBase64 } from "../../shared/base64";

/**
 * Howard synthesis adapter: splits each dialog into sentence/clause/word chunks
 * sized for Howard 0.6B (howard/textPrep.ts), requests each chunk from the
 * local qwentts.cpp server (howard/server.ts), retries broken, silent,
 * frame-capped, early-EOS, runaway, or (optionally) transcript-mismatched chunks
 * deterministically, trims and compacts unnatural internal pauses
 * (howard/audio.ts), and joins the chunks with fixed natural silence gaps.
 */

/** Maximum synthesis attempts per chunk (the initial seed plus two deterministic retries). */
const MAX_CHUNK_ATTEMPTS = 3;

/** The narrator recording a Howard voice is cloned from. */
export type HowardReference = Pick<HowardVoiceProfile, "referenceVoiceId" | "referenceVoiceSha256">;

export interface SynthesizeHowardOptions {
  /** Optional provider-agnostic audio verifier (e.g. Raj 0.6B) applied per chunk. */
  verifier?: DialogAudioVerifier;
  /** Pre-lexicon display text (used on single-chunk dialogs to avoid respelling false-fails). */
  displayText?: string;
}

/**
 * The profile a render narrates with now: the selected narrator reference,
 * keyed by the model the author's server named. Throws what is missing. The
 * server does not have to be answering: a lesson narrated earlier then renders
 * from the dialog cache.
 */
export function howardNarrationProfileOf(
  voice: SavedCustomVoice | null,
  server: HowardServerReport,
): HowardVoiceProfile {
  if (server.modelId === null) {
    throw new Error(server.reason ?? "Start the Howard server on this computer first.");
  }
  if (!voice || !isHowardReferenceReady(voice, MAX_SAMPLE_SECONDS)) {
    throw new Error(
      `Howard narration requires a ${HOWARD_MIN_REFERENCE_SECONDS}–${MAX_SAMPLE_SECONDS}s narrator reference. Record or upload one first.`,
    );
  }
  return howardProfileOf(voice, server.modelId);
}

/** Voices this page has registered, by server and recording: each resolves to the voice's name. */
const registeredVoices = new Map<string, Promise<string>>();

function registrationKeyOf(serverUrl: string, reference: HowardReference): string {
  return `${serverUrl}|${reference.referenceVoiceId}|${reference.referenceVoiceSha256}`;
}

/** The recording as the server takes it: a mono PCM16 WAV in base64. */
async function referenceWavBase64(reference: HowardReference): Promise<string> {
  const voice = await getCustomVoice(reference.referenceVoiceId);
  if (!voice || voice.sampleSha256 !== reference.referenceVoiceSha256) {
    throw new Error(
      `Reference voice "${reference.referenceVoiceId}" is not in this browser — record or upload it again`,
    );
  }
  if (!isHowardReferenceReady(voice, MAX_SAMPLE_SECONDS)) {
    throw new Error(
      `Howard narration requires ${HOWARD_MIN_REFERENCE_SECONDS}–${MAX_SAMPLE_SECONDS}s of reference speech`,
    );
  }
  return bytesToBase64(encodeWavPcm16(floatTo16BitPcm(voice.samples), voice.sampleRate));
}

/** Register the recording with the server, once per page, and resolve to the voice's name. */
function registerReference(serverUrl: string, reference: HowardReference): Promise<string> {
  const key = registrationKeyOf(serverUrl, reference);
  let registration = registeredVoices.get(key);
  if (!registration) {
    registration = (async () => {
      // The server lowercases names; a hex digest already is.
      const name = `ne-${reference.referenceVoiceSha256.slice(0, 32)}`;
      await registerHowardVoice(serverUrl, name, await referenceWavBase64(reference));
      return name;
    })();
    registration.catch(() => registeredVoices.delete(key));
    registeredVoices.set(key, registration);
  }
  return registration;
}

/**
 * Derive a deterministic non-negative int32 seed for retry `attempt`.
 * Attempt 0 uses the script's seed verbatim; retries stay non-negative because
 * qwentts.cpp treats -1 as a random seed.
 */
function chunkSeedOf(baseSeed: number, attempt: number): number {
  if (attempt === 0) return baseSeed;
  const normalized = Math.abs(Math.trunc(baseSeed));
  return (normalized + attempt) % 0x80000000;
}

async function speakChunkOnce(
  serverUrl: string,
  reference: HowardReference,
  input: string,
  seed: number,
  frameCap: number,
): Promise<Uint8Array> {
  const speak = async () =>
    requestHowardSpeech(serverUrl, {
      input,
      voice: await registerReference(serverUrl, reference),
      seed,
      maxNewTokens: frameCap,
    });

  try {
    return await speak();
  } catch (error) {
    // The server keeps its voices in memory, so one that was restarted has
    // forgotten the voice this page registered. Register it again, once.
    if (!isUnknownHowardVoice(error)) throw error;
    registeredVoices.delete(registrationKeyOf(serverUrl, reference));
    return speak();
  }
}

async function synthesizeChunk(
  serverUrl: string,
  reference: HowardReference,
  input: string,
  baseSeed: number,
  verifier: DialogAudioVerifier | undefined,
  displayText?: string,
): Promise<HowardChunkAttempt> {
  const frameCap = howardFrameCapOf(input);
  const syllables = estimateHowardSyllables(input);
  let best: HowardChunkAttempt | null = null;
  let lastDecodeError: Error | null = null;

  for (let attempt = 0; attempt < MAX_CHUNK_ATTEMPTS; attempt += 1) {
    const wav = await speakChunkOnce(
      serverUrl,
      reference,
      input,
      chunkSeedOf(baseSeed, attempt),
      frameCap,
    );
    let decoded: ReturnType<typeof decodeWavPcm16>;
    try {
      decoded = decodeWavPcm16(wav);
    } catch (error) {
      // A transiently truncated or malformed WAV body retries on the next seed.
      lastDecodeError = error instanceof Error ? error : new Error(String(error));
      continue;
    }
    if (decoded.sampleRate !== HOWARD_SAMPLE_RATE) {
      throw new HowardServerError(
        `Howard: expected ${HOWARD_SAMPLE_RATE}Hz audio, got ${decoded.sampleRate}Hz`,
        "rejected",
        null,
      );
    }
    // Check the frame cap on raw pre-trim PCM so trimming silence never hides a runaway take.
    const hitFrameCap = howardTakeHitFrameCap(decoded.pcm.length, frameCap);
    const processed = processHowardChunkPcm(decoded.pcm, decoded.sampleRate);
    if (!processed) {
      continue;
    }
    let evaluated = assessHowardChunkAttempt(processed, decoded.sampleRate, hitFrameCap, syllables);
    if (
      verifier !== undefined &&
      evaluated.defect !== "clipped" &&
      evaluated.defect !== "frame-cap"
    ) {
      const verification = await verifier.verifyPcm(
        evaluated.pcm,
        decoded.sampleRate,
        input,
        displayText,
      );
      evaluated = {
        ...evaluated,
        verification,
        defect: verification.passed ? evaluated.defect : "transcript-mismatch",
      };
    }
    if (evaluated.defect === "ok") {
      return evaluated;
    }
    best = pickBetterHowardAttempt(best, evaluated);
  }

  if (!best) {
    if (lastDecodeError) {
      throw new HowardServerError(
        `Howard: the server returned broken audio after retrying (${lastDecodeError.message})`,
        "rejected",
        null,
        { cause: lastDecodeError },
      );
    }
    throw new HowardServerError(
      "Howard: the server returned silent or empty audio after retrying",
      "rejected",
      null,
    );
  }
  return best;
}

/**
 * Synthesize one dialog on the author's Howard server as chunked, pause-compacted
 * 24 kHz mono WAV. The take is flagged when any chunk's best attempt still ran
 * to its frame cap, and carries a verification warning when an optional audio
 * verifier still disagreed after retries.
 */
export async function synthesizeHowardDialog(
  reference: HowardReference,
  speechText: string,
  seed: number,
  options?: SynthesizeHowardOptions,
): Promise<CachedDialogWav> {
  const serverUrl = howardServerUrl();
  const verifier = options?.verifier;
  const chunks = prepareHowardChunks(speechText);
  if (chunks.length === 0) {
    throw new HowardServerError("Howard: dialog text is empty", "rejected", null);
  }

  const singleChunkDisplay = chunks.length === 1 ? options?.displayText : undefined;
  const joined: { pcm: Int16Array; gapAfterMs: number }[] = [];
  let hitFrameCap = false;
  let worstMismatch: HowardChunkAttempt["verification"] | undefined;
  for (const chunk of chunks) {
    const attempt = await synthesizeChunk(
      serverUrl,
      reference,
      chunk.text,
      seed,
      verifier,
      singleChunkDisplay,
    );
    if (attempt.hitFrameCap) hitFrameCap = true;
    if (attempt.verification && !attempt.verification.passed) {
      if (!worstMismatch || attempt.verification.cer > worstMismatch.cer) {
        worstMismatch = attempt.verification;
      }
    }
    joined.push({ pcm: attempt.pcm, gapAfterMs: chunk.gapAfterMs });
  }

  const take: CachedDialogWav = {
    wav: encodeWavPcm16(joinHowardChunks(joined, HOWARD_SAMPLE_RATE), HOWARD_SAMPLE_RATE),
    hitFrameCap,
  };
  if (verifier) {
    take.verifiedBy = verifier.verifierKey;
  }
  if (worstMismatch && verifier) {
    take.verificationWarning = verifier.formatWarning(worstMismatch);
  }
  return take;
}

/**
 * What a build does before its first uncached dialog: check that the Howard
 * server (and any optional audio verifier) still run the expected models, then
 * register the narrator.
 */
async function prepareServer(
  profile: HowardVoiceProfile,
  verifier?: DialogAudioVerifier,
): Promise<void> {
  const serverUrl = howardServerUrl();
  const model = await fetchHowardServerModel(serverUrl);
  if (model !== profile.serverModelId) {
    throw new Error(
      `Howard: the server at ${serverUrl} now runs "${model}", not "${profile.serverModelId}" — check the server in the Render tab, then render again`,
    );
  }
  if (verifier) {
    await verifier.preload();
  }
  await registerReference(serverUrl, profile);
}

/** The Director's Howard provider: the script's seed goes to the server as it is. */
export function howardSynthProvider(
  profile: HowardVoiceProfile,
  buildSeed: number,
  verifier?: DialogAudioVerifier,
): DialogSynthProvider {
  return {
    sampleRate: profile.sampleRate,
    mimeType: profile.mimeType,
    seed: buildSeed,
    retryCachedOnVerificationMismatch: true,
    preload: () => prepareServer(profile, verifier),
    synthesize: (speechText, displayText) =>
      synthesizeHowardDialog(profile, speechText, buildSeed, { verifier, displayText }),
    // Outer trim remains idempotent for any raw WAV passed directly (e.g. unit checks).
    prepareTake: trimWavSilence,
  };
}

/** synthesizeHowardDialog's WAV alone, trimmed, for one-off previews. */
export async function synthesizeHowardWav(
  reference: HowardReference,
  speechText: string,
  seed: number,
): Promise<Uint8Array> {
  return trimWavSilence((await synthesizeHowardDialog(reference, speechText, seed)).wav);
}
