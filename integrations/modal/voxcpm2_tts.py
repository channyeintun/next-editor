"""Private VoxCPM2 narration jobs for Next Editor Studio.

Deploy this file from the Modal workspace that should pay for inference. Modal
proxy authentication rejects requests before any container starts; the
Cloudflare Worker is the only caller and holds the proxy token pair.

A synthesis is a spawned job, not one long HTTP request. A cold L4 start spends
about a minute booting, loading the model, and warming up before the first
generation step (or ~5-10 s when restored from a GPU memory snapshot), plus
however long Modal waits for a free GPU. Cloudflare ends a Worker subrequest
that has not answered within its proxy read timeout (125 s) with a 524, so the
Worker submits a job (`POST /jobs` or `POST /jobs/batch`) and polls it
(`GET /jobs/{id}` or `GET /jobs/batch/{id}`) instead; each poll waits at most
POLL_WAIT_SECONDS here, far inside that timeout.

A render sends the same reference recording with every dialog. Each job names
it by the SHA-256 of its base64 text and carries the audio only when this app
answers 409 because it does not hold that recording yet; otherwise the audio
comes from `reference_cache`. On the GPU container, decoded references,
optional ZipEnhancer denoised copies, and AudioVAE V2 `prompt_cache` dicts are
kept in memory so repeated dialogs and multi-dialog batch jobs skip redundant
WAV I/O, denoising, and AudioVAE encoding.

No `from __future__ import annotations`: FastAPI resolves route annotations
from module globals, and `Request` is imported inside `jobs()` so `modal deploy`
does not need FastAPI installed locally.
"""

import base64
import binascii
from collections import OrderedDict
import hashlib
import inspect
import io
import math
import os
import re
import struct
import tempfile
import traceback
import wave

import modal

APP_NAME = "next-editor-voxcpm2"
MODEL_ID = "openbmb/VoxCPM2"
MODEL_REVISION = "bffb3df5a29440629464e5e839f4d214c8714c3d"
MODEL_DIR = "/opt/models/VoxCPM2"
VOXCPM_VERSION = "2.0.3"
SAMPLE_RATE = 48_000
CFG_VALUE = 2.0
CFG_VALUE_V2 = 2.4
INFERENCE_TIMESTEPS = 10
INFERENCE_TIMESTEPS_HQ = 16
# The page and the Worker share these five in src/studio/tts/voxcpm2/protocol.ts;
# change them there and here together.
MAX_TEXT_CHARS = 2_000
MAX_PROMPT_TEXT_CHARS = 500
MAX_BATCH_ITEMS = 8
MAX_SEED = 0x7FFFFFFF
REFERENCE_SAMPLE_RATE = 24_000
MIN_REFERENCE_SECONDS = 5
MAX_REFERENCE_SECONDS = 20
MAX_REFERENCE_WAV_BYTES = 44 + REFERENCE_SAMPLE_RATE * MAX_REFERENCE_SECONDS * 2
# Silence / NaN / truncation guards matching Colab's narration_batch.py.
SILENCE_PEAK = 0.004
MIN_AUDIO_SECONDS = 0.12
# VoxCPM2's LM runs at 6.25 Hz; Burmese abugida syllables average ~14 code points/s
# (~0.45 tokens/char), so the default ratio threshold (6.0) allows ~13x loops.
# 2.5 gives >5.5x headroom while cutting runaway Burmese loops 2.4x sooner.
BURMESE_RATIO_THRESHOLD = 2.5
DEFAULT_RATIO_THRESHOLD = 6.0
# How long one `GET /jobs/{id}` waits for the result before answering 202.
POLL_WAIT_SECONDS = 20
# Modal FunctionCall ids, e.g. "fc-01K…". Anything else is not a job of ours.
CALL_ID_PATTERN = re.compile(r"fc-[0-9A-Za-z]{1,64}")
# A reference recording's key: the lowercase hex SHA-256 of its base64 text.
REFERENCE_SHA256_PATTERN = re.compile(r"[0-9a-f]{64}")
LORA_ID_PATTERN = re.compile(r"[a-z0-9][a-z0-9._-]{0,63}")
LEADING_PAREN_PATTERN = re.compile(r"^\s*\(([^)]*)\)\s*")
PROMPT_SENTENCE_END_PATTERN = re.compile(r"[။.!?。！？…][”’\"')\]】»]*$")
# Ultimate Cloning continuation boundary padding: 20 ms cosine fade-out +
# 480 ms (3 x 160 ms VoxCPM2 patches = context_len) of silence so the final
# syllable of prompt_wav_path never bleeds into sample 0 of every dialog.
PROMPT_FADE_OUT_MS = 20
PROMPT_TRAILING_SILENCE_MS = 480
ALLOWED_MODES = frozenset({"v1", "v2", "ultimate"})
ALLOWED_QUALITIES = frozenset({"standard", "hq"})

