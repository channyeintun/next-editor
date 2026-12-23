"""Batch synthesis of a Next Editor narration request pack.

The studio exports the VoxCPM2 speech requests of one or many lessons as a JSON
"request pack" (src/studio/narrationPack/requestPack.ts). This module turns a
pack into audio: one take per dialog, named by the hash the pack gave it, in
zip parts the studio imports (src/studio/narrationPack/audioImport.ts).

It runs as one cell of the Colab notebook beside it (voxcpm2_narration.ipynb,
which is generated from this file), and has no server and no tunnel: a person
runs the notebook and it writes files. Everything here but `make_synthesizer`
is plain Python, so it is tested without a GPU (narration_batch_test.py).

The work can stop at any moment (Colab ends sessions without warning), so it
is written to be run again: finished takes are found in the parts already
written and skipped.
"""

import base64
import binascii
import hashlib
import inspect
import io
import math
import os
import re
import struct
import time
import wave
import zipfile
from dataclasses import dataclass, field, replace

PACK_FORMAT = "next-editor-narration-requests"
PACK_VERSION = 1
# A take's name: the dialog cache's SHA-256 key for it, lowercase hex.
HASH_PATTERN = re.compile(r"[0-9a-f]{64}")
PART_PATTERN = re.compile(r"audio-(\d{4,})\.zip")
LORA_ID_PATTERN = re.compile(r"[a-z0-9][a-z0-9._-]{0,63}")
LEADING_PAREN_PATTERN = re.compile(r"^\s*\(([^)]*)\)\s*")
PROMPT_SENTENCE_END_PATTERN = re.compile(r"[။.!?。！？…][”’\"')\]】»]*$")
PROMPT_FADE_OUT_MS = 20
PROMPT_TRAILING_SILENCE_MS = 480
AUDIO_FORMATS = {"flac": "FLAC", "wav": "WAV"}
# The studio throws away a take with no sample above this share of full scale.
SILENCE_PEAK = 0.004
# VoxCPM2's LM runs at 6.25 Hz; Burmese averages ~14 chars/s (~0.45 tokens/char).
BURMESE_RATIO_THRESHOLD = 2.5
# What to do when the output folder stops answering.
STORAGE_HINT = "If the audio goes to Google Drive, run step 5 again: it mounts Drive again"
# Kept beside the parts: which lessons have all their audio, in words.
PROGRESS_FILE = "progress.txt"
PARTS_NOTE = (
    "A part (audio-0001.zip, audio-0002.zip, ...) holds a few dozen dialogs, not one lesson:"
    " the number of parts does not say how many lessons are finished."
)


class PackError(ValueError):
    """The request pack cannot be synthesized as it is; the message says why."""


@dataclass(frozen=True)
class Dialog:
    hash: str
    lesson: str
    text: str
    seed: int
    # Later lessons of the pack that say this same dialog: one take serves them all.
    shared_with: tuple[str, ...] = ()

    @property
    def lessons(self) -> tuple[str, ...]:
        """Every lesson that needs this take, the one the pack files it under first."""
        return (self.lesson, *self.shared_with)


@dataclass(frozen=True)
class Pack:
    created_at: str
    reference_wav: bytes
    dialogs: tuple[Dialog, ...]
    engine: dict = field(default_factory=dict)
    prompt_text: str | None = None

    @property
    def denoise_reference(self) -> bool:
        return bool(self.engine.get("denoiseReference"))

    @property
    def lora_id(self) -> str | None:
        value = self.engine.get("loraId")
        return value if isinstance(value, str) and value else None


def _reference_wav_of(reference: object, limits: dict) -> bytes:
    if not isinstance(reference, dict) or not isinstance(reference.get("wavBase64"), str):
        raise PackError("the pack has no narrator reference recording")
    try:
        reference_wav = base64.b64decode(reference["wavBase64"], validate=True)
    except (binascii.Error, ValueError) as error:
        raise PackError("the narrator reference is not valid base64") from error
    try:
        with wave.open(io.BytesIO(reference_wav), "rb") as reader:
            rate = reader.getframerate()
            if (
                reader.getnchannels() != 1
                or reader.getsampwidth() != 2
                or reader.getcomptype() != "NONE"
                or rate != limits["referenceSampleRate"]
                or rate != reference.get("sampleRate")
            ):
                raise PackError(
                    f"the narrator reference must be a mono {limits['referenceSampleRate']} Hz PCM16 WAV"
                )
            seconds = reader.getnframes() / rate
    except (EOFError, wave.Error) as error:
        raise PackError("the narrator reference is not a valid WAV") from error
    if not limits["minReferenceSeconds"] <= seconds <= limits["maxReferenceSeconds"]:
        raise PackError(
            f"the narrator reference must hold {limits['minReferenceSeconds']}-"
            f"{limits['maxReferenceSeconds']} seconds of speech, not {seconds:.1f}"
        )
    return reference_wav


