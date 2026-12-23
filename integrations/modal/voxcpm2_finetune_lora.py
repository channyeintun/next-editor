"""LoRA fine-tuning job for VoxCPM2 on Modal (24 GB VRAM L4 / A10G).

Prepares and runs VoxCPM 2.0.3 LoRA fine-tuning from a validated JSONL manifest
produced by `bun scripts/prepare-voxcpm2-lora-dataset.ts` and saves the adapter
into the shared `next-editor-voxcpm2-loras` Modal Volume under `/loras/<lora_id>`
so `integrations/modal/voxcpm2_tts.py` can load it directly.

Example:
    bun scripts/prepare-voxcpm2-lora-dataset.ts ./my-voice-clips --out ./my-voice-clips/train.jsonl
    modal volume put next-editor-voxcpm2-datasets ./my-voice-clips /burmese-dev-v1
    modal run integrations/modal/voxcpm2_finetune_lora.py \
      --dataset-name burmese-dev-v1 \
      --lora-id burmese-dev-v1 \
      --max-iters 2000
"""

import os
import re
import subprocess
import sys

import modal

APP_NAME = "next-editor-voxcpm2-finetune"
MODEL_ID = "openbmb/VoxCPM2"
MODEL_REVISION = "bffb3df5a29440629464e5e839f4d214c8714c3d"
MODEL_DIR = "/opt/models/VoxCPM2"
VOXCPM_VERSION = "2.0.3"
LORA_ID_PATTERN = re.compile(r"[a-z0-9][a-z0-9._-]{0,63}")


def download_base_model() -> None:
    from huggingface_hub import snapshot_download

    snapshot_download(
        repo_id=MODEL_ID,
        revision=MODEL_REVISION,
        local_dir=MODEL_DIR,
    )


image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("ffmpeg", "libsndfile1", "git")
    .uv_pip_install(
        "torch>=2.5.0,<2.16",
        "torchaudio>=2.5.0,<2.16",
        f"voxcpm=={VOXCPM_VERSION}",
        "pyyaml>=6.0",
    )
    .run_function(download_base_model)
)

app = modal.App(APP_NAME)
dataset_volume = modal.Volume.from_name("next-editor-voxcpm2-datasets", create_if_missing=True)
lora_volume = modal.Volume.from_name("next-editor-voxcpm2-loras", create_if_missing=True)


def build_lora_config(
    *,
    train_manifest: str,
    save_path: str,
    max_iters: int,
    learning_rate: float,
    batch_size: int,
    lora_rank: int,
    lora_alpha: int,
) -> dict:
    return {
        "pretrained_path": MODEL_DIR,
        "train_manifest": train_manifest,
        "save_path": save_path,
        "sample_rate": 48_000,
        "batch_size": batch_size,
        "grad_accum_steps": 4,
        "num_workers": 2,
        "num_iters": max_iters,
        "log_interval": 25,
        "valid_interval": 250,
        "save_interval": 500,
        "learning_rate": learning_rate,
        "weight_decay": 0.01,
        "warmup_steps": min(100, max(10, max_iters // 10)),
        "max_steps": max_iters,
        "max_batch_tokens": 8192,
        "lora": {
            "enable_lm": True,
            "enable_dit": True,
            "enable_proj": False,
            "r": lora_rank,
            "alpha": lora_alpha,
            "dropout": 0.05,
        },
    }


@app.function(
    image=image,
    gpu=["A10G", "L40S", "L4"],
    timeout=4 * 60 * 60,
    volumes={"/datasets": dataset_volume, "/loras": lora_volume},
)
def train_lora(
    dataset_name: str,
    lora_id: str,
    manifest_name: str = "train.jsonl",
    max_iters: int = 2000,
    learning_rate: float = 1e-4,
    batch_size: int = 1,
    lora_rank: int = 32,
    lora_alpha: int = 16,
) -> str:
    import yaml

    if not LORA_ID_PATTERN.fullmatch(lora_id):
        raise ValueError(f"Invalid lora_id: {lora_id!r}")
    dataset_volume.reload()
    dataset_dir = os.path.join("/datasets", dataset_name)
    manifest_path = os.path.join(dataset_dir, manifest_name)
    if not os.path.isfile(manifest_path):
        raise FileNotFoundError(
            f"Manifest not found at {manifest_path}. Upload your clips with: "
            f"modal volume put next-editor-voxcpm2-datasets <local_dir> /{dataset_name}"
        )

    # Pre-flight validation bundled in voxcpm 2.0.3 (`voxcpm validate`).
    subprocess.run(
        [sys.executable, "-m", "voxcpm.cli", "validate", "--manifest", manifest_path],
        cwd=dataset_dir,
        check=True,
    )

    save_dir = os.path.join("/loras", lora_id)
    os.makedirs(save_dir, exist_ok=True)
    config_path = os.path.join(save_dir, "finetune_lora.yaml")
    config = build_lora_config(
        train_manifest=manifest_path,
        save_path=save_dir,
        max_iters=max_iters,
        learning_rate=learning_rate,
        batch_size=batch_size,
        lora_rank=lora_rank,
        lora_alpha=lora_alpha,
    )
    with open(config_path, "w", encoding="utf-8") as handle:
        yaml.safe_dump(config, handle, sort_keys=False)

    subprocess.run(
        [sys.executable, "-m", "voxcpm.training.train", "--config_path", config_path],
        cwd=dataset_dir,
        check=True,
    )
    lora_volume.commit()
    return save_dir


@app.local_entrypoint()
def main(
    dataset_name: str,
    lora_id: str,
    manifest_name: str = "train.jsonl",
    max_iters: int = 2000,
    learning_rate: float = 1e-4,
    batch_size: int = 1,
    lora_rank: int = 32,
    lora_alpha: int = 16,
) -> None:
    saved = train_lora.remote(
        dataset_name=dataset_name,
        lora_id=lora_id,
        manifest_name=manifest_name,
        max_iters=max_iters,
        learning_rate=learning_rate,
        batch_size=batch_size,
        lora_rank=lora_rank,
        lora_alpha=lora_alpha,
    )
    print(f"LoRA adapter saved to Modal Volume at {saved}")
    print(f"Select LoRA adapter ID '{lora_id}' in Studio's VoxCPM2 settings panel.")
