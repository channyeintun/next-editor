# Private Burmese & Multilingual narration with VoxCPM2 on Modal

This integration keeps English Studio narration on the existing in-browser
Pocket-TTS path while adding VoxCPM2 (48 kHz, 30 languages including Burmese
`my-MM`) in a private Modal workspace. It is available when the signed-in user
has the `studio.burmese-voxcpm2` D1 feature flag.

Two zero-billing alternatives use the exact same VoxCPM2 modes and take hashes:

- **Google Colab batch**: export the requests from Studio, synthesize them as a
  batch in Colab, and import the FLAC zips back into Studio. See
  [colab-voxcpm2-burmese.md](./colab-voxcpm2-burmese.md).
- **On-device local server**: run VoxCPM2 directly on your own CUDA GPU or
  Apple Silicon Mac (`http://127.0.0.1:8082`) with no Modal billing or cold
  starts. See [local-voxcpm2.md](./local-voxcpm2.md).

## Request path

1. `GET /api/studio/capabilities` checks the session, D1 flag, and Modal
   configuration. The Studio shows `VoxCPM2 (Modal · 30 languages)` only when
   all are present.
2. The user records or uploads 5–20 seconds of the narrator (and optionally
   saves or auto-transcribes its exact transcript with TinyASR or Raj for
   Ultimate Cloning). The Director applies the pronunciation lexicon before
   looking up a take. For uncached dialogs, TypeScript unwraps leading
   parentheses so VoxCPM2 speaks the words inside them. The Studio Director
   sends up to 8 uncached dialogs per request to
   `POST /api/studio/tts/voxcpm2/batch` (falling back to single-dialog
   `POST /api/studio/tts/voxcpm2` on `404` when an older Worker is deployed).
3. The Worker rechecks the session and D1 flag, validates optional synthesis
   settings against strict allowlists (`mode`: `v1`/`v2`/`ultimate`, `quality`:
   `standard`/`hq`, `denoise`: boolean, `promptText` for `ultimate`, `loraId`),
   and accepts only mono 24 kHz PCM16 reference audio within the 5–20 s bound.
   With Modal proxy-auth headers it submits a job to the private Modal `jobs`
   app (`POST /jobs` or `POST /jobs/batch`), which validates on a CPU container
   and spawns the GPU synthesis, then polls (`GET /jobs/{id}`) until ready.
4. The GPU worker reuses a pre-encoded `build_prompt_cache` entry per reference
   clip (optionally denoised once with pre-baked ZipEnhancer), synthesizes with
   Burmese-aware bad-case bounds on `v2`/`ultimate`, checks each output for
   NaN/silence/abnormally short audio (with 1 deterministic retry at
   `(seed + 1) & 0x7fffffff`), and returns 48 kHz PCM16 mono WAV audio.
5. The browser keeps using the existing dialog cache, scheduler, stitcher,
   captions, and render pipeline.

### Burmese numbers

Write whole numbers with ASCII or Myanmar digits in Burmese narration. Studio
and Narration Edit keep those digits in captions and spell them out for VoxCPM2
across all cloning modes, including local synthesis and Colab exports.
`1385` becomes `တထောင့်သုံးရာရှစ်ဆယ့်ငါး`. Exactly `1,000,000` is `တသန်း`.
Above that, Studio counts whole သိန်း and reads any remainder, so `၂,၃၀၀,၀၀၀`
becomes `နှစ်ဆယ့်သုံးသိန်း`. Decimals, zero-padded strings and identifiers
such as `v1.2` retain their original spelling.