def _dialog_of(item: object, position: int, limits: dict) -> Dialog:
    where = f"dialog {position}"
    if not isinstance(item, dict):
        raise PackError(f"{where} is not an object")
    digest, text, seed, lesson = item.get("hash"), item.get("text"), item.get("seed"), item.get("lesson")
    if not isinstance(digest, str) or not HASH_PATTERN.fullmatch(digest):
        raise PackError(f"{where} has no valid request hash")
    if not isinstance(text, str) or not text.strip() or len(text.strip()) > limits["maxTextChars"]:
        raise PackError(f"{where} must have 1-{limits['maxTextChars']} characters of text")
    if isinstance(seed, bool) or not isinstance(seed, int) or not 0 <= seed <= limits["maxSeed"]:
        raise PackError(f"{where} must have a seed between 0 and {limits['maxSeed']}")
    lesson = lesson if isinstance(lesson, str) and lesson else "lesson"
    shared = item.get("sharedWith")
    return Dialog(
        hash=digest,
        lesson=lesson,
        text=text.strip(),
        seed=seed,
        shared_with=_merged((), shared if isinstance(shared, list) else [], lesson),
    )


def _merged(known: tuple[str, ...], more, lesson: str) -> tuple[str, ...]:
    """`known` with the lesson names in `more` it lacks, never `lesson` itself."""
    merged = list(known)
    for name in more:
        if isinstance(name, str) and name and name != lesson and name not in merged:
            merged.append(name)
    return tuple(merged)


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


def _extract_numpy_wav(result):
    wav = result[0] if isinstance(result, tuple) else result
    if hasattr(wav, "detach"):
        wav = wav.squeeze().detach().cpu().float().numpy()
    return wav


def _validate_pack_engine(
    asked: dict,
    engine: dict,
    supported_voice_designs: dict[str, str | None] | None,
) -> None:
    if supported_voice_designs is None:
        differences = [
            f"{key}: the pack asks for {asked.get(key)!r}, this notebook has {value!r}"
            for key, value in engine.items()
            if asked.get(key) != value
        ]
        if differences or set(asked) != set(engine):
            raise PackError(
                "this pack and this notebook are from different versions of the project "
                "(open the current notebook from the repository, or export the pack again): "
                + "; ".join(differences or ["the engine settings differ"])
            )
        return

    base_keys = ("model", "modelRevision", "packageVersion", "sampleRate")
    differences = [
        f"{key}: the pack asks for {asked.get(key)!r}, this notebook has {engine.get(key)!r}"
        for key in base_keys
        if asked.get(key) != engine.get(key)
    ]
    allowed_keys = set(base_keys) | {
        "voiceDesignId",
        "cfgValue",
        "inferenceTimesteps",
        "cloningMode",
        "referenceTranscriptSha256",
        "textPrepVersion",
        "denoiseReference",
        "loraId",
    }
    unknown = sorted(set(asked) - allowed_keys)
    if unknown:
        differences.append(f"unsupported engine fields: {', '.join(unknown)}")
    voice_design_id = asked.get("voiceDesignId")
    if voice_design_id not in supported_voice_designs:
        differences.append(f"voiceDesignId: unsupported value {voice_design_id!r}")
    if asked.get("cfgValue") not in (2, 2.0, 2.4):
        differences.append(f"cfgValue: unsupported value {asked.get('cfgValue')!r}")
    if asked.get("inferenceTimesteps") not in (10, 16):
        differences.append(f"inferenceTimesteps: unsupported value {asked.get('inferenceTimesteps')!r}")
    cloning_mode = asked.get("cloningMode")
    if cloning_mode is not None and cloning_mode not in ("v2", "ultimate"):
        differences.append(f"cloningMode: unsupported value {cloning_mode!r}")
    denoise_ref = asked.get("denoiseReference")
    if denoise_ref is not None and denoise_ref is not True:
        differences.append(f"denoiseReference: unsupported value {denoise_ref!r}")
    lora_id = asked.get("loraId")
    if lora_id is not None and (not isinstance(lora_id, str) or not LORA_ID_PATTERN.fullmatch(lora_id)):
        differences.append(f"loraId: invalid value {lora_id!r}")
    if differences:
        raise PackError(
            "this pack and this notebook are from different versions of the project "
            "(open the current notebook from the repository, or export the pack again): "
            + "; ".join(differences)
        )


