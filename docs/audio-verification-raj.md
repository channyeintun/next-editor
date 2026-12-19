# Optional audio verification with Raj 0.6B

[Raj 0.6B](https://huggingface.co/spaces/aungzaythant/Raj-0.6B)
(`aungzaythant/Raj-0.6B`, Apache 2.0) is a Burmese + English speech-to-text
fine-tune of Qwen3-ASR-0.6B. In Next Editor Studio and Narration Edit, it can
optionally transcribe synthesized narration locally and compare what the voice
actually said against the lesson script.

Verification is **off by default** and works across **every narration
provider** — English (`Pocket-TTS`) and Burmese (`Howard`, `VoxCPM2`,
`AthanLab`). Nothing contacts Raj unless you check **Verify audio with Raj 0.6B
— optional**.

## Why it runs on this computer

The public Hugging Face Space rejects cross-origin browser requests and puts
every visitor behind one server lock, so verification runs locally through
llama.cpp's `llama-server` on `http://127.0.0.1:8081` (leaving Howard's default
port `8080` free). Only plain-HTTP loopback addresses (`127.0.0.1`,
`localhost`, `[::1]`) are accepted, so audio stays on your computer.

## Start Raj: one command

```sh
curl -fsSL https://raw.githubusercontent.com/channyeintun/next-editor/main/scripts/raj.sh | sh
```

The first run downloads `Raj-0.6B-Q8_0.gguf` (~639 MB) and its audio projector
`mmproj-Raj-0.6B-Q8_0.gguf` (~208 MB, ~847 MB total), verifies both SHA-256
checksums, builds `llama-server` at the revision pinned by the Raj Space
(`fb34fc262c1b43f1832c7472429fb2247d650493`), and starts it on
`http://127.0.0.1:8081`. Later runs start the server immediately.

Settings are environment variables, placed before `sh`:

| Variable          | Default  | Use                                                 |
| ----------------- | -------- | --------------------------------------------------- |
| `RAJ_PORT`        | `8081`   | another port to listen on                           |
| `RAJ_HOME`        | `~/.raj` | where the model and the build are kept              |
| `RAJ_CMAKE_FLAGS` | none     | a GPU build: `-DGGML_CUDA=ON` or `-DGGML_VULKAN=ON` |

To remove Raj from the computer, delete `~/.raj`.

### By hand

```sh
pip install -U huggingface_hub
hf download aungzaythant/Raj-0.6B \
  gguf/Raj-0.6B-Q8_0.gguf gguf/mmproj-Raj-0.6B-Q8_0.gguf \
  --local-dir raj

git clone https://github.com/ggml-org/llama.cpp.git
git -C llama.cpp checkout fb34fc262c1b43f1832c7472429fb2247d650493
cmake -S llama.cpp -B llama.cpp/build -DCMAKE_BUILD_TYPE=Release \
  -DBUILD_SHARED_LIBS=OFF -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_TOOLS=ON \
  -DLLAMA_BUILD_SERVER=ON -DLLAMA_OPENSSL=OFF \
  -DLLAMA_BUILD_UI=OFF -DLLAMA_USE_PREBUILT_UI=OFF \
  -DGGML_METAL=ON -DGGML_BLAS=ON
cmake --build llama.cpp/build --target llama-server -j 4

llama.cpp/build/bin/llama-server \
  -m raj/gguf/Raj-0.6B-Q8_0.gguf \
  --mmproj raj/gguf/mmproj-Raj-0.6B-Q8_0.gguf \
  --alias Raj-0.6B-Q8_0.gguf \
  --host 127.0.0.1 --port 8081 \
  --cors-origins "*" \
  -c 4096 -np 1 --no-webui
```

## How verification works across providers

1. **Pre-flight check**: Before synthesizing or verifying audio, Studio checks
   `GET /v1/models` on the Raj server and confirms that `--mmproj` multimodal
   audio input is loaded. For paid providers, this runs _before_ buying a take.
2. **Audio preprocessing**: Each candidate audio buffer is resampled to 16 kHz
   mono PCM16 WAV (split at the quietest 100 ms boundary in `[15 s, 18 s]` if
   over 18 s) and sent to `POST /v1/chat/completions` (`temperature: 0`,
   `seed: 42`, `cache_prompt: false`).
3. **Transcript comparison**: Raj's transcript (after `<asr_text>`) is compared
   to the dialog text after NFC normalization, lowercasing, folding Burmese
   digits (`၀–၉`) to ASCII (`0–9`), and stripping whitespace and punctuation.
   Both the lexicon-respelled speech text and the pre-lexicon display text are
   checked so pronunciation respellings (such as `struct` → `struckt` or
   `Vite` → `veet`) never cause false mismatches.
4. **Provider-aware retry & cost protection**:
   - **Howard (on-device, free)**: verifies each chunk independently and
     retries mismatched chunks up to 3 deterministic seeds (`seed`, `seed + 1`,
     `seed + 2`) before joining.
   - **Pocket-TTS (in-page, free)**: verifies each dialog and retries up to 3
     deterministic seeds (`seed`, `seed + 1`, `seed + 2`) on mismatch.
   - **VoxCPM2 (Modal, paid) & AthanLab (paid API)**: synthesizes **once** and
     verifies locally with Raj — never re-buying takes automatically.
5. **Zero cache invalidation**: Turning verification on or off never changes a
   dialog's cache key (`ttsRequestHash`). Already-cached takes (including paid
   ones) are verified locally with Raj once, stamped in cache metadata
   (`X-Studio-Tts-Verified-By`), and skipped on later renders. If an unverified
   cached take from a free local voice fails Raj, it is re-synthesized with
   retries; if a paid cached take fails, it is kept and flagged with a warning.
6. **Warnings**: Any dialog (in `/studio` build warnings) or regenerated
   segment (in `/narration-edit`) that still exceeds `35%` CER (with a 4-edit
   floor, or an empty transcript on text of 4+ characters) displays a warning
   with the CER and what Raj heard so you can listen and reword or re-roll.
