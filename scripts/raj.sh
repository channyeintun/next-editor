#!/bin/sh
# Raj 0.6B, Burmese speech-to-text, on this computer in one command:
#
#   curl -fsSL https://raw.githubusercontent.com/channyeintun/next-editor/main/scripts/raj.sh | sh
#
# The first run downloads the model and builds its server (llama.cpp's
# llama-server); later runs start the server at once. Studio's optional
# "Verify audio with Raj 0.6B" check calls it on http://127.0.0.1:8081.
# Guide: docs/audio-verification-raj.md
#
# Settings, as environment variables:
#   RAJ_PORT         the port to listen on (default 8081)
#   RAJ_HOME         where the files are kept (default ~/.raj)
#   RAJ_CMAKE_FLAGS  extra build flags, such as -DGGML_CUDA=ON or -DGGML_VULKAN=ON

set -eu

RAJ_HOME=${RAJ_HOME:-"$HOME/.raj"}
RAJ_PORT=${RAJ_PORT:-8081}
RAJ_CMAKE_FLAGS=${RAJ_CMAKE_FLAGS:-}

# The model files pinned by https://huggingface.co/spaces/aungzaythant/Raj-0.6B (model.json).
MODEL_URL="https://huggingface.co/aungzaythant/Raj-0.6B/resolve/0cfeee59d7d9145aef1669d3691145dd39418d29/gguf"
MODEL_FILE="Raj-0.6B-Q8_0.gguf"
MODEL_SHA256="eb8b09623dcd0e6d135c7f119e8504b66edbeeacd5f961c014ac76974fc3b70a"
MMPROJ_FILE="mmproj-Raj-0.6B-Q8_0.gguf"
MMPROJ_SHA256="a940a9645e849d1456c0c6e6297e902907794d8422014759f3d28593904fcab9"

# The llama.cpp revision pinned by the Raj 0.6B Space and GGUF release.json.
RUNTIME_URL="https://github.com/ggml-org/llama.cpp.git"
RUNTIME_REV="fb34fc262c1b43f1832c7472429fb2247d650493"

say() {
  printf 'raj: %s\n' "$*"
}

fail() {
  printf 'raj: %s\n' "$*" >&2
  exit 1
}

need() {
  command -v "$1" >/dev/null 2>&1 || fail "\"$1\" is needed and was not found. $2"
}

sha256_of() {
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$1" | cut -d ' ' -f 1
  else
    sha256sum "$1" | cut -d ' ' -f 1
  fi
}

# Download one model file unless a verified copy is here. A download that was
# cut off is taken up where it stopped.
fetch_model() {
  file=$1
  expected=$2
  target="$RAJ_HOME/models/$file"
  if [ -f "$target" ]; then
    return 0
  fi
  if [ -f "$target.part" ] && [ "$(sha256_of "$target.part")" = "$expected" ]; then
    mv "$target.part" "$target"
    return 0
  fi
  say "downloading $file"
  curl -fL --retry 5 --retry-delay 2 -C - -o "$target.part" "$MODEL_URL/$file"
  actual=$(sha256_of "$target.part")
  if [ "$actual" != "$expected" ]; then
    rm -f "$target.part"
    fail "$file did not arrive whole (its SHA-256 is wrong). Run the command again."
  fi
  mv "$target.part" "$target"
}

# Build llama-server at the pinned revision unless that build is here.
build_server() {
  source_dir="$RAJ_HOME/llama.cpp"
  server="$source_dir/build/bin/llama-server"
  stamp="$source_dir/build/raj-build"
  wanted="$RUNTIME_REV no-ui $RAJ_CMAKE_FLAGS"
  if [ -x "$server" ] && [ "$(cat "$stamp" 2>/dev/null || true)" = "$wanted" ]; then
    return 0
  fi

  if [ "$(uname -s)" = "Darwin" ]; then
    hint="Install Xcode's tools with: xcode-select --install"
    cmake_hint="Install it with: brew install cmake"
  else
    hint="On Debian or Ubuntu: sudo apt install git build-essential"
    cmake_hint="On Debian or Ubuntu: sudo apt install cmake"
  fi
  need git "$hint"
  need c++ "$hint"
  need cmake "$cmake_hint"

  say "building llama-server (a few minutes, once)"
  if [ ! -d "$source_dir/.git" ]; then
    git init -q "$source_dir"
    git -C "$source_dir" remote add origin "$RUNTIME_URL"
  fi
  git -C "$source_dir" fetch -q --depth 1 origin "$RUNTIME_REV" 2>/dev/null ||
    git -C "$source_dir" fetch -q origin
  git -C "$source_dir" checkout -q --detach "$RUNTIME_REV"

  # Apple silicon runs the model on the GPU (Metal). Elsewhere the plain build
  # runs on the CPU; RAJ_CMAKE_FLAGS turns on a GPU backend.
  platform_flags=""
  if [ "$(uname -s)" = "Darwin" ]; then
    platform_flags="-DGGML_METAL=ON -DGGML_BLAS=ON"
  fi
  # Drop any previously downloaded WebUI assets: we run with --no-webui, and
  # newer llama-ui bucket bundles fail ui-assets.cmake's legacy asset check.
  rm -rf "$source_dir/build/tools/ui/dist" "$source_dir/build/tools/ui/.ui-stamp"

  # The flags are split into words on purpose.
  # shellcheck disable=SC2086
  cmake -S "$source_dir" -B "$source_dir/build" -DCMAKE_BUILD_TYPE=Release \
    -DBUILD_SHARED_LIBS=OFF -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_TOOLS=ON \
    -DLLAMA_BUILD_SERVER=ON -DLLAMA_OPENSSL=OFF \
    -DLLAMA_BUILD_UI=OFF -DLLAMA_USE_PREBUILT_UI=OFF \
    $platform_flags $RAJ_CMAKE_FLAGS >"$RAJ_HOME/build.log" 2>&1 ||
    fail "the build could not be set up. See $RAJ_HOME/build.log"
  cmake --build "$source_dir/build" --target llama-server -j 4 >>"$RAJ_HOME/build.log" 2>&1 ||
    fail "the build failed. See $RAJ_HOME/build.log"
  printf '%s\n' "$wanted" >"$stamp"
}

need curl "It is part of macOS and of most Linux systems."
mkdir -p "$RAJ_HOME/models"

# A server already on this port is left alone.
if curl -fsS -m 2 "http://127.0.0.1:$RAJ_PORT/v1/models" >/dev/null 2>&1; then
  say "a server already answers on http://127.0.0.1:$RAJ_PORT. Nothing to start."
  exit 0
fi

fetch_model "$MODEL_FILE" "$MODEL_SHA256"
fetch_model "$MMPROJ_FILE" "$MMPROJ_SHA256"
build_server

say "serving $MODEL_FILE on http://127.0.0.1:$RAJ_PORT"
say "keep this window open while narration is verified. Ctrl-C stops it."
exec "$RAJ_HOME/llama.cpp/build/bin/llama-server" \
  -m "$RAJ_HOME/models/$MODEL_FILE" \
  --mmproj "$RAJ_HOME/models/$MMPROJ_FILE" \
  --alias "$MODEL_FILE" \
  --host 127.0.0.1 --port "$RAJ_PORT" \
  --cors-origins "*" \
  -c 4096 -np 1 --no-webui