def _prompt_text_of(reference: object, asked: dict, limits: dict) -> str | None:
    cloning_mode = asked.get("cloningMode")
    raw_prompt = reference.get("promptText") if isinstance(reference, dict) else None
    if cloning_mode != "ultimate":
        return None
    if not isinstance(raw_prompt, str) or not re.sub(r"\s+", " ", raw_prompt).strip():
        raise PackError("Ultimate Cloning pack is missing reference.promptText")
    prompt_text = re.sub(r"\s+", " ", raw_prompt).strip()
    max_prompt_chars = int(limits.get("maxPromptTextChars", 500))
    if len(prompt_text) > max_prompt_chars:
        raise PackError(f"reference.promptText must have 1-{max_prompt_chars} characters")
    expected_sha = asked.get("referenceTranscriptSha256")
    actual_sha = hashlib.sha256(prompt_text.encode("utf-8")).hexdigest()
    if expected_sha and actual_sha != expected_sha:
        raise PackError("reference.promptText does not match engine.referenceTranscriptSha256")
    return prompt_text


def load_pack(
    data: object,
    engine: dict,
    limits: dict,
    *,
    supported_voice_designs: dict[str, str | None] | None = None,
) -> Pack:
    """The validated pack. `engine` is what this notebook synthesizes with.

    A take is only the one its hash names when it is made by the engine the
    studio hashed, so a pack that asks for another engine is refused: the
    notebook and the studio are then from different versions of the project.
    """
    if not isinstance(data, dict) or data.get("format") != PACK_FORMAT:
        raise PackError("this file is not a Next Editor narration request pack")
    if data.get("version") != PACK_VERSION:
        raise PackError(
            f"this pack is version {data.get('version')!r} and this notebook reads version {PACK_VERSION}: "
            "open the current notebook from the repository"
        )
    asked = data.get("engine")
    if not isinstance(asked, dict):
        raise PackError("the pack does not say which engine its takes need")
    _validate_pack_engine(asked, engine, supported_voice_designs)
    items = data.get("dialogs")
    if not isinstance(items, list) or not items:
        raise PackError("the pack has no dialogs")
    dialogs: dict[str, Dialog] = {}
    for position, item in enumerate(items, start=1):
        dialog = _dialog_of(item, position, limits)
        first = dialogs.get(dialog.hash)
        if first is None:
            dialogs[dialog.hash] = dialog
        else:
            # One take per hash, and every lesson that asked for it still counts on it.
            dialogs[dialog.hash] = replace(
                first, shared_with=_merged(first.shared_with, dialog.lessons, first.lesson)
            )
    created_at = data.get("createdAt")
    reference = data.get("reference")
    return Pack(
        created_at=created_at if isinstance(created_at, str) else "",
        reference_wav=_reference_wav_of(reference, limits),
        dialogs=tuple(dialogs.values()),
        engine=dict(asked),
        prompt_text=_prompt_text_of(reference, asked, limits),
    )


def pack_folder_name(pack: Pack) -> str:
    """A folder name for the pack's output that is the same in every session."""
    stamp = re.sub(r"[^0-9A-Za-z]+", "-", pack.created_at).strip("-")
    return f"pack-{stamp}" if stamp else "pack"


def _part_paths(out_dir: str) -> list[tuple[int, str]]:
    parts = []
    for name in os.listdir(out_dir) if os.path.isdir(out_dir) else []:
        match = PART_PATTERN.fullmatch(name)
        if match:
            parts.append((int(match.group(1)), os.path.join(out_dir, name)))
    return sorted(parts)