# Deployment-time feature toggles (read at `modal deploy` time).
# Both `torch.compile` and experimental GPU memory snapshots default to off:
# a cold L4 `torch.compile` warm-up plus GPU snapshot capture runs several
# minutes and outlasts the Worker's 280 s job wait (which cancels the job).
OPTIMIZE_MODEL = os.environ.get("VOXCPM2_OPTIMIZE", "0") == "1"
ENABLE_GPU_SNAPSHOT = os.environ.get("VOXCPM2_GPU_SNAPSHOT", "0") == "1"
LOAD_DENOISER = os.environ.get("VOXCPM2_LOAD_DENOISER", "1") == "1"
LORA_WEIGHTS_PATH = os.environ.get("VOXCPM2_LORA_PATH") or None
USE_NANOVLLM = os.environ.get("VOXCPM2_ENGINE", "voxcpm") == "nanovllm"

# Delivery is pinned here, server-side, so a lesson's narration cannot drift
# with a client-supplied prompt.
#
# v1 asked for a "warm educator" with a "steady pace" for "technical teaching".
# Every part of that describes a lecture: an educator addresses a room, and a
# steady pace is exactly what reading aloud sounds like, because the rhythm
# comes from the page instead of the thought. The model obliged and recited.
#
# v2 stopped the reciting, but paid for it in mood words — "warm, relaxed",
# "slower on the point that matters", pauses "where someone would stop to
# gather it". The model delivered precisely that: soft, slow, and sleepy.
#
# v3 keeps only the register (one developer talking to one friend) and hands
# rate, energy, and pitch back to the reference recording, which already
# carries the delivery this narration wants. No adjective here sets a mood.
#
# Changing this text REQUIRES bumping `voiceDesignId` in
# src/studio/tts/profiles.ts. That id is what carries the prompt version into
# the TTS request hash; without the bump every already-synthesized dialog keeps
# its old delivery from the browser cache and the change appears to do nothing.
VOICE_DESIGN_PROMPT = (
    "Speak in the reference recording's own delivery — the same speaking rate, "
    "the same energy, the same pitch range — as if that speaker had simply "
    "kept talking. A Burmese software developer telling a friend how something "
    "works, at full conversational speed: alert, direct, and quick to move "
    "from one sentence into the next. Never soft, hushed, drowsy, or drawn "
    "out; never lecturing or reciting"
)

# v4 (Controllable Cloning v2): concise positive style tag aligned with the
# VoxCPM2 Usage Guide and Voice Chef's Guide, paired with CFG_VALUE_V2 (2.4).
VOICE_DESIGN_PROMPT_V4 = (
    "Clear, brisk conversational voice, natural developer tone, "
    "alert, direct, and lively pacing"
)


def is_burmese_heavy(text: str) -> bool:
    non_space = [ch for ch in text if not ch.isspace()]
    if not non_space:
        return False
    myanmar = sum(
        1
        for ch in non_space
        if ("\u1000" <= ch <= "\u109F")
        or ("\uAA60" <= ch <= "\uAA7F")
        or ("\uA9E0" <= ch <= "\uA9FF")
    )
    return (myanmar / len(non_space)) >= 0.35


def sanitize_leading_parentheses(text: str) -> str:
    """Prevent spoken dialog starting with `(...)` from colliding with VoxCPM2 control tags."""
    if not text.lstrip().startswith("("):
        return text
    match = LEADING_PAREN_PATTERN.match(text)
    if not match:
        return re.sub(r"^\s*\(\s*", "", text)
    inner = match.group(1).strip()
    rest = text[match.end() :]
    if not inner:
        return rest
    if not rest:
        return inner
    sep = "၊ " if is_burmese_heavy(text) else ", "
    return f"{inner}{sep}{rest}"


def format_ultimate_prompt_text(prompt_text: str) -> str:
    """Terminate Ultimate Cloning `prompt_text` cleanly before `prompt_text + target_text`."""
    cleaned = re.sub(r"\s+", " ", prompt_text).strip()
    if not cleaned:
        return cleaned
    if not PROMPT_SENTENCE_END_PATTERN.search(cleaned):
        cleaned = f"{cleaned}{'။' if is_burmese_heavy(cleaned) else '.'}"
    return f"{cleaned} "


def prepare_continuation_prompt_wav(source_wav_path: str, output_wav_path: str) -> str:
    """Pad `prompt_wav_path` with a gentle fade-out and 480 ms of trailing silence."""
    if not os.path.isfile(source_wav_path):
        return source_wav_path
    try:
        with wave.open(source_wav_path, "rb") as reader:
            params = reader.getparams()
            frames = reader.readframes(reader.getnframes())
    except (EOFError, OSError, wave.Error):
        return source_wav_path
    if params.sampwidth != 2 or params.nchannels != 1 or params.comptype != "NONE":
        return source_wav_path

    sample_count = len(frames) // 2
    samples = list(struct.unpack(f"<{sample_count}h", frames)) if sample_count else []
    fade_samples = min(sample_count, int(params.framerate * PROMPT_FADE_OUT_MS / 1000))
    if fade_samples > 1:
        start = sample_count - fade_samples
        for i in range(fade_samples):
            gain = 0.5 * (1.0 + math.cos(math.pi * (i + 1) / fade_samples))
            samples[start + i] = int(round(samples[start + i] * gain))
    trailing_zeros = int(params.framerate * PROMPT_TRAILING_SILENCE_MS / 1000)
    padded_frames = (
        struct.pack(f"<{sample_count}h", *samples) if sample_count else b""
    ) + (b"\x00\x00" * trailing_zeros)
    with wave.open(output_wav_path, "wb") as writer:
        writer.setparams(params)
        writer.writeframes(padded_frames)
    return output_wav_path


