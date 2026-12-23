#!/bin/sh
# VoxCPM2 (48 kHz, 30 languages) on this computer in one command:
#
#   curl -fsSL https://raw.githubusercontent.com/channyeintun/next-editor/main/scripts/voxcpm2.sh | sh
#
# The first run creates a Python venv under ~/.voxcpm2, installs voxcpm==2.0.3,
# downloads openbmb/VoxCPM2 at the pinned revision, and starts the loopback
# server on http://127.0.0.1:8082 (CUDA -> Apple Silicon MPS -> CPU).
# Guide: docs/local-voxcpm2.md
#
# Settings, as environment variables:
#   VOXCPM2_PORT       port to listen on (default 8082; 8080=Howard, 8081=Raj)
#   VOXCPM2_HOME       where venv and model weights are kept (default ~/.voxcpm2)
#   VOXCPM2_DEVICE     auto (default), cuda, mps, or cpu
#   VOXCPM_MPS_DTYPE   bfloat16, float16, or float32 on Apple Silicon MPS
#                      (auto-defaults to bfloat16 on 8–16 GB Macs to avoid OOM)
#   VOXCPM2_OPTIMIZE   1 to enable torch.compile on CUDA (default 0)
#   VOXCPM2_DENOISER   1 to load ZipEnhancer reference denoiser (default 0)
#   VOXCPM2_LORA_PATH  optional path to a fine-tuned LoRA checkpoint directory

set -eu

VOXCPM2_HOME=${VOXCPM2_HOME:-"$HOME/.voxcpm2"}
VOXCPM2_PORT=${VOXCPM2_PORT:-8082}
VOXCPM2_DEVICE=${VOXCPM2_DEVICE:-auto}
VOXCPM2_OPTIMIZE=${VOXCPM2_OPTIMIZE:-0}
VOXCPM2_DENOISER=${VOXCPM2_DENOISER:-0}
VOXCPM2_LORA_PATH=${VOXCPM2_LORA_PATH:-}

VOXCPM_VERSION="2.0.3"
MODEL_ID="openbmb/VoxCPM2"
MODEL_REVISION="bffb3df5a29440629464e5e839f4d214c8714c3d"
SERVER_RAW_URL="https://raw.githubusercontent.com/channyeintun/next-editor/main/scripts/voxcpm2_server.py"

say() {
  printf 'voxcpm2: %s\n' "$*"
}

fail() {
  printf 'voxcpm2: %s\n' "$*" >&2
  exit 1
}

need() {
  command -v "$1" >/dev/null 2>&1 || fail "\"$1\" is needed and was not found. $2"
}

need curl "It is part of macOS and of most Linux systems."
need python3 "Install Python 3.10–3.12 first (e.g. brew install python@3.11)."

mkdir -p "$VOXCPM2_HOME"

if curl -fsS -m 2 "http://127.0.0.1:$VOXCPM2_PORT/v1/models" >/dev/null 2>&1; then
  say "a server already answers on http://127.0.0.1:$VOXCPM2_PORT. Nothing to start."
  exit 0
fi

VENV="$VOXCPM2_HOME/venv"
# PyTorch 2.16 removed torch.jit.script, which voxcpm==2.0.3's AudioVAE still
# imports at module load time; pin torch/torchaudio below 2.16.
TORCH_PIN="torch>=2.5.0,<2.16"
TORCHAUDIO_PIN="torchaudio>=2.5.0,<2.16"
STAMP="$VENV/voxcpm-$VOXCPM_VERSION-torch-lt2.16"
if [ ! -f "$STAMP" ]; then
  say "setting up Python virtual environment ($VENV)"
  if command -v uv >/dev/null 2>&1; then
    if [ ! -x "$VENV/bin/python" ]; then
      uv venv --quiet "$VENV"
    fi
    uv pip install --python "$VENV/bin/python" --quiet \
      "$TORCH_PIN" "$TORCHAUDIO_PIN" \
      "voxcpm==$VOXCPM_VERSION" "fastapi[standard]==0.116.1" "uvicorn>=0.30" "soundfile"
  else
    if [ ! -x "$VENV/bin/python" ]; then
      python3 -m venv "$VENV"
      "$VENV/bin/pip" install --quiet --upgrade pip
    fi
    "$VENV/bin/pip" install --quiet \
      "$TORCH_PIN" "$TORCHAUDIO_PIN" \
      "voxcpm==$VOXCPM_VERSION" "fastapi[standard]==0.116.1" "uvicorn>=0.30" "soundfile"
  fi
  printf '%s\n' "$VOXCPM_VERSION" >"$STAMP"
fi

MODEL_DIR="$VOXCPM2_HOME/models/VoxCPM2-$MODEL_REVISION"
if [ ! -f "$MODEL_DIR/config.json" ]; then
  say "downloading $MODEL_ID ($MODEL_REVISION) into $MODEL_DIR"
  "$VENV/bin/python" -c "from huggingface_hub import snapshot_download; snapshot_download(repo_id='$MODEL_ID', revision='$MODEL_REVISION', local_dir='$MODEL_DIR')"
fi

SERVER_SCRIPT="$VOXCPM2_HOME/voxcpm2_server.py"
SCRIPT_DIR=$(CDPATH='' cd -- "$(dirname -- "$0")" 2>/dev/null && pwd || true)
if [ -n "$SCRIPT_DIR" ] && [ -f "$SCRIPT_DIR/voxcpm2_server.py" ]; then
  cp "$SCRIPT_DIR/voxcpm2_server.py" "$SERVER_SCRIPT"
else
  say "fetching voxcpm2_server.py"
  curl -fsSL "$SERVER_RAW_URL" -o "$SERVER_SCRIPT"
fi

export VOXCPM2_HOST="127.0.0.1"
export VOXCPM2_PORT
export VOXCPM2_MODEL_DIR="$MODEL_DIR"
export VOXCPM2_DEVICE
if [ -n "${VOXCPM_MPS_DTYPE:-}" ]; then
  export VOXCPM_MPS_DTYPE
fi
export VOXCPM2_OPTIMIZE
export VOXCPM2_DENOISER
export VOXCPM2_LORA_PATH

say "starting local VoxCPM2 server on http://127.0.0.1:$VOXCPM2_PORT (device=$VOXCPM2_DEVICE)"
say "keep this window open while narration is made. Ctrl-C stops it."
exec "$VENV/bin/python" "$SERVER_SCRIPT"