def finished_hashes(out_dir: str, log=print) -> set[str]:
    """The takes already in the parts written to `out_dir`.

    A part that is not a whole zip is set aside as `.bad`, and its takes are
    synthesized again. A folder that cannot be read at all (a mounted drive that
    dropped) is another matter: that raises, so good parts are not set aside for
    a passing error.
    """
    finished: set[str] = set()
    for _, path in _part_paths(out_dir):
        try:
            # The directory at the end of the file is enough: a part is renamed
            # into place only once it is whole, and reading every take back from
            # a mounted drive would cost minutes at each start.
            with zipfile.ZipFile(path) as part:
                names = part.namelist()
        except zipfile.BadZipFile as error:
            log(f"Setting aside {os.path.basename(path)}: {error}")
            os.replace(path, path + ".bad")
            continue
        except OSError as error:
            raise OSError(f"could not read {path} ({error}). {STORAGE_HINT}") from error
        for name in names:
            stem, _, extension = name.rpartition(".")
            if extension in AUDIO_FORMATS and HASH_PATTERN.fullmatch(stem):
                finished.add(stem)
    return finished


class LessonProgress:
    """How many of each lesson's dialogs have a take written, in the pack's order.

    The parts in a folder do not show this: a part holds the next few dozen
    dialogs, whichever lessons they belong to. A lesson can be rendered without
    a speech service only once every one of its dialogs has a take.
    """

    def __init__(self, dialogs, finished=()):
        dialogs = list(dialogs)
        self._lessons_of: dict[str, tuple[str, ...]] = {}
        self._total: dict[str, int] = {}
        self._written: dict[str, int] = {}
        self._hashes: set[str] = set()
        # The pack's order is the order of the lessons its dialogs are filed under; a
        # lesson that only shares dialogs with earlier ones comes after them.
        for dialog in dialogs:
            self._total.setdefault(dialog.lesson, 0)
        for dialog in dialogs:
            # A dialog two lessons say is one take, and each of them needs it.
            self._lessons_of[dialog.hash] = dialog.lessons
            for lesson in dialog.lessons:
                self._total[lesson] = self._total.get(lesson, 0) + 1
        self._written = dict.fromkeys(self._total, 0)
        self.add(finished)

    def add(self, hashes) -> list[str]:
        """Count these takes as written; returns the lessons they completed."""
        completed = []
        for digest in hashes:
            if digest in self._hashes:
                continue
            self._hashes.add(digest)
            for lesson in self._lessons_of.get(digest, ()):
                self._written[lesson] += 1
                if self._written[lesson] == self._total[lesson]:
                    completed.append(lesson)
        return completed

    def completes(self, hashes) -> bool:
        """Whether writing these takes would complete a lesson."""
        staged: dict[str, int] = {}
        for digest in set(hashes) - self._hashes:
            for lesson in self._lessons_of.get(digest, ()):
                staged[lesson] = staged.get(lesson, 0) + 1
        return any(
            count == self._total[lesson] - self._written[lesson] for lesson, count in staged.items()
        )

    @property
    def lessons(self) -> list[tuple[str, int, int]]:
        """(lesson, dialogs with a take, dialogs) for every lesson, in the pack's order."""
        return [(lesson, self._written[lesson], total) for lesson, total in self._total.items()]

    @property
    def complete(self) -> int:
        """The number of lessons with a take for every dialog."""
        return sum(1 for _, written, total in self.lessons if written == total)


def counted(number: int, one: str) -> str:
    """`number` with its noun, singular for one: "1 dialog", "2 dialogs"."""
    return f"{number} {one}" if number == 1 else f"{number} {one}s"


def describe_lessons(progress: LessonProgress) -> str:
    """Which lessons have all their audio, for the notebook to print.

    A dialog two lessons share counts for each of them, so the dialogs counted
    here can be more than the takes in the parts.
    """
    lessons = progress.lessons
    if len(lessons) == 1:
        lesson, written, total = lessons[0]
        if written == total:
            return f"The one lesson, {lesson}, has all its audio ({counted(total, 'dialog')})."
        return f"The one lesson, {lesson}, has {written} of its {counted(total, 'dialog')}."
    written = sum(count for _, count, _ in lessons)
    total = sum(count for _, _, count in lessons)
    if progress.complete == len(lessons):
        return f"All {len(lessons)} lessons have all their audio ({counted(total, 'dialog')})."
    lines = [
        f"{progress.complete} of {len(lessons)} lessons have all their audio"
        f" ({written} of {counted(total, 'dialog')})."
    ]
    # Lessons in a row that are complete, or that have nothing, share a line.
    runs: list[tuple[str, list[str]]] = []
    for lesson, count, of in lessons:
        if 0 < count < of:
            runs.append((f"{count} of {counted(of, 'dialog')}", [lesson]))
            continue
        state = "complete" if count == of else "no audio yet"
        if runs and runs[-1][0] == state:
            runs[-1][1].append(lesson)
        else:
            runs.append((state, [lesson]))
    for state, names in runs:
        span = names[0] if len(names) == 1 else f"{names[0]} ... {names[-1]} ({len(names)} lessons)"
        lines.append(f"  {state}: {span}")
    return "\n".join(lines)