No voice tag is needed. The [VoxCPM usage guide](https://voxcpm.readthedocs.io/en/latest/usage_guide.html)
documents phoneme input for Chinese and English. The [built-in normalizer](https://github.com/OpenBMB/VoxCPM/blob/main/src/voxcpm/utils/text_normalize.py)
chooses between those same two languages. We keep `normalize=False` and apply
the [Burmese number rules](../src/studio/tts/burmeseNumbers.ts) to the speech
text before hashing it. Only dialogs whose spoken text changes need new takes.

### Why a job, not one request

The first dialog of a render (or of a workflow's narration pass) usually meets
a cold L4 container: about 10 s to boot, 23 s to load the model, and 27 s of
first-inference warm-up before the first generation step, plus however long
Modal waits for a free GPU. Cloudflare
ends a Worker subrequest that has sent no response within its proxy read
timeout (125 s; not configurable below Enterprise) with HTTP 524, and a render
failed that way on 2026-10-05 when a single request was held open across all
of it. Now each poll waits at most 20 s on the Modal side, so no subrequest
comes near that timeout.

The browser request itself stays open while the Worker polls (Workers have no
duration limit while the client is connected). The Worker gives up after
280 s, which leaves about 160 s for a GPU queue on top of the slowest cold start
and dialog seen, cancels the job so the single GPU is free for the next dialog,
and answers 504; "Render again" resumes from the dialog cache. It sends at most
49 subrequests per dialog (up to three submits, up to 45 polls, one cancel),
under the Workers Free limit of 50. A failed poll (a dropped connection, a
502/503/504 or Cloudflare 520–524 between the Worker and Modal, or the jobs
app's own 503 when it briefly cannot reach Modal's API) is polled again; three
in a row end the wait. Whenever the Worker stops waiting without audio, it
cancels the job.

### The reference travels by hash

Every dialog of a render uses the same reference recording, about 1 MB as
base64. Sending it with each of a lesson's ~100 jobs failed on 2026-10-24: the
upload from Cloudflare to Modal stalled, the jobs app's 60 s limit cancelled
`POST /jobs` (or the connection reset, a 520), and the render stopped. Now the
Worker names the recording by the SHA-256 of its base64 text
(`reference_sha256`) and the jobs app keeps the decoded WAV in the Modal Dict
`next-editor-voxcpm2-references`. When the Dict does not have it yet (the first
dialog, or after 7 days without use) the jobs app answers 409 and the Worker
sends the job again with the audio. A submit that fails before any job exists
(a dropped connection, a 500 for a body that never arrived whole, 502–504, or
Cloudflare 520–524) is sent again after 2 s, three submits at most. The jobs
app still accepts the old audio-in-every-job request, so the Worker and Modal
can be deployed in either order.
A dropped browser connection ("Failed to fetch", no response) is retried twice
for that dialog; an error response from the Worker is not.

The selected sample stays in browser IndexedDB between runs. It is sent with
each uncached Burmese dialog as the input of that dialog's job, and used as
VoxCPM2's `reference_wav_path`. The Worker does not keep or log it. Modal
uploads each job's input, sample included, to its object storage (every
spawned input over 8 KiB goes there) and keeps each job's result for 7 days so
a poll can collect it; the function logs neither the text nor the sample. Reusing the recording fixes the speaker
identity; the server-pinned `burmese-educator-v3` prompt fixes delivery.

The prompt texts live only in `integrations/modal/voxcpm2_tts.py` (mirrored into
the Colab notebook by `scripts/build-voxcpm2-colab-notebook.ts`) and are never
sent by the client. `voiceDesignId` and the optional mode/quality/denoise/LoRA
fields in `src/studio/tts/profiles.ts` carry the active configuration into the
per-dialog TTS request hash:

| Mode                                 | Voice design / conditioning                                                     | CFG   | Bad-case ratio                        | Cache compatibility                                  |
| ------------------------------------ | ------------------------------------------------------------------------------- | ----- | ------------------------------------- | ---------------------------------------------------- |
| `v1` (Classic Controllable, default) | `burmese-educator-v3` + `reference_wav_path`                                    | `2.0` | default (`6.0`)                       | Existing hashes for unchanged speech text            |
| `v2` (Refined Controllable)          | Concise positive `burmese-educator-v4` + `reference_wav_path`                   | `2.4` | `2.5` + dynamic `max_len` for Burmese | Separate hash (new mode)                             |
| `ultimate` (Ultimate Cloning)        | `reference_wav_path` + `prompt_wav_path` + exact `prompt_text` (no `(...)` tag) | `2.4` | `2.5` + dynamic `max_len` for Burmese | Separate hash (includes `referenceTranscriptSha256`) |

Quality tiers select `inference_timesteps`: `standard` uses `10` (default) and
`hq` (High Detail) uses `16`. Optional **Denoise reference** runs ZipEnhancer
once per reference clip and caches the cleaned audio on the worker.

UI visibility is not authorization. Calling the synthesis endpoints directly
without the D1 flag returns `403`, and the Modal credentials never reach the
browser.

## 1. Deploy VoxCPM2 in your Modal workspace

The deployment pins:

- `voxcpm==2.0.3`
- `openbmb/VoxCPM2` revision
  `bffb3df5a29440629464e5e839f4d214c8714c3d`
- ZipEnhancer weights pre-baked into the image so optional reference denoising
  needs no runtime download
- 48 kHz PCM16 WAV output across all three modes (`v1`, `v2`, `ultimate`) and
  both quality tiers (`standard` = 10 steps, `hq` = 16 steps)
- Pre-encoded `build_prompt_cache` / `generate_with_prompt_cache` LRU cache per
  reference clip so AudioVAE V2 encoding runs once per narrator instead of once
  per dialog
- Multi-dialog batching via `POST /jobs/batch` (`generate_batch`, up to 8
  dialogs per Modal job) to amortize container RPC and polling overhead
- Eager CUDA inference by default so cold starts stay well inside the Worker's
  280 s job wait. Optional deploy-time toggles: `VOXCPM2_OPTIMIZE=1` enables
  `torch.compile` backed by the persistent `next-editor-voxcpm2-compile-cache`
  Modal Volume mounted at `/cache/torch` (`TORCHINDUCTOR_CACHE_DIR` /
  `TRITON_CACHE_DIR`), `VOXCPM2_GPU_SNAPSHOT=1` enables experimental GPU memory
  snapshots (`enable_memory_snapshot=True`,
  `experimental_options={"enable_gpu_snapshot": True}`, `@modal.enter(snap=True)`),
  and `VOXCPM2_ENGINE=nanovllm` opts into the NanoVLLM-VoxCPM inference backend
- Shared `next-editor-voxcpm2-loras` Modal Volume mounted at `/loras` for
  optional fine-tuned LoRA adapters (`lora_id`)
- one GPU container maximum: an L4, or an A10G or L40S when Modal has no free L4
  (a ranked fallback list; on 2026-10-25 no L4 was free for ten minutes and a
  lesson's first dialog outlasted the Worker's 280 s wait while still queued)
- scaling to zero after 2 idle minutes. An idle container is billed like a
  working one, so it only bridges the gap between two jobs of one run. A Studio
  workflow narrates all of its lessons in one pass before it records the first
  ("Narrate every lesson first", on by default), so the GPU starts once per
  workflow and is not kept warm through the recordings. It starts again when
  the pass stops at a lesson it cannot narrate, and once per lesson when
  nothing is narrated ahead: the pass is off (the box unchecked, or a workflow
  stored before the setting), or the browser cannot keep narration for the
  renders
- a separate CPU `jobs` web app (FastAPI only) that validates, spawns, polls,
  and cancels single and batch synthesis jobs, so a malformed request never
  starts a GPU container

Authenticate the Modal CLI, then deploy from the repository root:

```sh
python -m pip install modal
modal setup
modal deploy integrations/modal/voxcpm2_tts.py
```

Copy the `jobs` web function URL printed by `modal deploy` (it ends in
`--next-editor-voxcpm2-jobs.modal.run`). It must be an HTTPS `*.modal.run` URL
with no path.

Create a proxy token for the Modal workspace:

```sh
modal workspace proxy-tokens create
```

Save the printed `wk-...` token ID and one-time `ws-...` secret. If Modal RBAC
is enabled, allow that token in the environment containing the deployment:

```sh
modal workspace proxy-tokens allow wk-REPLACE_ME main
```

Modal rejects bad proxy credentials before starting any container.

Until the jobs flow is confirmed in production, the GPU class also keeps the
old synchronous `synthesize` endpoint, so a Worker rolled back to a version
that reads `VOXCPM2_MODAL_ENDPOINT` still works. Remove both together.

## 2. Configure the Cloudflare Worker

Store all three values as Worker secrets together. For first deployment, include
them in the [production secrets file](./cloudflare-deploy-guide.md#4-prepare-production-secrets).
For a running Worker, use the bulk update in step 3 below.

Use the `jobs` URL for `VOXCPM2_MODAL_JOBS_URL`, the `wk-...` value
for `MODAL_PROXY_TOKEN_ID`, and the `ws-...` value for
`MODAL_PROXY_TOKEN_SECRET`.

For local development, put the same names in `infra/.dev.vars`, which is
gitignored, and run both servers with `bun run dev:all`.

### Switch Modal workspaces

Changing the active Modal profile only changes the CLI. The production Worker
continues using its existing URL and proxy credentials until its secrets are
updated. A workspace switch does not require changing the D1 feature flag.

1. Select the destination profile and verify its workspace and deployment:

   ```sh
   modal profile list
   modal profile activate sre-course
   modal profile current
   modal app list --json
   modal app history next-editor-voxcpm2 --json
   ```

   Replace `sre-course` with the destination profile when switching elsewhere.
   Check the app's deployment history against the intended code revision; an
   existing deployment is not necessarily current. If needed, deploy the
   intended revision using the command in section 1. Make sure the CLI's
   environment is the one containing the deployment.

2. Obtain the destination's `jobs` URL from its Modal deployment. For
   `sre-course`, it is
   `https://sre-course--next-editor-voxcpm2-jobs.modal.run`. Create a proxy
   token in that workspace and, if RBAC is enabled, allow it in the deployment
   environment as described in section 1. The token secret is shown only once;
   never commit it, put it in shell history, or share it in logs.

3. Update all three production secrets together so the Worker cannot receive a
   URL and token pair from different workspaces. In the same shell, create a
   private temporary JSON file and open it in your editor:

   ```sh
   TOKEN_FILE=$(mktemp -t voxcpm2-secrets)
   chmod 600 "$TOKEN_FILE"
   "${EDITOR:-vi}" "$TOKEN_FILE"
   ```

   Enter the destination values, replacing the placeholders:

   ```json
   {
     "secrets": {
       "VOXCPM2_MODAL_JOBS_URL": {
         "name": "VOXCPM2_MODAL_JOBS_URL",
         "type": "secret_text",
         "text": "https://WORKSPACE--next-editor-voxcpm2-jobs.modal.run"
       },
       "MODAL_PROXY_TOKEN_ID": {
         "name": "MODAL_PROXY_TOKEN_ID",
         "type": "secret_text",
         "text": "wk-REPLACE_ME"
       },
       "MODAL_PROXY_TOKEN_SECRET": {
         "name": "MODAL_PROXY_TOKEN_SECRET",
         "type": "secret_text",
         "text": "ws-REPLACE_ME"
       }
     }
   }
   ```

   Save the [bulk update](https://developers.cloudflare.com/api/workers/secrets/methods/bulk-edit/)
   and apply it from the repo root. This format differs from the flat deploy secrets file.

   ```sh
   bunx cf workers secrets bulk-edit --worker next-editor-tube --file "$TOKEN_FILE"
   rm -f "$TOKEN_FILE"
   ```

   Check that `cf` reports success and remove the temporary file even on
   failure. `bunx cf workers secrets list --worker next-editor-tube` shows
   names only. Verify the workspace by rendering a dialog.

4. Render an uncached Burmese dialog in Studio with a reference recording to
   verify the complete Worker-to-Modal path. An authenticated request reaching
   the jobs app alone does not verify GPU synthesis. Update `infra/.dev.vars`
   separately if local development should use the new workspace too.

Keep the previous deployment and credentials until the new path works if a
rollback is needed. Rolling back requires restoring the previous jobs URL and
matching proxy token pair together; switching the Modal CLI profile alone does
not roll back production. A token's secret cannot be retrieved again, so create
a new token in that workspace if the old secret is unavailable. The legacy
`VOXCPM2_MODAL_ENDPOINT` is separate and is still needed for a Worker rollback
to the old synchronous endpoint.

## 3. Apply the D1 migration

Apply migrations before enabling anyone:

```sh
bun run d1:migrate:remote
```

Find the exact user ID. Keep this shell open for the next command.

```sh
DB_ID=$(bun -e 'import { databaseId } from "./infra/cloudflare.config.ts"; console.log(databaseId)')
bunx cf d1 query "$DB_ID" \
  --sql "SELECT id, email, username FROM users ORDER BY created_at DESC;"
```

Enable only that user:

```sh
bunx cf d1 query "$DB_ID" \
  --sql "INSERT INTO user_feature_flags (user_id, feature_key, enabled, updated_at) VALUES ('USER_UUID', 'studio.burmese-voxcpm2', 1, unixepoch() * 1000) ON CONFLICT(user_id, feature_key) DO UPDATE SET enabled = 1, updated_at = excluded.updated_at;"
```

Disable the capability without deleting history:

```sh
bunx cf d1 query "$DB_ID" \
  --sql "UPDATE user_feature_flags SET enabled = 0, updated_at = unixepoch() * 1000 WHERE user_id = 'USER_UUID' AND feature_key = 'studio.burmese-voxcpm2';"
```

The capability query is cached in the browser for up to one minute. The
synthesis endpoint checks D1 on every request, so disabling takes effect for
new synthesis immediately even if an open page still shows the option.

## 4. Use it in Studio

Import a LessonScript whose locale is Burmese (`my-MM`) or any of the 30
VoxCPM2 languages (e.g. `ja-JP`, `zh-CN`, `ko-KR`, `es-ES`, `fr-FR`, `en-US`):

```yaml
lesson:
  locale: my-MM
```

Choose `VoxCPM2 (Modal · 30 languages)`, then record or upload 5–20 seconds of
clear narrator speech before rendering. Studio rejects a missing reference or a
locale outside VoxCPM2's 30 supported languages. The provider option selects
TTS; it does not translate narration.

In the **VoxCPM2 settings** panel you can switch between:

- **Mode**: `Classic Controllable (v1)` (default, preserves existing cached
  takes), `Refined Controllable (v2)`, or `Ultimate Cloning` (requires a saved
  reference transcript — enter it in the **Narrator voice** panel or click
  **Transcribe with TinyASR** to fill it in the browser).
- **Quality**: `Standard (10 steps)` or `High Detail (16 steps)`.
- **Denoise reference**: runs ZipEnhancer once on the narrator clip before
  cloning (helpful for non-studio mic recordings).
- **LoRA adapter ID**: optional ID of a fine-tuned adapter stored under
  `/loras/<id>` in the `next-editor-voxcpm2-loras` Modal Volume.

## 5. Fine-tune a narrator LoRA on Modal

For permanent voice and pronunciation specialization (for example, consistent
Burmese + English developer code-switching across an entire course), fine-tune a
LoRA adapter from 5–15 minutes of clean 24–48 kHz mono WAV clips (`clips/*.wav`
paired with `clips/*.txt` transcripts):

```sh
# 1. Validate WAVs, lint Burmese transcripts, and emit VoxCPM2 JSONL:
bun scripts/prepare-voxcpm2-lora-dataset.ts ./my-voice-clips --out ./my-voice-clips/train.jsonl

# 2. Upload the dataset to Modal Volume:
modal volume put next-editor-voxcpm2-datasets ./my-voice-clips /burmese-dev-v1

# 3. Run LoRA fine-tuning (saves adapter into next-editor-voxcpm2-loras:/burmese-dev-v1):
modal run integrations/modal/voxcpm2_finetune_lora.py \
  --dataset-name burmese-dev-v1 \
  --lora-id burmese-dev-v1 \
  --max-iters 2000
```

Once complete, enter `burmese-dev-v1` in Studio's **LoRA adapter ID** field
(for Modal), pass `VOXCPM2_LORA_PATH` to `scripts/voxcpm2.sh` (for local), or
set `LORA_WEIGHTS_PATH` in the Colab notebook. Each adapter ID folds into the
per-dialog take hash so fine-tuned takes never collide with base-model takes.

Previously synthesized dialogs remain in the browser's content-addressed
dialog cache, which lives in Cache Storage (`next-editor-studio-tts-v1`,
`src/studio/tts/dialogCache.ts`), not IndexedDB. Every take is validated before
it is cached, and a cache hit is validated again: a bad entry is evicted with a
warning and synthesized afresh, so clearing the cache is not needed to recover
from one. If Cache Storage is blocked or full, the render still completes, with
a "Narration cache unavailable" warning, and the next render synthesizes those
takes again. Delete that cache (or the site's data) only when intentionally
forcing fresh Modal synthesis.

The cache keeps each take as Modal returned it. Studio trims the lead-in and
tail silence VoxCPM2 leaves around the speech on every build
(`prepareModalVoxCpm2Take`), the way Pocket-TTS and AthanLab takes are
trimmed, so captions and mark-anchored actions start with the voice. Because
the trim is applied at build time, changing it never discards a paid take.

When Modal rejects a request, the Worker passes its reason through, for example
`Burmese narration service failed with HTTP 400: reference audio must be a
valid WAV`.