def badcase_bounds_for(text: str, mode: str) -> dict:
    """Script-aware bad-case ratio & max token cap for VoxCPM2's 6.25 Hz LM."""
    if mode == "v1" or not is_burmese_heavy(text):
        return {}
    return {
        "retry_badcase": True,
        "retry_badcase_max_times": 3,
        "retry_badcase_ratio_threshold": BURMESE_RATIO_THRESHOLD,
        "max_len": min(4096, max(96, int(len(text) * BURMESE_RATIO_THRESHOLD) + 48)),
    }


def decode_reference_wav(encoded: object) -> bytes:
    if not isinstance(encoded, str) or not encoded:
        raise ValueError("reference audio is required")
    if len(encoded) > ((MAX_REFERENCE_WAV_BYTES + 2) // 3) * 4:
        raise ValueError("reference audio is too large")
    try:
        reference_wav = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError) as error:
        raise ValueError("reference audio is not valid base64") from error

    try:
        with wave.open(io.BytesIO(reference_wav), "rb") as reader:
            frame_rate = reader.getframerate()
            if (
                reader.getnchannels() != 1
                or reader.getsampwidth() != 2
                or frame_rate != REFERENCE_SAMPLE_RATE
                or reader.getcomptype() != "NONE"
            ):
                raise ValueError("reference audio must be a mono 24 kHz PCM16 WAV")
            duration_seconds = reader.getnframes() / frame_rate
            if not MIN_REFERENCE_SECONDS <= duration_seconds <= MAX_REFERENCE_SECONDS:
                raise ValueError(
                    f"reference audio must contain {MIN_REFERENCE_SECONDS}–"
                    f"{MAX_REFERENCE_SECONDS} seconds of speech"
                )
    except (EOFError, wave.Error) as error:
        raise ValueError("reference audio must be a valid WAV") from error
    return reference_wav


def parse_seed(value: object) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or value < 0 or value > MAX_SEED:
        raise ValueError(f"'seed' must be an integer between 0 and {MAX_SEED}")
    return value


def parse_text_and_seed(item: dict) -> tuple[str, int]:
    text = item["text"]
    seed = parse_seed(item["seed"])
    if not isinstance(text, str) or not text.strip() or len(text.strip()) > MAX_TEXT_CHARS:
        raise ValueError(f"'text' must contain 1-{MAX_TEXT_CHARS} characters")
    return text.strip(), seed


def parse_options(item: dict) -> dict:
    """Parse allowlisted optional synthesis controls from a job request."""
    mode = item.get("mode", "v1")
    if not isinstance(mode, str) or mode not in ALLOWED_MODES:
        raise ValueError("'mode' must be 'v1', 'v2', or 'ultimate'")
    prompt_text = item.get("prompt_text")
    if mode == "ultimate":
        if not isinstance(prompt_text, str) or not prompt_text.strip():
            raise ValueError("'prompt_text' is required when mode is 'ultimate'")
        prompt_text = re.sub(r"\s+", " ", prompt_text).strip()
        if len(prompt_text) > MAX_PROMPT_TEXT_CHARS:
            raise ValueError(f"'prompt_text' must contain 1-{MAX_PROMPT_TEXT_CHARS} characters")
    elif prompt_text is not None:
        raise ValueError("'prompt_text' is only supported when mode is 'ultimate'")

    quality = item.get("quality", "standard")
    if not isinstance(quality, str) or quality not in ALLOWED_QUALITIES:
        raise ValueError("'quality' must be 'standard' or 'hq'")

    denoise = item.get("denoise", False)
    if not isinstance(denoise, bool):
        raise ValueError("'denoise' must be a boolean")

    lora_id = item.get("lora_id")
    if lora_id is not None:
        if not isinstance(lora_id, str) or not LORA_ID_PATTERN.fullmatch(lora_id):
            raise ValueError("'lora_id' must be a valid lowercase adapter identifier")

    return {
        "mode": mode,
        "prompt_text": prompt_text,
        "quality": quality,
        "denoise": denoise,
        "lora_id": lora_id,
    }


OPTIONAL_JOB_KEYS = frozenset({"mode", "prompt_text", "quality", "denoise", "lora_id"})


def parse_synthesis_request(item: object) -> tuple[str, int, bytes, dict]:
    """The validated (text, seed, reference WAV, options) of a request that carries audio."""
    if not isinstance(item, dict):
        raise ValueError("'text', 'seed', and reference audio are required")
    required = {"text", "seed", "reference_audio_base64"}
    if not required.issubset(item) or not set(item).issubset(required | OPTIONAL_JOB_KEYS):
        raise ValueError("'text', 'seed', and reference audio are required")
    text, seed = parse_text_and_seed(item)
    return text, seed, decode_reference_wav(item["reference_audio_base64"]), parse_options(item)