def write_progress(out_dir: str, progress: LessonProgress) -> None:
    """Leave the lessons' progress beside the parts, for whoever opens the folder.

    Never raises: the parts are what matters, and a folder that is gone is
    reported by the next part that cannot be written.
    """
    text = "\n".join(
        [
            describe_lessons(progress),
            "",
            PARTS_NOTE,
            "Import every part into the studio. Its Narrate on Google Colab section then shows"
            " which of the lessons you pick still lack audio.",
            "",
        ]
    )
    path = os.path.join(out_dir, PROGRESS_FILE)
    try:
        os.makedirs(out_dir, exist_ok=True)
        with open(path + ".partial", "w", encoding="utf-8") as target:
            target.write(text)
        os.replace(path + ".partial", path)
    except OSError:
        pass


def pack_state(pack: Pack, out_dir: str, log=print) -> tuple[list[Dialog], LessonProgress]:
    """The dialogs with no take in `out_dir` yet, and the lessons' progress.

    Both come from one reading of the parts: on a mounted drive each reading
    opens every part.
    """
    finished = finished_hashes(out_dir, log)
    pending = [dialog for dialog in pack.dialogs if dialog.hash not in finished]
    return pending, LessonProgress(pack.dialogs, finished)


def pending_dialogs(pack: Pack, out_dir: str, log=print) -> list[Dialog]:
    """The pack's dialogs that have no take in `out_dir` yet, in the pack's order."""
    return pack_state(pack, out_dir, log)[0]


def write_part(out_dir: str, takes: list[tuple[str, bytes]], extension: str) -> str:
    """Write these takes as the next `audio-NNNN.zip` part; returns its path.

    The part appears under its name only once it is whole, so a session that
    ends mid-write leaves no half part behind for the studio to trip over.
    """
    os.makedirs(out_dir, exist_ok=True)
    parts = _part_paths(out_dir)
    number = parts[-1][0] + 1 if parts else 1
    path = os.path.join(out_dir, f"audio-{number:04d}.zip")
    partial = path + ".partial"
    # The audio is already compressed (FLAC) or does not compress (PCM): store it.
    with zipfile.ZipFile(partial, "w", zipfile.ZIP_STORED) as part:
        for digest, audio in takes:
            part.writestr(f"{digest}.{extension}", audio)
    os.replace(partial, path)
    return path


def duration(seconds: float) -> str:
    minutes = int(round(seconds / 60))
    hours, minutes = divmod(minutes, 60)
    return f"{hours} h {minutes:02d} min" if hours else f"{minutes} min"


@dataclass
class RunSummary:
    synthesized: int = 0
    # Characters of text in the synthesized dialogs: what the time left is judged by.
    characters: int = 0
    audio_seconds: float = 0.0
    work_seconds: float = 0.0
    failed: list[tuple[Dialog, str]] = field(default_factory=list)
    parts: list[str] = field(default_factory=list)
    # Why the run ended before the last dialog, or None.
    stopped: str | None = None

    @property
    def speed(self) -> float | None:
        """Seconds of work per second of audio, or None before the first take."""
        return self.work_seconds / self.audio_seconds if self.audio_seconds else None


def seconds_for(characters: int, summary: RunSummary) -> float:
    """The time `characters` more of text take at the pace of the run so far."""
    return characters * summary.work_seconds / summary.characters if summary.characters else 0.0


