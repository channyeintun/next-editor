"""Run a Studio narration pack using Google's Colab CLI. No browser or Drive mount."""

import argparse
import ast
import fcntl
import hashlib
import json
import os
import secrets
import shutil
import subprocess
import tempfile
import zipfile
from functools import cache
from pathlib import Path

import narration_batch as batch

HERE = Path(__file__).resolve().parent
OUTPUT = Path.home() / ".next-editor" / "colab"
CLI_PACKAGE = "google-colab-cli==0.8.1"
REMOTE_REQUESTS = "/content/next-editor-requests.json"
REMOTE_AUDIO = "/content/next-editor-audio.zip"
# Bound lost work on a disconnected runtime. Save the trial pair first.
PART_SIZE = 8


@cache
def notebook():
    """Read only our generated notebook. The uploaded pack is always data."""
    with (HERE / "voxcpm2_narration.ipynb").open(encoding="utf-8") as source:
        cells = ["".join(c["source"]) for c in json.load(source)["cells"] if c["cell_type"] == "code"]
    if len(cells) != 8:
        raise RuntimeError("Expected the generated notebook's eight code cells.")
    setup, marker, _ = cells[5].partition("\ntrial = run_batch(")
    if not marker:
        raise RuntimeError("The generated notebook's model setup has changed.")
    settings = {}
    for stmt in ast.parse(cells[1]).body:
        if not isinstance(stmt, ast.Assign) or not isinstance(stmt.targets[0], ast.Name):
            raise TypeError("Expected literal engine settings in notebook step 2.")
        settings[stmt.targets[0].id] = ast.literal_eval(stmt.value)
    # Step 5 uses the file on the VM. Step 6 stops before its interactive sample player.
    overrides = f'PACK_PATH = "{REMOTE_REQUESTS}"\nSAVE_TO = "runtime"'
    return settings, "\n\n".join([cells[0], overrides, *cells[1:5], setup])


def validate(data):
    settings, _ = notebook()
    pack = batch.load_pack(
        data,
        settings["ENGINE"],
        settings["LIMITS"],
        supported_voice_designs=settings["VOICE_DESIGN_PROMPTS"],
    )
    if pack.lora_id:
        raise batch.PackError("Use the interactive notebook to supply your LoRA weights.")
    return pack


def part_code(start, end):
    # Both bounds are local integers. No user text, paths or voice data in the CLI history.
    return f"""
chunk = todo[{start}:{end}]
result = run_batch(chunk, OUT_DIR, synthesize, extension=AUDIO_FORMAT,
                   part_dialogs=len(chunk), part_seconds=float("inf"))
if result.stopped or not result.parts:
    raise RuntimeError(describe(result, OUT_DIR))
shutil.copyfile(result.parts[0], "{REMOTE_AUDIO}")
print(describe(result, OUT_DIR))
"""


def cli_command():
    if shutil.which("uvx"):
        return ["uvx", "--from", CLI_PACKAGE, "colab"]
    if shutil.which("colab"):
        return ["colab"]
    raise RuntimeError(f"Install uv or install {CLI_PACKAGE} before starting a job.")


def command(*args, timeout=600):
    try:
        subprocess.run([*cli_command(), *args], check=True, timeout=timeout, start_new_session=True)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
        raise RuntimeError(f"Colab {args[0]} failed. Check the helper terminal.") from error


def checked_hashes(path, allowed):
    """Reject partial, stale or unrelated output before publishing a ZIP to Studio."""
    found = set()
    with zipfile.ZipFile(path) as part:
        for item in part.infolist():
            digest = item.filename.removesuffix(".flac")
            if (
                item.filename != digest + ".flac"
                or digest not in allowed
                or digest in found
                or item.compress_type != zipfile.ZIP_STORED
                or item.file_size > 64 * 1024 * 1024
            ):
                raise ValueError("Unexpected audio in the Colab ZIP.")
            if not part.read(item).startswith(b"fLaC"):
                raise ValueError("The Colab ZIP contains invalid FLAC data.")
            found.add(digest)
    if not found:
        raise ValueError("Colab returned an empty audio ZIP.")
    return found


