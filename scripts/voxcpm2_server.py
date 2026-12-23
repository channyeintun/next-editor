#!/usr/bin/env python3
"""Local loopback HTTP server for VoxCPM2 (PyTorch CUDA / Apple Silicon MPS / CPU).

Started on http://127.0.0.1:8082 by `scripts/voxcpm2.sh` so Studio and Narration
Edit can synthesize 48 kHz narration (including Ultimate Cloning and all 30
languages) locally with zero Modal cold-start latency or GPU billing.

Environment variables:
  VOXCPM2_HOST          Bind host (default 127.0.0.1 — loopback only)
  VOXCPM2_PORT          Bind port (default 8082; 8080=Howard, 8081=Raj)
  VOXCPM2_MODEL_DIR     Local Hugging Face snapshot directory
  VOXCPM2_DEVICE        auto (default: cuda -> mps -> cpu), cuda, mps, or cpu
  VOXCPM_MPS_DTYPE      bfloat16 (auto on <=16 GB Macs), float16, or float32 on MPS
  VOXCPM2_OPTIMIZE      1 to enable torch.compile on CUDA (default 0 locally)
  VOXCPM2_DENOISER      1 to load ZipEnhancer for reference denoising (default 0)
  VOXCPM2_LORA_PATH     Optional path to fine-tuned LoRA checkpoint directory
"""

import base64
import binascii
from collections import OrderedDict
import gc
import hashlib
import inspect
import io
import math
import os
import re
import struct
import tempfile
import threading
import wave

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
import soundfile as sf
import torch
import uvicorn

# PyTorch 2.16 removed torch.jit.script, which voxcpm==2.0.3's AudioVAE still
# decorates pure-tensor helpers (like snake) with at import time.
if not hasattr(torch.jit, "script"):

    def _compat_jit_script(obj=None, *_args, **_kwargs):
        return (lambda fn: fn) if obj is None else obj

    torch.jit.script = _compat_jit_script  # type: ignore[attr-defined]


def detect_device() -> str:
    requested = os.environ.get("VOXCPM2_DEVICE", "auto").strip().lower()
    if requested != "auto":
        return requested
    if torch.cuda.is_available():
        return "cuda"
    if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
        return "mps"
    return "cpu"