def parse_job_request(item: object) -> tuple[str, int, str, str | None, dict]:
    """The validated (text, seed, reference SHA-256, reference base64 or None, options) of a job."""
    if not isinstance(item, dict):
        raise ValueError("'text', 'seed', and 'reference_sha256' are required")
    required = {"text", "seed", "reference_sha256"}
    allowed = required | {"reference_audio_base64"} | OPTIONAL_JOB_KEYS
    if not required.issubset(item) or not set(item).issubset(allowed):
        raise ValueError("'text', 'seed', and 'reference_sha256' are required")

    text, seed = parse_text_and_seed(item)
    digest = item["reference_sha256"]
    if not isinstance(digest, str) or not REFERENCE_SHA256_PATTERN.fullmatch(digest):
        raise ValueError("'reference_sha256' must be a lowercase hex SHA-256")
    encoded = item.get("reference_audio_base64")
    if encoded is not None:
        if not isinstance(encoded, str) or not encoded.isascii():
            raise ValueError("reference audio is not valid base64")
        if hashlib.sha256(encoded.encode("ascii")).hexdigest() != digest:
            raise ValueError("'reference_sha256' does not match the reference audio")
    return text, seed, digest, encoded, parse_options(item)


def parse_batch_job_request(item: object) -> tuple[list[str], int, str, str | None, dict]:
    """Validated (texts, seed, reference SHA-256, reference base64 or None, options) of a batch job."""
    if not isinstance(item, dict):
        raise ValueError("'texts', 'seed', and 'reference_sha256' are required")
    required = {"texts", "seed", "reference_sha256"}
    allowed = required | {"reference_audio_base64"} | OPTIONAL_JOB_KEYS
    if not required.issubset(item) or not set(item).issubset(allowed):
        raise ValueError("'texts', 'seed', and 'reference_sha256' are required")

    raw_texts = item["texts"]
    if not isinstance(raw_texts, list) or not (1 <= len(raw_texts) <= MAX_BATCH_ITEMS):
        raise ValueError(f"'texts' must contain 1-{MAX_BATCH_ITEMS} dialogs")
    texts: list[str] = []
    for entry in raw_texts:
        if not isinstance(entry, str) or not entry.strip() or len(entry.strip()) > MAX_TEXT_CHARS:
            raise ValueError(f"each item in 'texts' must contain 1-{MAX_TEXT_CHARS} characters")
        texts.append(entry.strip())

    seed = parse_seed(item["seed"])
    digest = item["reference_sha256"]
    if not isinstance(digest, str) or not REFERENCE_SHA256_PATTERN.fullmatch(digest):
        raise ValueError("'reference_sha256' must be a lowercase hex SHA-256")
    encoded = item.get("reference_audio_base64")
    if encoded is not None:
        if not isinstance(encoded, str) or not encoded.isascii():
            raise ValueError("reference audio is not valid base64")
        if hashlib.sha256(encoded.encode("ascii")).hexdigest() != digest:
            raise ValueError("'reference_sha256' does not match the reference audio")
    return texts, seed, digest, encoded, parse_options(item)