def run_batch(
    dialogs: list[Dialog],
    out_dir: str,
    synthesize,
    *,
    extension: str = "flac",
    part_dialogs: int = 25,
    part_seconds: float = 600.0,
    max_consecutive_failures: int = 5,
    lessons: LessonProgress | None = None,
    clock=time.monotonic,
    log=print,
) -> RunSummary:
    """Synthesize `dialogs` into zip parts in `out_dir`.

    `synthesize(dialog)` returns (encoded audio, seconds of audio). A dialog it
    raises on is reported and skipped; several in a row end the run, since the
    cause is then the runtime (out of memory, a lost GPU) and not the dialog.
    Takes are written out every `part_dialogs` dialogs or `part_seconds`
    seconds, and when the run is interrupted, so little is lost with a session.

    With `lessons` (the pack's progress so far), a part is also written when a
    lesson's last take is made, each lesson is named in the log once all its
    audio is written, and the progress is kept in a file beside the parts.
    """
    if extension not in AUDIO_FORMATS:
        raise ValueError(f"unknown audio format {extension!r}")
    summary = RunSummary()
    staged: list[tuple[str, bytes]] = []
    last_write = clock()
    total_characters = sum(len(dialog.text) for dialog in dialogs)
    consecutive_failures = 0

    def write_staged() -> bool:
        """Write the staged takes out. False when the folder cannot be written."""
        nonlocal last_write
        if staged:
            try:
                summary.parts.append(write_part(out_dir, staged, extension))
            except OSError as error:
                # The takes are gone with this run: say so, and do not count them.
                summary.synthesized -= len(staged)
                summary.stopped = (
                    f"could not write to {out_dir} ({error}); the last {len(staged)} take(s)"
                    f" were not saved. {STORAGE_HINT}"
                )
                staged.clear()
                return False
            # The takes are on disk: nothing below may leave them staged, or an
            # interrupt there would write them out a second time on the way out.
            written = [digest for digest, _ in staged]
            staged.clear()
            if lessons is not None:
                for lesson in lessons.add(written):
                    log(
                        f"{lesson}: all its audio is written"
                        f" ({lessons.complete} of {counted(len(lessons.lessons), 'lesson')})."
                    )
                write_progress(out_dir, lessons)
        last_write = clock()
        return True

    try:
        for position, dialog in enumerate(dialogs, start=1):
            started = clock()
            try:
                audio, seconds = synthesize(dialog)
            except Exception as error:  # noqa: BLE001 - one bad dialog must not end the batch
                summary.failed.append((dialog, f"{type(error).__name__}: {error}"))
                log(f"[{position}/{len(dialogs)}] {dialog.lesson}: failed, {type(error).__name__}: {error}")
                consecutive_failures += 1
                if consecutive_failures >= max_consecutive_failures:
                    summary.stopped = f"{consecutive_failures} dialogs failed in a row"
                    break
                continue
            consecutive_failures = 0
            took = clock() - started
            staged.append((dialog.hash, audio))
            summary.synthesized += 1
            summary.audio_seconds += seconds
            summary.work_seconds += took
            summary.characters += len(dialog.text)
            remaining = seconds_for(total_characters - summary.characters, summary)
            log(
                f"[{position}/{len(dialogs)}] {dialog.lesson}: {seconds:.1f} s of audio in {took:.1f} s"
                f" ({summary.speed:.1f}x) · about {duration(remaining)} left"
            )
            if (
                len(staged) >= part_dialogs
                or clock() - last_write >= part_seconds
                or (lessons is not None and lessons.completes(digest for digest, _ in staged))
            ):
                if not write_staged():
                    break
    except KeyboardInterrupt:
        summary.stopped = "interrupted"
    finally:
        write_staged()
    return summary


def describe(summary: RunSummary, out_dir: str) -> str:
    """What a run did, for the notebook to print."""
    lines = [
        f"Synthesized {summary.synthesized} dialogs: {duration(summary.audio_seconds)} of audio"
        f" in {duration(summary.work_seconds)}"
        + (f" ({summary.speed:.1f} s of work per second of audio)." if summary.speed else "."),
        f"Wrote {len(summary.parts)} part(s) to {out_dir}",
    ]
    if summary.failed:
        lines.append(f"{len(summary.failed)} dialog(s) failed and have no take:")
        lines += [f"  {dialog.lesson} {dialog.hash[:12]}: {reason}" for dialog, reason in summary.failed[:10]]
    if summary.stopped:
        lines.append(f"Stopped early: {summary.stopped}. Then run this cell again to go on from here.")
    return "\n".join(lines)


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