def total_ram_gib() -> float | None:
    try:
        return (os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES")) / (1024**3)
    except (AttributeError, OSError, ValueError):
        return None


def configure_mps_dtype(device: str) -> str | None:
    """Keep MPS within 8–16 GB Mac unified memory limits.

    voxcpm==2.0.3 promotes bfloat16 -> float32 on MPS (~9.8 GB weights alone),
    which exceeds PyTorch's ~9.1 GB MPS cap on 8 GB Macs and crowds 16 GB Macs.
    Must run before importing voxcpm in case dtype helpers read the env early.
    """
    if device != "mps":
        return None
    explicit = os.environ.get("VOXCPM_MPS_DTYPE", "").strip().lower()
    if explicit:
        return explicit
    ram_gib = total_ram_gib()
    if ram_gib is not None and ram_gib <= 16.5:
        os.environ["VOXCPM_MPS_DTYPE"] = "bfloat16"
        print(
            f"voxcpm2: detected {ram_gib:.0f} GiB unified memory on MPS — "
            "using VOXCPM_MPS_DTYPE=bfloat16 (~5 GB) instead of float32 (~10 GB). "
            "Set VOXCPM_MPS_DTYPE=float16|float32 or VOXCPM2_DEVICE=cpu to override."
        )
        return "bfloat16"
    return None


INITIAL_DEVICE = detect_device()
INITIAL_MPS_DTYPE = configure_mps_dtype(INITIAL_DEVICE)

from voxcpm import VoxCPM

MODEL_ID = "openbmb/VoxCPM2"
SAMPLE_RATE = 48_000
CFG_VALUE = 2.0
CFG_VALUE_V2 = 2.4
INFERENCE_TIMESTEPS = 10
INFERENCE_TIMESTEPS_HQ = 16
MAX_TEXT_CHARS = 2_000
MAX_PROMPT_TEXT_CHARS = 500
MAX_BATCH_ITEMS = 8
MAX_SEED = 0x7FFFFFFF
REFERENCE_SAMPLE_RATE = 24_000
MIN_REFERENCE_SECONDS = 5
MAX_REFERENCE_SECONDS = 20
MAX_REFERENCE_WAV_BYTES = 44 + REFERENCE_SAMPLE_RATE * MAX_REFERENCE_SECONDS * 2
SILENCE_PEAK = 0.004
MIN_AUDIO_SECONDS = 0.12
BURMESE_RATIO_THRESHOLD = 2.5
DEFAULT_RATIO_THRESHOLD = 6.0
MAX_CACHED_REFERENCES = 16

REFERENCE_SHA256_PATTERN = re.compile(r"[0-9a-f]{64}")
LEADING_PAREN_PATTERN = re.compile(r"^\s*\(([^)]*)\)\s*")
PROMPT_SENTENCE_END_PATTERN = re.compile(r"[။.!?。！？…][”’\"')\]】»]*$")
PROMPT_FADE_OUT_MS = 20
PROMPT_TRAILING_SILENCE_MS = 480
ALLOWED_MODES = frozenset({"v1", "v2", "ultimate"})
ALLOWED_QUALITIES = frozenset({"standard", "hq"})

VOICE_DESIGN_PROMPT = (
    "Speak in the reference recording's own delivery — the same speaking rate, "
    "the same energy, the same pitch range — as if that speaker had simply "
    "kept talking. A Burmese software developer telling a friend how something "
    "works, at full conversational speed: alert, direct, and quick to move "
    "from one sentence into the next. Never soft, hushed, drowsy, or drawn "
    "out; never lecturing or reciting"
)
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
    """Pad `prompt_wav_path` with a gentle fade-out and 480 ms (3 patches) of trailing silence."""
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


def decode_reference_wav(encoded: object) -> bytes:
    if not isinstance(encoded, str) or not encoded:
        raise ValueError("reference audio is required")
    if len(encoded) > ((MAX_REFERENCE_WAV_BYTES + 2) // 3) * 4:
        raise ValueError("reference audio is too large")
    try:
        raw = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError) as error:
        raise ValueError("reference audio is not valid base64") from error
    try:
        with wave.open(io.BytesIO(raw), "rb") as reader:
            rate = reader.getframerate()
            if (
                reader.getnchannels() != 1
                or reader.getsampwidth() != 2
                or rate != REFERENCE_SAMPLE_RATE
                or reader.getcomptype() != "NONE"
            ):
                raise ValueError("reference audio must be a mono 24 kHz PCM16 WAV")
            seconds = reader.getnframes() / rate
            if not MIN_REFERENCE_SECONDS <= seconds <= MAX_REFERENCE_SECONDS:
                raise ValueError(
                    f"reference audio must contain {MIN_REFERENCE_SECONDS}–"
                    f"{MAX_REFERENCE_SECONDS} seconds of speech"
                )
    except (EOFError, wave.Error) as error:
        raise ValueError("reference audio must be a valid WAV") from error
    return raw


def extract_numpy_wav(result):
    wav = result[0] if isinstance(result, tuple) else result
    if hasattr(wav, "detach"):
        wav = wav.squeeze().detach().cpu().float().numpy()
    return wav


def validate_wav(wav) -> None:
    if len(wav) == 0:
        raise ValueError("the model returned no audio")
    peak = float(abs(wav).max())
    if not math.isfinite(peak):
        raise ValueError("the model returned samples that are not numbers")
    if peak <= SILENCE_PEAK:
        raise ValueError("the model returned silence")
    if len(wav) / SAMPLE_RATE < MIN_AUDIO_SECONDS:
        raise ValueError("the model returned abnormally short audio")


class LocalVoxCpm2Engine:
    def __init__(self) -> None:
        requested_device = os.environ.get("VOXCPM2_DEVICE", "auto").strip().lower()
        self.device = INITIAL_DEVICE
        self.model_dir = os.environ.get("VOXCPM2_MODEL_DIR", MODEL_ID)
        self.optimize = os.environ.get("VOXCPM2_OPTIMIZE", "0") == "1" and self.device == "cuda"
        self.load_denoiser = os.environ.get("VOXCPM2_DENOISER", "0") == "1"
        self.lora_path = os.environ.get("VOXCPM2_LORA_PATH") or None
        mps_dtype = INITIAL_MPS_DTYPE

        self._lock = threading.Lock()
        self._ref_dir = tempfile.mkdtemp(prefix="voxcpm2-local-refs-")
        self._voices: OrderedDict[str, str] = OrderedDict()
        self._denoised: OrderedDict[str, str] = OrderedDict()
        self._prompts: OrderedDict[tuple[str, bool], str] = OrderedDict()
        self._prompt_caches: OrderedDict[tuple, object] = OrderedDict()

        try:
            self.model = VoxCPM.from_pretrained(
                self.model_dir,
                load_denoiser=self.load_denoiser,
                optimize=self.optimize,
                device=self.device,
                lora_weights_path=self.lora_path,
            )
        except RuntimeError as error:
            if (
                self.device == "mps"
                and requested_device == "auto"
                and "out of memory" in str(error).lower()
            ):
                print(
                    f"voxcpm2: MPS ran out of memory ({error}); falling back to CPU. "
                    "Close other memory-heavy apps or set VOXCPM_MPS_DTYPE=float16 to retry MPS."
                )
                gc.collect()
                if hasattr(torch, "mps"):
                    torch.mps.empty_cache()
                self.device = "cpu"
                mps_dtype = None
                self.model = VoxCPM.from_pretrained(
                    self.model_dir,
                    load_denoiser=self.load_denoiser,
                    optimize=False,
                    device="cpu",
                    lora_weights_path=self.lora_path,
                )
            else:
                raise

        dtype_suffix = f"-{mps_dtype}" if mps_dtype else ""
        lora_suffix = f"-lora-{os.path.basename(self.lora_path)}" if self.lora_path else ""
        self.model_id = f"VoxCPM2-{self.device}{dtype_suffix}{lora_suffix}"

    def register_voice(
        self,
        reference_sha256: str,
        encoded_wav: str,
        prompt_text: str | None = None,
        denoise: bool = False,
    ) -> None:
        if not REFERENCE_SHA256_PATTERN.fullmatch(reference_sha256):
            raise ValueError("'reference_sha256' must be a lowercase hex SHA-256")
        if hashlib.sha256(encoded_wav.encode("ascii")).hexdigest() != reference_sha256:
            raise ValueError("'reference_sha256' does not match reference audio")
        raw = decode_reference_wav(encoded_wav)
        with self._lock:
            path = os.path.join(self._ref_dir, f"{reference_sha256}.wav")
            with open(path, "wb") as handle:
                handle.write(raw)
            self._voices[reference_sha256] = path
            self._voices.move_to_end(reference_sha256)
            while len(self._voices) > MAX_CACHED_REFERENCES:
                evicted_key, evicted_path = self._voices.popitem(last=False)
                if os.path.exists(evicted_path):
                    os.remove(evicted_path)
                denoised_path = self._denoised.pop(evicted_key, None)
                if denoised_path and os.path.exists(denoised_path):
                    os.remove(denoised_path)
            if prompt_text:
                self._prompt_cache_locked(
                    reference_sha256, "ultimate", format_ultimate_prompt_text(prompt_text), denoise
                )

    def _audio_path_locked(self, reference_sha256: str, denoise: bool) -> str:
        raw_path = self._voices.get(reference_sha256)
        if not raw_path or not os.path.exists(raw_path):
            raise KeyError(reference_sha256)
        self._voices.move_to_end(reference_sha256)
        if not denoise:
            return raw_path
        denoised_path = self._denoised.get(reference_sha256)
        if denoised_path and os.path.exists(denoised_path):
            self._denoised.move_to_end(reference_sha256)
            return denoised_path
        denoiser = getattr(self.model, "denoiser", None)
        if denoiser is None:
            return raw_path
        denoised_path = os.path.join(self._ref_dir, f"{reference_sha256}-denoised.wav")
        denoiser.enhance(raw_path, output_path=denoised_path)
        self._denoised[reference_sha256] = denoised_path
        return denoised_path

    def _prompt_wav_path_locked(self, reference_sha256: str, ref_path: str, denoise: bool) -> str:
        key = (reference_sha256, denoise)
        cached = self._prompts.get(key)
        if cached and os.path.exists(cached):
            self._prompts.move_to_end(key)
            return cached
        suffix = "denoised-prompt" if denoise else "prompt"
        target_path = os.path.join(self._ref_dir, f"{reference_sha256}-{suffix}.wav")
        prompt_path = prepare_continuation_prompt_wav(ref_path, target_path)
        self._prompts[key] = prompt_path
        while len(self._prompts) > MAX_CACHED_REFERENCES:
            _, evicted = self._prompts.popitem(last=False)
            if evicted != ref_path and os.path.exists(evicted):
                os.remove(evicted)
        return prompt_path

    def _prompt_cache_locked(
        self, reference_sha256: str, mode: str, prompt_text: str | None, denoise: bool
    ):
        ref_path = self._audio_path_locked(reference_sha256, denoise)
        prompt_wav_path = (
            self._prompt_wav_path_locked(reference_sha256, ref_path, denoise)
            if mode == "ultimate" and prompt_text
            else None
        )
        tts_model = getattr(self.model, "tts_model", None)
        build_cache = getattr(tts_model, "build_prompt_cache", None)
        gen_cached = getattr(tts_model, "generate_with_prompt_cache", None)
        if build_cache is None or gen_cached is None:
            return ref_path, prompt_wav_path, None
        if "reference_wav_path" not in inspect.signature(build_cache).parameters:
            return ref_path, prompt_wav_path, None
        key = (reference_sha256, mode, prompt_text or "", denoise)
        cached = self._prompt_caches.get(key)
        if cached is not None:
            self._prompt_caches.move_to_end(key)
            return ref_path, prompt_wav_path, cached
        kwargs: dict = {"reference_wav_path": ref_path}
        if mode == "ultimate" and prompt_text:
            kwargs["prompt_wav_path"] = prompt_wav_path or ref_path
            kwargs["prompt_text"] = prompt_text
        cached = build_cache(**kwargs)
        self._prompt_caches[key] = cached
        while len(self._prompt_caches) > MAX_CACHED_REFERENCES:
            self._prompt_caches.popitem(last=False)
        return ref_path, prompt_wav_path, cached

    def synthesize(
        self,
        text: str,
        seed: int,
        reference_sha256: str,
        *,
        mode: str = "v1",
        quality: str = "standard",
        prompt_text: str | None = None,
        denoise: bool = False,
    ) -> bytes:
        clean_text = sanitize_leading_parentheses(text.strip())
        formatted_prompt_text = (
            format_ultimate_prompt_text(prompt_text) if mode == "ultimate" and prompt_text else None
        )
        if mode == "ultimate":
            final_text = clean_text
            cfg_value = CFG_VALUE_V2
        elif mode == "v2":
            final_text = f"({VOICE_DESIGN_PROMPT_V4}) {clean_text}"
            cfg_value = CFG_VALUE_V2
        else:
            final_text = f"({VOICE_DESIGN_PROMPT}) {clean_text}"
            cfg_value = CFG_VALUE
        timesteps = INFERENCE_TIMESTEPS_HQ if quality == "hq" else INFERENCE_TIMESTEPS

        burmese = mode != "v1" and is_burmese_heavy(clean_text)
        extra_kwargs = {
            "retry_badcase": True,
            "retry_badcase_max_times": 3,
            "retry_badcase_ratio_threshold": BURMESE_RATIO_THRESHOLD if burmese else DEFAULT_RATIO_THRESHOLD,
            "max_len": min(4096, max(96, int(len(clean_text) * BURMESE_RATIO_THRESHOLD) + 48))
            if burmese
            else 4096,
        }

        with self._lock:
            ref_path, prompt_wav_path, prompt_cache = self._prompt_cache_locked(
                reference_sha256, mode, formatted_prompt_text, denoise
            )
            if mode == "ultimate" and formatted_prompt_text:
                extra_kwargs["prompt_wav_path"] = prompt_wav_path or ref_path
                extra_kwargs["prompt_text"] = formatted_prompt_text

            wav = None
            last_error: Exception | None = None
            try:
                for attempt in (0, 1):
                    torch.manual_seed(seed if attempt == 0 else (seed + 1) & MAX_SEED)
                    if prompt_cache is not None:
                        gen_cached = self.model.tts_model.generate_with_prompt_cache
                        sig_target = getattr(
                            self.model.tts_model, "_generate_with_prompt_cache", gen_cached
                        )
                        sig = inspect.signature(sig_target).parameters
                        accepts_var_kw = any(
                            p.kind == inspect.Parameter.VAR_KEYWORD for p in sig.values()
                        )
                        call_kwargs = {
                            "target_text": final_text,
                            "prompt_cache": prompt_cache,
                            "cfg_value": cfg_value,
                            "inference_timesteps": timesteps,
                        }
                        for k, v in extra_kwargs.items():
                            if k not in ("prompt_wav_path", "prompt_text") and (
                                accepts_var_kw or k in sig
                            ):
                                call_kwargs[k] = v
                        candidate = extract_numpy_wav(gen_cached(**call_kwargs))
                    else:
                        candidate = extract_numpy_wav(
                            self.model.generate(
                                text=final_text,
                                reference_wav_path=ref_path,
                                cfg_value=cfg_value,
                                inference_timesteps=timesteps,
                                normalize=False,
                                denoise=False,
                                **extra_kwargs,
                            )
                        )
                    try:
                        validate_wav(candidate)
                        wav = candidate
                        break
                    except ValueError as error:
                        last_error = error
            finally:
                if self.device == "mps" and hasattr(torch, "mps"):
                    torch.mps.empty_cache()

        if wav is None:
            raise last_error or ValueError("the model returned unusable audio")

        out = io.BytesIO()
        sf.write(out, wav, SAMPLE_RATE, format="WAV", subtype="PCM_16")
        return out.getvalue()


def create_app(engine: LocalVoxCpm2Engine) -> FastAPI:
    api = FastAPI(title="Next Editor Local VoxCPM2")
    api.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )

    @api.get("/v1/models")
    def list_models():
        return {"data": [{"id": engine.model_id}]}

    @api.post("/v1/voices")
    def register_voice(item: dict):
        try:
            engine.register_voice(
                str(item.get("reference_sha256", "")),
                str(item.get("reference_audio_base64", "")),
                item.get("prompt_text"),
                bool(item.get("denoise", False)),
            )
        except ValueError as error:
            raise HTTPException(status_code=400, detail=str(error)) from error
        return {"ok": True}

    def validate_common(item: dict) -> tuple[int, str, str, str, str | None, bool]:
        seed = item.get("seed")
        if isinstance(seed, bool) or not isinstance(seed, int) or not (0 <= seed <= MAX_SEED):
            raise HTTPException(status_code=400, detail=f"'seed' must be 0..{MAX_SEED}")
        ref = item.get("reference_sha256")
        if not isinstance(ref, str) or not REFERENCE_SHA256_PATTERN.fullmatch(ref):
            raise HTTPException(status_code=400, detail="invalid 'reference_sha256'")
        mode = item.get("mode", "v1")
        if mode not in ALLOWED_MODES:
            raise HTTPException(status_code=400, detail="invalid 'mode'")
        quality = item.get("quality", "standard")
        if quality not in ALLOWED_QUALITIES:
            raise HTTPException(status_code=400, detail="invalid 'quality'")
        prompt_text = item.get("prompt_text")
        if mode == "ultimate":
            if not isinstance(prompt_text, str) or not prompt_text.strip():
                raise HTTPException(status_code=400, detail="'prompt_text' is required")
            prompt_text = re.sub(r"\s+", " ", prompt_text).strip()
            if len(prompt_text) > MAX_PROMPT_TEXT_CHARS:
                raise HTTPException(status_code=400, detail="'prompt_text' is too long")
        return seed, ref, mode, quality, prompt_text, bool(item.get("denoise", False))

    @api.post("/v1/tts")
    def synthesize_one(item: dict):
        text = item.get("text")
        if not isinstance(text, str) or not text.strip() or len(text.strip()) > MAX_TEXT_CHARS:
            raise HTTPException(status_code=400, detail=f"'text' must be 1-{MAX_TEXT_CHARS} chars")
        seed, ref, mode, quality, prompt_text, denoise = validate_common(item)
        try:
            wav = engine.synthesize(
                text,
                seed,
                ref,
                mode=mode,
                quality=quality,
                prompt_text=prompt_text,
                denoise=denoise,
            )
        except KeyError:
            raise HTTPException(status_code=409, detail="reference voice not registered") from None
        except ValueError as error:
            raise HTTPException(status_code=500, detail=str(error)) from error
        return Response(content=wav, media_type="audio/wav")

    @api.post("/v1/tts/batch")
    def synthesize_batch(item: dict):
        raw_texts = item.get("texts")
        if not isinstance(raw_texts, list) or not (1 <= len(raw_texts) <= MAX_BATCH_ITEMS):
            raise HTTPException(status_code=400, detail=f"'texts' must have 1-{MAX_BATCH_ITEMS} items")
        texts: list[str] = []
        for entry in raw_texts:
            if not isinstance(entry, str) or not entry.strip() or len(entry.strip()) > MAX_TEXT_CHARS:
                raise HTTPException(status_code=400, detail="invalid dialog text in 'texts'")
            texts.append(entry.strip())
        seed, ref, mode, quality, prompt_text, denoise = validate_common(item)
        try:
            wavs = [
                engine.synthesize(
                    t,
                    seed,
                    ref,
                    mode=mode,
                    quality=quality,
                    prompt_text=prompt_text,
                    denoise=denoise,
                )
                for t in texts
            ]
        except KeyError:
            raise HTTPException(status_code=409, detail="reference voice not registered") from None
        except ValueError as error:
            raise HTTPException(status_code=500, detail=str(error)) from error
        return JSONResponse(
            {"wavs_base64": [base64.b64encode(wav).decode("ascii") for wav in wavs]}
        )

    return api


def main() -> None:
    host = os.environ.get("VOXCPM2_HOST", "127.0.0.1")
    port = int(os.environ.get("VOXCPM2_PORT", "8082"))
    engine = LocalVoxCpm2Engine()
    print(f"voxcpm2: loaded {engine.model_id} on {engine.device}; listening at http://{host}:{port}")
    uvicorn.run(create_app(engine), host=host, port=port, log_level="warning")


if __name__ == "__main__":
    main()
