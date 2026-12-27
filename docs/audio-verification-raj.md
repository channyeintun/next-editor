# Optional audio verification with TinyASR or Raj

Studio and Narration Edit can compare synthesized audio with the script. **Verify audio**
starts off. Turn it on to use **TinyASR** in your browser, or select **Raj 0.6B** to
use a local server. The editor remembers this choice. Existing verification opt-ins stay
enabled with TinyASR as the new default.

## TinyASR in the browser

The [WebAssembly runtime](https://github.com/dkaraush/tinyasr) and
[language packs](https://huggingface.co/TelegramMessenger/TinyASR) run in a worker.
The first check downloads a pack of about 30–40 MB and the speech detector.
Studio chooses the script locale. Narration Edit uses the provider language or the
active caption language for multilingual VoxCPM2. The worker checks each take at
16 kHz and reuses the loaded model between checks. No Raj server is needed.
If a language has no TinyASR pack, turn off verification to continue with that voice.

Reference transcription is independent of verification. For VoxCPM2 Ultimate Cloning,
select a saved voice and click **Transcribe with TinyASR**. Use Auto, select English or
Burmese for a short clip, or choose Raj. Review the saved transcript before rendering.

## Raj on this computer

[Raj 0.6B](https://huggingface.co/spaces/aungzaythant/Raj-0.6B)
(`aungzaythant/Raj-0.6B`, Apache 2.0) recognizes Burmese and English. Choose
**Raj 0.6B** and enable **Verify audio** to show the server address and **Check Raj**.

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

1. Studio loads TinyASR or checks the Raj server before buying an uncached take.
   For Raj, the server must have the audio projector loaded. The editor splits
   audio into 16 kHz PCM16 WAV clips of up to 18 seconds and sends them to the
   loopback server's `/v1/chat/completions` endpoint.
2. The editor compares the transcript with both the spoken and display versions of
   the script, ignoring punctuation, whitespace, case and Burmese versus ASCII digits.
   A mismatch means over 35% character error with a four-edit allowance, or no
   recognized speech for four or more expected characters.
3. Howard retries individual chunks. Pocket-TTS and local VoxCPM2 retry dialogs.
   Each allows up to three seeds. Paid VoxCPM2 and AthanLab takes are checked once.
   Remaining mismatches appear as warnings with the error rate and recognized words.
4. Changing the verifier preserves synthesized audio cache keys. The editor rechecks
   cached takes when the verifier stamp changes, including a change of TinyASR
   revision or language. It keeps paid takes even when they fail verification.