def make_synthesizer(
    model,
    *,
    torch,
    soundfile,
    reference_path: str,
    prompt: str | None,
    engine: dict,
    extension: str = "flac",
    prompt_text: str | None = None,
    denoise: bool = False,
    voice_design_prompts: dict[str, str | None] | None = None,
):
    """`synthesize(dialog)` for `run_batch`, as the project's hosted synthesizer does it.

    Pre-denoises the reference clip once when requested and pre-builds VoxCPM2's
    AudioVAE `prompt_cache` once per run so multi-hour Colab batches skip
    redundant WAV I/O and reference encoding on every dialog.
    """
    sample_rate = int(engine["sampleRate"])
    mode = engine.get("cloningMode") or "v1"
    cfg_value = float(engine["cfgValue"])
    inference_timesteps = int(engine["inferenceTimesteps"])
    should_denoise = bool(denoise or engine.get("denoiseReference"))

    effective_prompt = prompt
    voice_design_id = engine.get("voiceDesignId")
    if voice_design_prompts is not None and voice_design_id in voice_design_prompts:
        effective_prompt = voice_design_prompts[voice_design_id]

    effective_reference_path = reference_path
    if should_denoise:
        denoiser = getattr(model, "denoiser", None)
        if denoiser is not None:
            denoised_path = f"{reference_path}.denoised.wav"
            denoiser.enhance(reference_path, output_path=denoised_path)
            effective_reference_path = denoised_path

    formatted_prompt_text = (
        format_ultimate_prompt_text(prompt_text) if mode == "ultimate" and prompt_text else None
    )
    effective_prompt_wav_path = (
        prepare_continuation_prompt_wav(
            effective_reference_path, f"{effective_reference_path}.prompt.wav"
        )
        if mode == "ultimate" and formatted_prompt_text
        else effective_reference_path
    )

    prompt_cache = None
    tts_model = getattr(model, "tts_model", None)
    build_cache = getattr(tts_model, "build_prompt_cache", None)
    gen_cached = getattr(tts_model, "generate_with_prompt_cache", None)
    if build_cache is not None and gen_cached is not None:
        if "reference_wav_path" in inspect.signature(build_cache).parameters:
            cache_kwargs: dict = {"reference_wav_path": effective_reference_path}
            if mode == "ultimate" and formatted_prompt_text:
                cache_kwargs["prompt_wav_path"] = effective_prompt_wav_path
                cache_kwargs["prompt_text"] = formatted_prompt_text
            prompt_cache = build_cache(**cache_kwargs)

    def synthesize(dialog: Dialog) -> tuple[bytes, float]:
        clean_text = sanitize_leading_parentheses(dialog.text)
        if mode == "ultimate" or effective_prompt is None:
            final_text = clean_text
        else:
            final_text = f"({effective_prompt}) {clean_text}"

        extra_generate_kwargs = badcase_bounds_for(clean_text, mode)
        if mode == "ultimate" and formatted_prompt_text and prompt_cache is None:
            extra_generate_kwargs["prompt_wav_path"] = effective_prompt_wav_path
            extra_generate_kwargs["prompt_text"] = formatted_prompt_text

        torch.manual_seed(dialog.seed)
        if prompt_cache is not None:
            sig_target = getattr(tts_model, "_generate_with_prompt_cache", gen_cached)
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
            wav = _extract_numpy_wav(gen_cached(**call_kwargs))
        else:
            # Single canonical model.generate call tracked by build-voxcpm2-colab-notebook.ts.
            wav = _extract_numpy_wav(
                model.generate(
                    text=final_text,
                    reference_wav_path=effective_reference_path,
                    cfg_value=cfg_value,
                    inference_timesteps=inference_timesteps,
                    **extra_generate_kwargs,
                )
            )
        if len(wav) == 0:
            raise ValueError("the model returned no audio")
        peak = float(abs(wav).max())
        # NaN compares false with everything, so it would pass the silence test.
        if not math.isfinite(peak):
            raise ValueError("the model returned samples that are not numbers")
        if peak <= SILENCE_PEAK:
            raise ValueError("the model returned silence")
        encoded = io.BytesIO()
        soundfile.write(encoded, wav, sample_rate, format=AUDIO_FORMATS[extension], subtype="PCM_16")
        return encoded.getvalue(), len(wav) / sample_rate

    return synthesize