def wav_response(wav: bytes):
    from fastapi.responses import Response

    return Response(
        content=wav,
        media_type="audio/wav",
        headers={
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


def _ensure_torch_jit_script() -> None:
    """PyTorch 2.16 removed torch.jit.script; voxcpm==2.0.3 still imports it in AudioVAE."""
    import torch

    if not hasattr(torch.jit, "script"):

        def _compat_jit_script(obj=None, *_args, **_kwargs):
            return (lambda fn: fn) if obj is None else obj

        torch.jit.script = _compat_jit_script  # type: ignore[attr-defined]


def download_model() -> None:
    """Bake an immutable model snapshot (and optional ZipEnhancer denoiser) into the image."""
    from huggingface_hub import snapshot_download

    snapshot_download(
        repo_id=MODEL_ID,
        revision=MODEL_REVISION,
        local_dir=MODEL_DIR,
    )
    if LOAD_DENOISER:
        try:
            _ensure_torch_jit_script()
            from voxcpm.zipenhancer import ZipEnhancer

            ZipEnhancer()
        except Exception:
            traceback.print_exc()


image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("ffmpeg", "libsndfile1")
    .uv_pip_install(
        "torch>=2.5.0,<2.16",
        "torchaudio>=2.5.0,<2.16",
        f"voxcpm=={VOXCPM_VERSION}",
        "fastapi[standard]==0.116.1",
    )
    .run_function(download_model)
)
if OPTIMIZE_MODEL:
    # Set cache env vars after build steps so download_model() cannot create
    # /cache/torch/* in the image and block mounting compile_cache at /cache/torch.
    image = image.env(
        {
            "TORCHINDUCTOR_CACHE_DIR": "/cache/torch/inductor",
            "TRITON_CACHE_DIR": "/cache/torch/triton",
        }
    )

app = modal.App(APP_NAME)

# Reference recordings by the SHA-256 of their base64 text (decoded WAV bytes).
# Modal drops an entry after 7 days without a read or write; the Worker then
# gets a 409 and sends the audio again.
reference_cache = modal.Dict.from_name(f"{APP_NAME}-references", create_if_missing=True)
# Persistent TorchInductor / Triton cache across cold starts (partitioned by GPU arch).
compile_cache = modal.Volume.from_name(f"{APP_NAME}-compile-cache", create_if_missing=True)
# Optional fine-tuned LoRA adapters written by integrations/modal/voxcpm2_finetune_lora.py.
lora_volume = modal.Volume.from_name(f"{APP_NAME}-loras", create_if_missing=True)

# Ranked GPU fallback list: both Ada Lovelace (sm_89) GPUs first, then A10G (sm_86).
GPU_TYPES = ["L4", "L40S", "A10G"]
SCALEDOWN_SECONDS = 2 * 60
MAX_CACHED_REFERENCES = 16


def _extract_numpy_wav(result) -> object:
    """Unpack a VoxCPM tensor/tuple/ndarray return value into a 1-D float32 numpy array."""
    wav = result[0] if isinstance(result, tuple) else result
    if hasattr(wav, "detach"):
        wav = wav.squeeze().detach().cpu().float().numpy()
    return wav


def _validate_wav_samples(wav) -> None:
    if len(wav) == 0:
        raise ValueError("the model returned no audio")
    peak = float(abs(wav).max())
    if not math.isfinite(peak):
        raise ValueError("the model returned samples that are not numbers")
    if peak <= SILENCE_PEAK:
        raise ValueError("the model returned silence")
    if len(wav) / SAMPLE_RATE < MIN_AUDIO_SECONDS:
        raise ValueError("the model returned abnormally short audio")


CONTAINER_VOLUMES = {
    "/loras": lora_volume,
    **({"/cache/torch": compile_cache} if OPTIMIZE_MODEL else {}),
}


@app.cls(
    image=image,
    gpu=GPU_TYPES,
    max_containers=1,
    scaledown_window=SCALEDOWN_SECONDS,
    timeout=600,
    volumes=CONTAINER_VOLUMES,
    enable_memory_snapshot=ENABLE_GPU_SNAPSHOT,
    experimental_options={"enable_gpu_snapshot": True} if ENABLE_GPU_SNAPSHOT else None,
)
class VoxCpm2Tts:
    @modal.enter(snap=ENABLE_GPU_SNAPSHOT)
    def load_model(self) -> None:
        _ensure_torch_jit_script()
        from voxcpm import VoxCPM

        self._ref_dir = tempfile.mkdtemp(prefix="voxcpm2-refs-")
        self._ref_files: OrderedDict[str, str] = OrderedDict()
        self._denoised_files: OrderedDict[str, str] = OrderedDict()
        self._prompt_files: OrderedDict[tuple[str, bool], str] = OrderedDict()
        self._prompt_caches: OrderedDict[tuple, object] = OrderedDict()
        self._active_lora_id: str | None = None
        self._nanovllm_engine = None

        if USE_NANOVLLM:
            try:
                from nanovllm_voxcpm import VoxCPM as NanoVllmEngine

                self._nanovllm_engine = NanoVllmEngine.from_pretrained(MODEL_DIR)
            except Exception:
                traceback.print_exc()

        # Single canonical VoxCPM.from_pretrained call tracked by build-voxcpm2-colab-notebook.ts.
        self.model = VoxCPM.from_pretrained(
            MODEL_DIR,
            load_denoiser=LOAD_DENOISER,
            optimize=OPTIMIZE_MODEL,
            lora_weights_path=LORA_WEIGHTS_PATH,
        )
        sample_rate = int(self.model.tts_model.sample_rate)
        if sample_rate != SAMPLE_RATE:
            raise RuntimeError(
                f"Expected VoxCPM2 to output {SAMPLE_RATE} Hz audio, got {sample_rate} Hz"
            )

        # Warm up compiled CUDA graphs inside the GPU snapshot so cold restores skip JIT wait.
        if ENABLE_GPU_SNAPSHOT and OPTIMIZE_MODEL:
            try:
                import torch

                torch.manual_seed(0)
                self._run_model_once("မင်္ဂလာပါ။", None, None, CFG_VALUE, INFERENCE_TIMESTEPS, {})
                compile_cache.commit()
            except Exception:
                traceback.print_exc()

    def _ensure_reference_file(self, reference_wav: bytes, denoise: bool) -> tuple[str, str]:
        digest = hashlib.sha256(reference_wav).hexdigest()
        raw_path = self._ref_files.get(digest)
        if raw_path is None or not os.path.exists(raw_path):
            raw_path = os.path.join(self._ref_dir, f"{digest}.wav")
            with open(raw_path, "wb") as target:
                target.write(reference_wav)
            self._ref_files[digest] = raw_path
            while len(self._ref_files) > MAX_CACHED_REFERENCES:
                _, evicted = self._ref_files.popitem(last=False)
                if os.path.exists(evicted):
                    os.remove(evicted)
        else:
            self._ref_files.move_to_end(digest)

        if not denoise:
            return digest, raw_path

        denoised_path = self._denoised_files.get(digest)
        if denoised_path is not None and os.path.exists(denoised_path):
            self._denoised_files.move_to_end(digest)
            return digest, denoised_path

        denoiser = getattr(self.model, "denoiser", None)
        if denoiser is None:
            return digest, raw_path

        denoised_path = os.path.join(self._ref_dir, f"{digest}-denoised.wav")
        denoiser.enhance(raw_path, output_path=denoised_path)
        self._denoised_files[digest] = denoised_path
        while len(self._denoised_files) > MAX_CACHED_REFERENCES:
            _, evicted = self._denoised_files.popitem(last=False)
            if os.path.exists(evicted):
                os.remove(evicted)
        return digest, denoised_path

    def _ensure_lora(self, lora_id: str | None) -> None:
        if lora_id == self._active_lora_id:
            return
        if lora_id is None:
            if hasattr(self.model.tts_model, "reset_lora_weights"):
                self.model.tts_model.reset_lora_weights()
            self._active_lora_id = None
            return
        lora_dir = os.path.join("/loras", lora_id)
        if not os.path.exists(lora_dir):
            lora_volume.reload()
        if not os.path.exists(lora_dir):
            raise ValueError(f"LoRA adapter '{lora_id}' is not installed on the Modal volume")
        if hasattr(self.model.tts_model, "load_lora_weights"):
            self.model.tts_model.load_lora_weights(lora_dir)
            self._active_lora_id = lora_id
            self._prompt_caches.clear()
        else:
            raise ValueError(
                f"LoRA adapter '{lora_id}' requires deploying with VOXCPM2_LORA_PATH={lora_dir}"
            )

    def _ensure_prompt_wav_file(self, digest: str, reference_path: str, denoise: bool) -> str:
        key = (digest, denoise)
        cached = self._prompt_files.get(key)
        if cached is not None and os.path.exists(cached):
            self._prompt_files.move_to_end(key)
            return cached
        suffix = "denoised-prompt" if denoise else "prompt"
        target_path = os.path.join(self._ref_dir, f"{digest}-{suffix}.wav")
        prompt_path = prepare_continuation_prompt_wav(reference_path, target_path)
        self._prompt_files[key] = prompt_path
        while len(self._prompt_files) > MAX_CACHED_REFERENCES:
            _, evicted = self._prompt_files.popitem(last=False)
            if evicted != reference_path and os.path.exists(evicted):
                os.remove(evicted)
        return prompt_path

    def _prompt_cache_for(
        self,
        digest: str,
        reference_path: str,
        prompt_wav_path: str | None,
        mode: str,
        prompt_text: str | None,
        denoise: bool,
    ):
        tts_model = getattr(self.model, "tts_model", None)
        build_cache = getattr(tts_model, "build_prompt_cache", None)
        gen_cached = getattr(tts_model, "generate_with_prompt_cache", None)
        if build_cache is None or gen_cached is None:
            return None
        params = inspect.signature(build_cache).parameters
        if "reference_wav_path" not in params:
            return None

        cache_key = (digest, mode, prompt_text or "", denoise, self._active_lora_id or "")
        cached = self._prompt_caches.get(cache_key)
        if cached is not None:
            self._prompt_caches.move_to_end(cache_key)
            return cached

        kwargs: dict = {"reference_wav_path": reference_path}
        if mode == "ultimate" and prompt_text:
            kwargs["prompt_wav_path"] = prompt_wav_path or reference_path
            kwargs["prompt_text"] = prompt_text
        cached = build_cache(**kwargs)
        self._prompt_caches[cache_key] = cached
        while len(self._prompt_caches) > MAX_CACHED_REFERENCES:
            self._prompt_caches.popitem(last=False)
        return cached

    def _run_model_once(
        self,
        final_text: str,
        reference_path: str | None,
        prompt_cache,
        cfg_value: float,
        inference_timesteps: int,
        extra_generate_kwargs: dict,
    ):
        if prompt_cache is not None:
            gen_cached = self.model.tts_model.generate_with_prompt_cache
            # generate_with_prompt_cache wraps (*args, **kwargs) -> _generate_with_prompt_cache
            sig_target = getattr(self.model.tts_model, "_generate_with_prompt_cache", gen_cached)
            sig_params = inspect.signature(sig_target).parameters
            accepts_var_kw = any(
                p.kind == inspect.Parameter.VAR_KEYWORD for p in sig_params.values()
            )
            call_kwargs = {
                "target_text": final_text,
                "prompt_cache": prompt_cache,
                "cfg_value": cfg_value,
                "inference_timesteps": inference_timesteps,
            }
            for key, value in extra_generate_kwargs.items():
                if key not in ("prompt_wav_path", "prompt_text") and (
                    accepts_var_kw or key in sig_params
                ):
                    call_kwargs[key] = value
            return _extract_numpy_wav(gen_cached(**call_kwargs))

        # Single canonical self.model.generate call tracked by build-voxcpm2-colab-notebook.ts.
        return _extract_numpy_wav(
            self.model.generate(
                text=final_text,
                reference_wav_path=reference_path,
                cfg_value=cfg_value,
                inference_timesteps=inference_timesteps,
                **extra_generate_kwargs,
            )
        )

    def _render_one(self, text: str, seed: int, reference_wav: bytes, options: dict | None) -> bytes:
        import soundfile as sf
        import torch

        opts = options or {}
        mode = opts.get("mode", "v1")
        raw_prompt_text = opts.get("prompt_text")
        prompt_text = (
            format_ultimate_prompt_text(raw_prompt_text)
            if mode == "ultimate" and raw_prompt_text
            else None
        )
        quality = opts.get("quality", "standard")
        denoise = bool(opts.get("denoise", False))
        lora_id = opts.get("lora_id")

        self._ensure_lora(lora_id)
        clean_text = sanitize_leading_parentheses(text)
        if mode == "ultimate":
            final_text = clean_text
            cfg_value = CFG_VALUE_V2
        elif mode == "v2":
            final_text = f"({VOICE_DESIGN_PROMPT_V4}) {clean_text}"
            cfg_value = CFG_VALUE_V2
        else:
            final_text = f"({VOICE_DESIGN_PROMPT}) {clean_text}"
            cfg_value = CFG_VALUE
        inference_timesteps = INFERENCE_TIMESTEPS_HQ if quality == "hq" else INFERENCE_TIMESTEPS

        digest, reference_path = self._ensure_reference_file(reference_wav, denoise)
        prompt_wav_path = (
            self._ensure_prompt_wav_file(digest, reference_path, denoise)
            if mode == "ultimate" and prompt_text
            else None
        )
        prompt_cache = self._prompt_cache_for(
            digest, reference_path, prompt_wav_path, mode, prompt_text, denoise
        )
        extra_kwargs = badcase_bounds_for(clean_text, mode)
        if mode == "ultimate" and prompt_text:
            extra_kwargs["prompt_wav_path"] = prompt_wav_path or reference_path
            extra_kwargs["prompt_text"] = prompt_text

        # Reset PyTorch's RNG before each dialog for reproducibility, retrying
        # once at (seed + 1) & MAX_SEED if the model emits silence or NaN.
        last_error: Exception | None = None
        wav = None
        for attempt in (0, 1):
            attempt_seed = seed if attempt == 0 else (seed + 1) & MAX_SEED
            torch.manual_seed(attempt_seed)
            candidate = self._run_model_once(
                final_text,
                reference_path,
                prompt_cache,
                cfg_value,
                inference_timesteps,
                extra_kwargs,
            )
            try:
                _validate_wav_samples(candidate)
                wav = candidate
                break
            except ValueError as error:
                last_error = error

        if wav is None:
            raise last_error or ValueError("the model returned unusable audio")

        output = io.BytesIO()
        sf.write(output, wav, SAMPLE_RATE, format="WAV", subtype="PCM_16")
        return output.getvalue()

    @modal.method()
    def generate(
        self,
        text: str,
        seed: int,
        reference_wav: bytes,
        options: dict | None = None,
    ) -> bytes:
        try:
            return self._render_one(text, seed, reference_wav, options)
        except Exception as error:
            traceback.print_exc()
            raise RuntimeError(f"VoxCPM2 generation failed: {type(error).__name__}") from None

    @modal.method()
    def generate_batch(
        self,
        texts: list[str],
        seed: int,
        reference_wav: bytes,
        options: dict | None = None,
    ) -> list[bytes]:
        try:
            return [self._render_one(t, seed, reference_wav, options) for t in texts]
        except Exception as error:
            traceback.print_exc()
            raise RuntimeError(f"VoxCPM2 generation failed: {type(error).__name__}") from None

    # Legacy synchronous endpoint, kept only so a Worker deployed before /jobs
    # (or rolled back to one) keeps working.
    @modal.fastapi_endpoint(
        method="POST",
        requires_proxy_auth=True,
        docs=False,
    )
    def synthesize(self, item: dict):
        from fastapi import HTTPException

        try:
            text, seed, reference_wav, options = parse_synthesis_request(item)
        except ValueError as error:
            raise HTTPException(status_code=400, detail=str(error)) from error
        return wav_response(self._render_one(text, seed, reference_wav, options))


jobs_image = modal.Image.debian_slim(python_version="3.11").uv_pip_install(
    "fastapi[standard]==0.116.1",
)


@app.function(image=jobs_image, timeout=60)
@modal.concurrent(max_inputs=20)
@modal.asgi_app(requires_proxy_auth=True)
def jobs():
    """Submit and poll narration jobs on a CPU container, never the GPU one.

    Requests are validated here, so a malformed one is rejected without
    starting a GPU. Every route answers within POLL_WAIT_SECONDS plus overhead.
    """
    from fastapi import FastAPI, HTTPException, Request
    from fastapi.responses import JSONResponse, Response
    from grpclib.exceptions import StreamTerminatedError

    unreachable = (
        modal.exception.ConnectionError,
        modal.exception.ServiceError,
        modal.exception.InternalError,
        modal.exception.ResourceExhaustedError,
        StreamTerminatedError,
        OSError,
    )

    web = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    def function_call(call_id: str) -> modal.FunctionCall:
        if not CALL_ID_PATTERN.fullmatch(call_id):
            raise HTTPException(status_code=404, detail="unknown synthesis job")
        return modal.FunctionCall.from_id(call_id)

    async def resolve_reference(digest: str, encoded: str | None) -> bytes:
        reference_wav = decode_reference_wav(encoded) if encoded is not None else None
        try:
            if reference_wav is None:
                reference_wav = await reference_cache.get.aio(digest)
                if reference_wav is None:
                    raise HTTPException(
                        status_code=409,
                        detail="reference audio is not cached; send it with the job",
                    )
            else:
                await reference_cache.put.aio(digest, reference_wav)
        except unreachable as error:
            raise HTTPException(
                status_code=503, detail=f"Modal unreachable: {type(error).__name__}"
            ) from None
        return reference_wav

    @web.post("/jobs", status_code=202)
    async def submit(request: Request):
        try:
            item = await request.json()
        except ValueError:
            raise HTTPException(status_code=400, detail="invalid JSON body") from None
        try:
            if isinstance(item, dict) and "reference_sha256" not in item:
                text, seed, reference_wav, options = parse_synthesis_request(item)
                digest, encoded = None, None
            else:
                text, seed, digest, encoded, options = parse_job_request(item)
                reference_wav = None
        except ValueError as error:
            raise HTTPException(status_code=400, detail=str(error)) from error

        if digest is not None:
            reference_wav = await resolve_reference(digest, encoded)

        call = await VoxCpm2Tts().generate.spawn.aio(text, seed, reference_wav, options)
        return {"call_id": call.object_id}

    @web.post("/jobs/batch", status_code=202)
    async def submit_batch(request: Request):
        try:
            item = await request.json()
        except ValueError:
            raise HTTPException(status_code=400, detail="invalid JSON body") from None
        try:
            texts, seed, digest, encoded, options = parse_batch_job_request(item)
        except ValueError as error:
            raise HTTPException(status_code=400, detail=str(error)) from error

        reference_wav = await resolve_reference(digest, encoded)
        call = await VoxCpm2Tts().generate_batch.spawn.aio(texts, seed, reference_wav, options)
        return {"call_id": call.object_id}

    @web.get("/jobs/{call_id}")
    async def result(call_id: str):
        call = function_call(call_id)
        try:
            wav = await call.get.aio(timeout=POLL_WAIT_SECONDS)
        except modal.exception.OutputExpiredError:
            raise HTTPException(status_code=410, detail="synthesis result expired") from None
        except modal.exception.FunctionTimeoutError:
            raise HTTPException(
                status_code=500, detail="synthesis exceeded the GPU time limit"
            ) from None
        except modal.exception.NotFoundError:
            raise HTTPException(status_code=404, detail="unknown synthesis job") from None
        except TimeoutError:
            return JSONResponse({"status": "pending"}, status_code=202)
        except unreachable as error:
            raise HTTPException(
                status_code=503, detail=f"Modal unreachable: {type(error).__name__}"
            ) from None
        except RuntimeError as error:
            raise HTTPException(status_code=500, detail=str(error)) from None
        except modal.exception.Error as error:
            raise HTTPException(
                status_code=500, detail=f"synthesis failed: {type(error).__name__}"
            ) from None
        return wav_response(wav)

    @web.get("/jobs/batch/{call_id}")
    async def batch_result(call_id: str):
        call = function_call(call_id)
        try:
            wavs = await call.get.aio(timeout=POLL_WAIT_SECONDS)
        except modal.exception.OutputExpiredError:
            raise HTTPException(status_code=410, detail="synthesis result expired") from None
        except modal.exception.FunctionTimeoutError:
            raise HTTPException(
                status_code=500, detail="synthesis exceeded the GPU time limit"
            ) from None
        except modal.exception.NotFoundError:
            raise HTTPException(status_code=404, detail="unknown synthesis job") from None
        except TimeoutError:
            return JSONResponse({"status": "pending"}, status_code=202)
        except unreachable as error:
            raise HTTPException(
                status_code=503, detail=f"Modal unreachable: {type(error).__name__}"
            ) from None
        except RuntimeError as error:
            raise HTTPException(status_code=500, detail=str(error)) from None
        except modal.exception.Error as error:
            raise HTTPException(
                status_code=500, detail=f"synthesis failed: {type(error).__name__}"
            ) from None
        return JSONResponse(
            {"wavs_base64": [base64.b64encode(wav).decode("ascii") for wav in wavs]},
            headers={
                "Cache-Control": "private, no-store",
                "X-Content-Type-Options": "nosniff",
            },
        )

    @web.delete("/jobs/{call_id}")
    async def cancel(call_id: str):
        await function_call(call_id).cancel.aio()
        return Response(status_code=204)

    return web