def work_folder(pack, root):
    # Timestamps change on re-export. A take's identity includes the voice, settings and text.
    digest = hashlib.sha256("".join(sorted(d.hash for d in pack.dialogs)).encode()).hexdigest()
    return root / digest


def run(
    data,
    root=OUTPUT,
    *,
    invoke=command,
    report=print,
    saved=lambda path, count: None,
    cancelled=lambda: False,
):
    pack = validate(data)
    folder = work_folder(pack, root)
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    with (folder / ".lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        remaining = {dialog.hash for dialog in pack.dialogs}
        report(f"Local audio folder: {folder}")
        next_part = 1
        for part in sorted(folder.glob("audio-*.zip")):
            match = batch.PART_PATTERN.fullmatch(part.name)
            if not match:
                continue
            next_part = max(next_part, int(match[1]) + 1)
            try:
                found = checked_hashes(part, remaining)
            except (zipfile.BadZipFile, ValueError):
                # Keep the bad checkpoint for diagnosis and synthesize only its missing takes.
                os.replace(part, part.with_suffix(".zip.bad-" + secrets.token_hex(4)))
                report(f"Set aside damaged checkpoint {part.name}.")
                continue
            remaining -= found
            saved(part, len(found))
        if not remaining or cancelled():
            return folder

        pending = [item for item in data["dialogs"] if item["hash"] in remaining]
        # Use the same deduplication and order as load_pack on the VM.
        hashes = [d.hash for d in pack.dialogs if d.hash in remaining]
        session = "ne-" + secrets.token_hex(8)
        with tempfile.TemporaryDirectory() as tmp:
            requests = Path(tmp) / "requests.json"
            requests.write_text(json.dumps({**data, "dialogs": pending}), encoding="utf-8")
            script = Path(tmp) / "narrate.py"

            def execute(code):
                script.write_text(code, encoding="utf-8")
                invoke("exec", "-s", session, "--timeout", "900", "-f", str(script), timeout=3600)

            report(f"Starting T4 session {session}. Complete Google sign-in if prompted.")
            invoke("new", "-s", session, "--gpu", "T4")
            try:
                if cancelled():
                    return folder
                report("Uploading the missing requests and loading VoxCPM2.")
                invoke("upload", "-s", session, str(requests), REMOTE_REQUESTS)
                execute(notebook()[1])
                start = 0
                while start < len(hashes) and not cancelled():
                    end = min(start + (PART_SIZE if next_part > 1 else 2), len(hashes))
                    report(f"Synthesizing dialogs {start + 1}–{end} of {len(hashes)} pending.")
                    execute(part_code(start, end))
                    # Download to the destination volume so publication is an atomic rename.
                    with tempfile.TemporaryDirectory(dir=folder) as staging:
                        partial = Path(staging) / "audio.zip"
                        invoke("download", "-s", session, REMOTE_AUDIO, str(partial))
                        found = checked_hashes(partial, set(hashes[start:end]))
                        part = folder / f"audio-{next_part:04d}.zip"
                        os.replace(partial, part)
                    next_part += 1
                    saved(part, len(found))
                    remaining -= found
                    if len(found) != end - start:
                        raise RuntimeError(
                            "Some dialogs failed. Saved the good takes. Retry to fill the gaps."
                        )
                    start = end
            finally:
                report(f"Releasing T4 session {session}.")
                try:
                    invoke("stop", "-s", session)
                except (RuntimeError, OSError) as error:
                    raise RuntimeError(f"Check Colab and release session {session} manually.") from error
    return folder


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pack", type=Path)
    parser.add_argument("--out", type=Path, default=OUTPUT)
    parser.add_argument("--check", action="store_true", help="Validate without allocating a runtime")
    args = parser.parse_args()
    payload = json.loads(args.pack.read_text(encoding="utf-8"))
    checked = validate(payload)
    print(f"{len(checked.dialogs)} dialogs. Audio folder: {work_folder(checked, args.out)}")
    if not args.check:
        run(payload, args.out, saved=lambda path, count: print(f"Saved {count} takes to {path}"))
