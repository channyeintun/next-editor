import { SPEECH_SAMPLE_RATE } from "../../../speech/transcription";
import { loopbackServerUrlOf, type LoopbackServerUrl } from "../loopbackUrl";

/**
 * Raj 0.6B (https://huggingface.co/aungzaythant/Raj-0.6B, demo Space at
 * https://huggingface.co/spaces/aungzaythant/Raj-0.6B), a Burmese + English
 * speech-to-text fine-tune of Qwen3-ASR-0.6B, used for recorded lesson
 * captions and optional verification of synthesized Studio narration.
 *
 * The public Hugging Face Space rejects cross-origin browser requests and
 * serializes all visitors behind one global lock, so Studio calls llama.cpp's
 * `llama-server` on the loopback address (scripts/raj.sh), keeping all audio
 * on the author's machine.
 */

export const RAJ_MODEL = "aungzaythant/Raj-0.6B";
export const RAJ_SPACE_URL = "https://huggingface.co/spaces/aungzaythant/Raj-0.6B";
export const RAJ_SETUP_GUIDE_URL =
  "https://github.com/channyeintun/next-editor/blob/main/docs/audio-verification-raj.md";

/** Default local port for Raj (`8081`, keeping Howard's `8080` free). */
export const RAJ_DEFAULT_SERVER_URL = "http://127.0.0.1:8081";

/** One-command local launcher for Raj 0.6B (scripts/raj.sh). */
export const RAJ_START_COMMAND =
  "curl -fsSL https://raw.githubusercontent.com/channyeintun/next-editor/main/scripts/raj.sh | sh";

/**
 * Version of the Raj transcript-verification contract (16 kHz resampling,
 * normalization, CER threshold, and retry policy). Stamped into dialogCache
 * verification metadata so changing it re-verifies cached takes without
 * invalidating synthesized audio request hashes.
 */
export const RAJ_VERIFICATION_VERSION = 1;

/** Raj 0.6B expects 16 kHz mono PCM16 WAV segments up to 18 s (Space app.py). */
export const RAJ_SAMPLE_RATE = SPEECH_SAMPLE_RATE;
export const RAJ_MAX_SEGMENT_SECONDS = 18;

export type RajServerUrl = LoopbackServerUrl;

/** Only plain-HTTP loopback origins are accepted (keeps audio local). */
export function rajServerUrlOf(raw: string): RajServerUrl {
  return loopbackServerUrlOf(raw, RAJ_DEFAULT_SERVER_URL, "Raj");
}
