# On-device Burmese & 30-language narration with VoxCPM2

[VoxCPM2](https://huggingface.co/openbmb/VoxCPM2) (Apache 2.0) is a 2B-parameter
end-to-end diffusion TTS model that produces 48 kHz mono audio across 30
languages (including Burmese `my-MM`) and supports voice cloning with or without
a reference transcript. The Studio option is `VoxCPM2 (on-device · 30 languages)`.

It needs no account flag, no API key, and no hosted Modal GPU, so it is offered
to everyone. What it needs is a small local Python server running on the same
computer as the browser, started with one command. Nothing goes through the
Cloudflare Worker.

## Request path

1. You start the loopback server (`scripts/voxcpm2.sh`). It listens on
   `http://127.0.0.1:8082` (leaving `8080` for Howard and `8081` for Raj 0.6B)
   and sends permissive CORS headers so a Studio page can call it.
2. The local VoxCPM2 panel checks `GET /v1/models` and reports the loaded device
   and optional LoRA suffix (for example `VoxCPM2-cuda` or `VoxCPM2-mps`).
   Narration cache keys include that model ID.
3. Before the first uncached dialog, the browser registers the 5–20 s 24 kHz
   mono narrator reference (`POST /v1/voices`, keyed by SHA-256). The server
   optionally denoises it once with ZipEnhancer and pre-encodes a reusable
   `build_prompt_cache` entry so AudioVAE V2 encoding runs once per narrator.
4. Uncached dialogs are sent in chunks of up to 8 (`POST /v1/tts/batch`) or
   individually (`POST /v1/tts`, e.g. voice previews and Narration Edit
   single-segment rerolls). The server synthesizes 48 kHz PCM16 mono WAVs with
   the active mode (`v1`, `v2`, or `ultimate`), quality tier (`standard` 10
   steps or `hq` 16 steps), Burmese-aware bad-case retry bounds, and NaN/silence
   validation with 1 deterministic retry.

The narrator recording and lesson text stay on your computer. The panel accepts
only plain-HTTP loopback addresses (`127.0.0.1`, `localhost`, `[::1]`).
Studio spells out [Burmese whole numbers](./modal-voxcpm2-burmese.md#burmese-numbers)
before sending them to the local server and keeps the original digits in captions.

## Start it: one command

```sh
curl -fsSL https://raw.githubusercontent.com/channyeintun/next-editor/main/scripts/voxcpm2.sh | sh
```

Or from a local checkout of this repository:

```sh
sh scripts/voxcpm2.sh
```

The first run creates a Python virtual environment under `~/.voxcpm2/venv`,
installs `voxcpm==2.0.3` and FastAPI/uvicorn, downloads `openbmb/VoxCPM2` at the
pinned revision (`bffb3df5a29440629464e5e839f4d214c8714c3d`), and starts the
server on `http://127.0.0.1:8082`. Later runs start immediately. Keep the
terminal open while narrating and stop with Ctrl-C when finished.

Requires Python 3.10–3.12 (`uv` is used automatically when installed for faster
environment creation).

Settings are environment variables, placed before `sh`:

| Variable            | Default      | Use                                                                      |
| ------------------- | ------------ | ------------------------------------------------------------------------ |
| `VOXCPM2_PORT`      | `8082`       | Loopback port to listen on (`8080` = Howard, `8081` = Raj)               |
| `VOXCPM2_HOME`      | `~/.voxcpm2` | Where the venv, server script, and model weights are kept                |
| `VOXCPM2_DEVICE`    | `auto`       | `auto` (`cuda` → `mps` → `cpu`), `cuda`, `mps`, or `cpu`                 |
| `VOXCPM_MPS_DTYPE`  | auto         | `bfloat16` (auto on 8–16 GB Macs), `float16`, or `float32` (24+ GB Macs) |
| `VOXCPM2_OPTIMIZE`  | `0`          | Set to `1` to enable `torch.compile` on CUDA GPUs                        |
| `VOXCPM2_DENOISER`  | `0`          | Set to `1` to load ZipEnhancer for reference denoising                   |
| `VOXCPM2_LORA_PATH` | none         | Path to a local fine-tuned LoRA checkpoint directory                     |

Example with CUDA compilation and reference denoising enabled:

```sh
VOXCPM2_OPTIMIZE=1 VOXCPM2_DENOISER=1 sh scripts/voxcpm2.sh
```

To remove local VoxCPM2 from your computer, delete `~/.voxcpm2`.

### Hardware notes & why PyTorch (`voxcpm==2.0.3`)

- **NVIDIA CUDA GPU (≥ 10 GB VRAM recommended)**: runs fastest; add
  `VOXCPM2_OPTIMIZE=1` for ~1.5–2× faster generation during multi-lesson passes.
- **Apple Silicon Mac (MPS)**: `voxcpm==2.0.3` defaults to `float32` on MPS
  (~9.8 GB weights alone), which fits on 24+ GB Macs but exceeds the ~9.1 GB MPS
  cap on 8 GB Macs (and crowds 16 GB Macs). `voxcpm2_server.py` automatically
  sets `VOXCPM_MPS_DTYPE=bfloat16` (~5 GB) on Macs with ≤ 16 GB unified memory,
  flushes MPS scratch memory after each dialog, and falls back to CPU if MPS
  still runs out of memory. Override with `VOXCPM_MPS_DTYPE=float16`,
  `VOXCPM_MPS_DTYPE=float32`, or `VOXCPM2_DEVICE=cpu`. On an 8 GB Mac, keep
  other memory-heavy apps closed while generating (or use Howard 0.6B locally /
  Colab / Modal for large batches).
- **Why not `VoxCPM.cpp` or `MLX-Audio`?** As of `voxcpm==2.0.3`, neither
  `VoxCPM.cpp` nor `mlx-audio` supports the VoxCPM2 architecture (both cover
  VoxCPM 1.0 / 1.5 only). Running official PyTorch `voxcpm==2.0.3` preserves
  full parity with Modal and Colab (including 48 kHz AudioVAE V2, Ultimate
  Cloning, LoRA adapters, and all 30 languages).

## Use it in Studio

1. Import a LessonScript in Burmese (`locale: my-MM`) or any of the 30 VoxCPM2
   languages.
2. Choose `VoxCPM2 (on-device · 30 languages)` and press **Check**. The panel
   shows `Local VoxCPM2 is running: VoxCPM2-mps` (or `VoxCPM2-cuda`).
3. Record or upload 5–20 seconds of clear narrator speech. For **Ultimate
   Cloning**, enter its exact transcript or click **Transcribe with TinyASR**.
   You can also choose Raj 0.6B if you have its local server running.
4. Pick your mode (`v1`, `v2`, or `ultimate`), quality tier (`standard` or
   `hq`), and optional reference denoising in **VoxCPM2 settings**, then render.

Like Howard, local VoxCPM2 is free and seedable: you can pair it with optional
[audio verification with TinyASR or Raj](./audio-verification-raj.md)
to automatically detect dropped or mangled Burmese words and reroll takes with
deterministic retry seeds at zero GPU cost.
