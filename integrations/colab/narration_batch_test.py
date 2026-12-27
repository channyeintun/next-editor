"""Tests for narration_batch.py with a stand-in model: no GPU and nothing to install.

    python3 integrations/colab/narration_batch_test.py
"""

import base64
import io
import json
import os
import struct
import sys
import tempfile
import unittest
import wave
import zipfile

# Running the tests must not leave compiled files beside the sources.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import narration_batch as nb  # noqa: E402

ENGINE = {
    "model": "openbmb/VoxCPM2",
    "modelRevision": "rev",
    "packageVersion": "2.0.3",
    "voiceDesignId": "burmese-educator-v3",
    "cfgValue": 2,
    "inferenceTimesteps": 10,
    "sampleRate": 48000,
}
LIMITS = {
    "maxTextChars": 2000,
    "maxSeed": 0x7FFFFFFF,
    "referenceSampleRate": 24000,
    "minReferenceSeconds": 5,
    "maxReferenceSeconds": 20,
}


def reference_wav(seconds=6.0, rate=24000, channels=1):
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as writer:
        writer.setnchannels(channels)
        writer.setsampwidth(2)
        writer.setframerate(rate)
        writer.writeframes(b"\x01\x00" * int(seconds * rate) * channels)
    return buffer.getvalue()


def digest(number):
    return f"{number:064x}"


def pack_data(count=3, **overrides):
    data = {
        "format": nb.PACK_FORMAT,
        "version": nb.PACK_VERSION,
        "createdAt": "2026-11-14T03:40:42.000Z",
        "engine": dict(ENGINE),
        "reference": {"sampleRate": 24000, "wavBase64": base64.b64encode(reference_wav()).decode()},
        "dialogs": [
            {"hash": digest(i), "lesson": f"lesson-{i % 2}", "text": f" dialog {i} ", "seed": 8100 + i}
            for i in range(1, count + 1)
        ],
    }
    data.update(overrides)
    return data


class Clock:
    def __init__(self):
        self.now = 0.0

    def __call__(self):
        return self.now


class NotebookSettings(unittest.TestCase):
    def test_generated_settings_execute_in_python(self):
        path = os.path.join(os.path.dirname(__file__), "voxcpm2_narration.ipynb")
        with open(path, encoding="utf-8") as f:
            cells = [cell for cell in json.load(f)["cells"] if cell["cell_type"] == "code"]
        settings = {}
        exec("".join(cells[1]["source"]), settings)
        prompts = settings["VOICE_DESIGN_PROMPTS"]
        self.assertIsNone(prompts["ultimate-continuation-v1"])
        self.assertEqual(prompts["burmese-educator-v3"], settings["VOICE_DESIGN_PROMPT"])
        self.assertEqual(prompts["burmese-educator-v4"], settings["VOICE_DESIGN_PROMPT_V4"])


class LoadPack(unittest.TestCase):
    def test_reads_a_pack_and_trims_its_text(self):
        pack = nb.load_pack(pack_data(), ENGINE, LIMITS)
        self.assertEqual([d.text for d in pack.dialogs], ["dialog 1", "dialog 2", "dialog 3"])
        self.assertEqual(pack.dialogs[0].seed, 8101)
        self.assertEqual(nb.pack_folder_name(pack), "pack-2026-11-14T03-40-42-000Z")

    def test_keeps_one_take_per_hash(self):
        data = pack_data()
        data["dialogs"].append(dict(data["dialogs"][0], lesson="another"))
        self.assertEqual(len(nb.load_pack(data, ENGINE, LIMITS).dialogs), 3)

    def test_an_integer_setting_matches_the_same_number_as_a_float(self):
        nb.load_pack(pack_data(engine=dict(ENGINE, cfgValue=2.0)), ENGINE, LIMITS)

    def test_refuses_what_it_cannot_synthesize_as_asked(self):
        cases = {
            "not a Next Editor": pack_data(format="something-else"),
            "version": pack_data(version=2),
            "voiceDesignId": pack_data(engine=dict(ENGINE, voiceDesignId="burmese-educator-v4")),
            "different versions": pack_data(engine={k: v for k, v in ENGINE.items() if k != "model"}),
            "no dialogs": pack_data(dialogs=[]),
            "request hash": pack_data(dialogs=[{"hash": "../../etc/passwd", "text": "a", "seed": 1}]),
            "characters of text": pack_data(dialogs=[{"hash": digest(1), "text": "x" * 2001, "seed": 1}]),
            "seed": pack_data(dialogs=[{"hash": digest(1), "text": "a", "seed": True}]),
            "no narrator reference": pack_data(reference=None),
            "not valid base64": pack_data(reference={"sampleRate": 24000, "wavBase64": "***"}),
            "not a valid WAV": pack_data(
                reference={"sampleRate": 24000, "wavBase64": base64.b64encode(b"nope").decode()}
            ),
            "mono 24000 Hz": pack_data(
                reference={
                    "sampleRate": 24000,
                    "wavBase64": base64.b64encode(reference_wav(rate=48000)).decode(),
                }
            ),
            "seconds of speech": pack_data(
                reference={
                    "sampleRate": 24000,
                    "wavBase64": base64.b64encode(reference_wav(seconds=2)).decode(),
                }
            ),
        }
        for message, data in cases.items():
            with self.subTest(message), self.assertRaisesRegex(nb.PackError, message):
                nb.load_pack(data, ENGINE, LIMITS)


class Parts(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.out = os.path.join(self.folder.name, "out")
        self.addCleanup(self.folder.cleanup)

    def test_parts_are_numbered_on_and_read_back(self):
        first = nb.write_part(self.out, [(digest(1), b"one"), (digest(2), b"two")], "flac")
        second = nb.write_part(self.out, [(digest(3), b"three")], "flac")
        self.assertEqual(os.path.basename(first), "audio-0001.zip")
        self.assertEqual(os.path.basename(second), "audio-0002.zip")
        self.assertEqual(nb.finished_hashes(self.out), {digest(1), digest(2), digest(3)})
        with zipfile.ZipFile(first) as part:
            self.assertEqual(part.read(f"{digest(1)}.flac"), b"one")
            self.assertEqual(part.getinfo(f"{digest(1)}.flac").compress_type, zipfile.ZIP_STORED)
        self.assertEqual(sorted(os.listdir(self.out)), ["audio-0001.zip", "audio-0002.zip"])
        self.assertFalse([name for name in os.listdir(self.out) if name.endswith(".partial")])

    def test_a_folder_that_does_not_exist_has_no_takes(self):
        self.assertEqual(nb.finished_hashes(self.out), set())

    def test_a_part_that_cannot_be_read_just_now_is_left_in_place(self):
        part = nb.write_part(self.out, [(digest(1), b"one")], "flac")
        real_zipfile = nb.zipfile.ZipFile

        def unreadable(path, *arguments, **options):
            raise OSError(5, "Input/output error")

        nb.zipfile.ZipFile = unreadable
        self.addCleanup(setattr, nb.zipfile, "ZipFile", real_zipfile)
        with self.assertRaisesRegex(OSError, "run step 5 again"):
            nb.finished_hashes(self.out)
        self.assertTrue(os.path.exists(part))
        self.assertFalse(os.path.exists(part + ".bad"))

    def test_a_damaged_part_is_set_aside_and_its_takes_are_pending_again(self):
        pack = nb.load_pack(pack_data(), ENGINE, LIMITS)
        nb.write_part(self.out, [(digest(1), b"one")], "flac")
        damaged = nb.write_part(self.out, [(digest(2), b"two")], "flac")
        with open(damaged, "wb") as part:
            part.write(b"PK\x03\x04 not a whole zip")
        with open(os.path.join(self.out, "requests.json"), "w") as other:
            other.write("{}")
        logged = []
        pending = nb.pending_dialogs(pack, self.out, logged.append)
        self.assertEqual([d.hash for d in pending], [digest(2), digest(3)])
        self.assertTrue(os.path.exists(damaged + ".bad"))
        self.assertIn("Setting aside audio-0002.zip", logged[0])
        # The next part does not reuse the damaged one's number's file.
        self.assertEqual(os.path.basename(nb.write_part(self.out, [(digest(2), b"two")], "flac")), "audio-0002.zip")


class RunBatch(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.out = os.path.join(self.folder.name, "out")
        self.addCleanup(self.folder.cleanup)
        self.pack = nb.load_pack(pack_data(count=7), ENGINE, LIMITS)
        self.clock = Clock()
        self.log = []

    def synthesizer(self, fail=(), interrupt_at=None, seconds_each=4.0):
        def synthesize(dialog):
            if dialog.hash == interrupt_at:
                raise KeyboardInterrupt
            if dialog.hash in fail:
                raise RuntimeError("CUDA out of memory")
            self.clock.now += 10.0
            return dialog.text.encode(), seconds_each

        return synthesize

    def run_batch(self, dialogs, **options):
        return nb.run_batch(
            dialogs, self.out, clock=self.clock, log=self.log.append, part_dialogs=3, **options
        )

    def test_writes_a_part_every_few_dialogs_and_the_rest_at_the_end(self):
        summary = self.run_batch(list(self.pack.dialogs), synthesize=self.synthesizer())
        self.assertEqual(summary.synthesized, 7)
        self.assertEqual([os.path.basename(p) for p in summary.parts], ["audio-0001.zip", "audio-0002.zip", "audio-0003.zip"])
        self.assertIsNone(summary.stopped)
        self.assertEqual(summary.speed, 2.5)
        self.assertEqual(summary.characters, sum(len(d.text) for d in self.pack.dialogs))
        self.assertEqual(nb.seconds_for(2 * summary.characters, summary), 140.0)
        self.assertEqual(nb.duration(140.0), "2 min")
        self.assertEqual(nb.duration(3 * 3600 + 5 * 60), "3 h 05 min")
        self.assertEqual(nb.pending_dialogs(self.pack, self.out), [])
        self.assertIn("[7/7]", self.log[-1])
        self.assertIn("(2.5x)", self.log[-1])
        self.assertIn("Synthesized 7 dialogs", nb.describe(summary, self.out))

    def test_writes_a_part_when_enough_time_has_passed(self):
        summary = nb.run_batch(
            list(self.pack.dialogs)[:2],
            self.out,
            self.synthesizer(),
            part_dialogs=100,
            part_seconds=10,
            clock=self.clock,
            log=self.log.append,
        )
        self.assertEqual(len(summary.parts), 2)

    def test_a_dialog_that_fails_is_reported_and_the_batch_goes_on(self):
        summary = self.run_batch(list(self.pack.dialogs), synthesize=self.synthesizer(fail={digest(2)}))
        self.assertEqual(summary.synthesized, 6)
        self.assertEqual([(d.hash, reason) for d, reason in summary.failed], [(digest(2), "RuntimeError: CUDA out of memory")])
        self.assertEqual([d.hash for d in nb.pending_dialogs(self.pack, self.out)], [digest(2)])
        self.assertIn("1 dialog(s) failed", nb.describe(summary, self.out))

    def test_failures_in_a_row_end_the_run_with_what_it_has(self):
        fail = {digest(i) for i in range(3, 8)}
        summary = self.run_batch(
            list(self.pack.dialogs), synthesize=self.synthesizer(fail=fail), max_consecutive_failures=3
        )
        self.assertEqual(summary.stopped, "3 dialogs failed in a row")
        self.assertEqual(summary.synthesized, 2)
        self.assertEqual(nb.finished_hashes(self.out), {digest(1), digest(2)})

    def test_an_interrupt_keeps_what_was_synthesized_and_a_second_run_goes_on(self):
        first = self.run_batch(list(self.pack.dialogs), synthesize=self.synthesizer(interrupt_at=digest(5)))
        self.assertEqual(first.stopped, "interrupted")
        self.assertEqual(first.synthesized, 4)
        pending = nb.pending_dialogs(self.pack, self.out)
        self.assertEqual([d.hash for d in pending], [digest(5), digest(6), digest(7)])
        second = self.run_batch(pending, synthesize=self.synthesizer())
        self.assertEqual(second.synthesized, 3)
        self.assertEqual(nb.pending_dialogs(self.pack, self.out), [])
        self.assertEqual(os.path.basename(second.parts[0]), "audio-0003.zip")

    def test_a_folder_that_stops_taking_writes_ends_the_run_and_says_what_to_do(self):
        real_write = nb.write_part
        writes = []

        def failing_write(out_dir, takes, extension):
            writes.append(len(takes))
            if len(writes) == 2:
                raise OSError(107, "Transport endpoint is not connected")
            return real_write(out_dir, takes, extension)

        nb.write_part = failing_write
        self.addCleanup(setattr, nb, "write_part", real_write)
        summary = self.run_batch(list(self.pack.dialogs), synthesize=self.synthesizer())
        # One good part of three, then the failed write: no second try on the way out.
        self.assertEqual(writes, [3, 3])
        self.assertEqual(summary.synthesized, 3)
        self.assertIn("the last 3 take(s) were not saved", summary.stopped)
        self.assertIn("run step 5 again", summary.stopped)
        self.assertEqual(len(nb.pending_dialogs(self.pack, self.out)), 4)
        self.assertIn("Stopped early: could not write", nb.describe(summary, self.out))

    def test_refuses_an_unknown_audio_format(self):
        with self.assertRaisesRegex(ValueError, "unknown audio format"):
            nb.run_batch([], self.out, self.synthesizer(), extension="mp3")

    def test_with_the_lessons_progress_a_part_ends_where_a_lesson_does(self):
        pack = lesson_pack({"a": 4, "b": 2, "c": 1})
        progress = nb.LessonProgress(pack.dialogs)
        summary = self.run_batch(list(pack.dialogs), synthesize=self.synthesizer(), lessons=progress)
        # Three dialogs, then the lesson's fourth; then each of the short lessons.
        self.assertEqual([takes_in(path) for path in summary.parts], [3, 1, 2, 1])
        finished = [line for line in self.log if "all its audio is written" in line]
        self.assertEqual(
            finished,
            [
                "a: all its audio is written (1 of 3 lessons).",
                "b: all its audio is written (2 of 3 lessons).",
                "c: all its audio is written (3 of 3 lessons).",
            ],
        )
        # A lesson is named only once its last take is in a part.
        self.assertLess(self.log.index(finished[0]), self.log.index(next(line for line in self.log if line.startswith("[5/7]"))))
        self.assertEqual(progress.complete, 3)
        with open(os.path.join(self.out, nb.PROGRESS_FILE), encoding="utf-8") as kept:
            self.assertIn("All 3 lessons have all their audio (7 dialogs).", kept.read())

    def test_a_lesson_with_a_failed_dialog_is_not_called_finished(self):
        pack = lesson_pack({"a": 2, "b": 2})
        progress = nb.LessonProgress(pack.dialogs)
        summary = self.run_batch(
            list(pack.dialogs), synthesize=self.synthesizer(fail={digest(2)}), lessons=progress
        )
        self.assertEqual(summary.synthesized, 3)
        self.assertEqual(progress.lessons, [("a", 1, 2), ("b", 2, 2)])
        self.assertFalse([line for line in self.log if line.startswith("a: all its audio")])
        self.assertIn("b: all its audio is written (1 of 2 lessons).", self.log)

    def test_a_later_run_counts_what_the_parts_already_hold(self):
        pack = lesson_pack({"a": 2, "b": 2})
        self.run_batch(list(pack.dialogs)[:3], synthesize=self.synthesizer())
        pending, progress = nb.pack_state(pack, self.out)
        self.assertEqual([d.hash for d in pending], [digest(4)])
        self.assertEqual(progress.lessons, [("a", 2, 2), ("b", 1, 2)])
        self.run_batch(pending, synthesize=self.synthesizer(), lessons=progress)
        self.assertEqual(self.log[-1], "b: all its audio is written (2 of 2 lessons).")
        self.assertEqual(nb.pack_state(pack, self.out)[1].complete, 2)

    def test_a_shared_dialog_that_fails_leaves_both_its_lessons_unfinished(self):
        pack = nb.load_pack(
            pack_data(
                dialogs=[
                    {"hash": digest(1), "lesson": "a", "sharedWith": ["b"], "text": "hello", "seed": 1},
                    {"hash": digest(2), "lesson": "a", "text": "only in a", "seed": 1},
                    {"hash": digest(3), "lesson": "b", "text": "only in b", "seed": 1},
                ]
            ),
            ENGINE,
            LIMITS,
        )
        progress = nb.LessonProgress(pack.dialogs)
        self.run_batch(list(pack.dialogs), synthesize=self.synthesizer(fail={digest(1)}), lessons=progress)
        self.assertEqual(progress.lessons, [("a", 1, 2), ("b", 1, 2)])
        self.assertFalse([line for line in self.log if "all its audio" in line])
        self.assertIn("0 of 2 lessons have all their audio (2 of 4 dialogs).", nb.describe_lessons(progress))

    def test_an_interrupt_after_a_part_is_written_does_not_write_it_again(self):
        pack = lesson_pack({"a": 2})
        progress = nb.LessonProgress(pack.dialogs)
        real_write = nb.write_progress
        interrupts = []

        def interrupted_write(out_dir, lessons):
            if not interrupts:
                interrupts.append(True)
                raise KeyboardInterrupt
            real_write(out_dir, lessons)

        nb.write_progress = interrupted_write
        self.addCleanup(setattr, nb, "write_progress", real_write)
        summary = self.run_batch(list(pack.dialogs), synthesize=self.synthesizer(), lessons=progress)
        self.assertEqual(summary.stopped, "interrupted")
        self.assertEqual([os.path.basename(path) for path in summary.parts], ["audio-0001.zip"])
        self.assertEqual(sorted(name for name in os.listdir(self.out) if name.endswith(".zip")), ["audio-0001.zip"])
        self.assertEqual(nb.pending_dialogs(pack, self.out), [])

    def test_a_write_that_fails_names_no_lesson_finished(self):
        pack = lesson_pack({"a": 1})
        progress = nb.LessonProgress(pack.dialogs)

        def failing_write(out_dir, takes, extension):
            raise OSError(107, "Transport endpoint is not connected")

        real_write = nb.write_part
        nb.write_part = failing_write
        self.addCleanup(setattr, nb, "write_part", real_write)
        summary = self.run_batch(list(pack.dialogs), synthesize=self.synthesizer(), lessons=progress)
        self.assertIn("could not write", summary.stopped)
        self.assertEqual(progress.complete, 0)
        self.assertFalse([line for line in self.log if "all its audio" in line])


def lesson_pack(sizes):
    """A pack whose lessons follow one another, as the studio exports them."""
    dialogs, number = [], 0
    for lesson, size in sizes.items():
        for _ in range(size):
            number += 1
            dialogs.append({"hash": digest(number), "lesson": lesson, "text": f"dialog {number}", "seed": number})
    return nb.load_pack(pack_data(dialogs=dialogs), ENGINE, LIMITS)


def takes_in(path):
    with zipfile.ZipFile(path) as part:
        return len(part.namelist())


class Lessons(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.out = os.path.join(self.folder.name, "out")
        self.addCleanup(self.folder.cleanup)

    def test_counts_the_takes_of_each_lesson_in_the_packs_order(self):
        pack = lesson_pack({"one": 2, "two": 3, "three": 1})
        progress = nb.LessonProgress(pack.dialogs, {digest(1), digest(2), digest(3), "f" * 64})
        self.assertEqual(progress.lessons, [("one", 2, 2), ("two", 1, 3), ("three", 0, 1)])
        self.assertEqual(progress.complete, 1)
        # The same take twice counts once; a take that completes a lesson names it.
        self.assertEqual(progress.add([digest(3), digest(4)]), [])
        self.assertTrue(progress.completes([digest(5)]))
        self.assertFalse(progress.completes([digest(4)]))
        self.assertEqual(progress.add([digest(5), digest(6)]), ["two", "three"])
        self.assertEqual(progress.complete, 3)

    def test_says_which_lessons_have_all_their_audio(self):
        pack = lesson_pack({"l1": 2, "l2": 2, "l3": 3, "l4": 1, "l5": 1})
        progress = nb.LessonProgress(pack.dialogs, {digest(i) for i in range(1, 7)})
        self.assertEqual(
            nb.describe_lessons(progress),
            "2 of 5 lessons have all their audio (6 of 9 dialogs).\n"
            "  complete: l1 ... l2 (2 lessons)\n"
            "  2 of 3 dialogs: l3\n"
            "  no audio yet: l4 ... l5 (2 lessons)",
        )
        progress.add({digest(7)})
        self.assertIn("  complete: l1 ... l3 (3 lessons)\n  no audio yet: l4 ... l5", nb.describe_lessons(progress))
        progress.add({digest(8), digest(9)})
        self.assertEqual(nb.describe_lessons(progress), "All 5 lessons have all their audio (9 dialogs).")

    def test_one_lesson_alone_is_named_without_a_range(self):
        pack = lesson_pack({"l1": 1, "l2": 1})
        progress = nb.LessonProgress(pack.dialogs, {digest(1)})
        self.assertEqual(
            nb.describe_lessons(progress),
            "1 of 2 lessons have all their audio (1 of 2 dialogs).\n"
            "  complete: l1\n"
            "  no audio yet: l2",
        )

    def test_a_pack_of_one_lesson_is_told_in_the_singular(self):
        pack = lesson_pack({"only": 2})
        progress = nb.LessonProgress(pack.dialogs, {digest(1)})
        self.assertEqual(nb.describe_lessons(progress), "The one lesson, only, has 1 of its 2 dialogs.")
        progress.add({digest(2)})
        self.assertEqual(nb.describe_lessons(progress), "The one lesson, only, has all its audio (2 dialogs).")
        single = nb.LessonProgress(lesson_pack({"only": 1}).dialogs, {digest(1)})
        self.assertEqual(nb.describe_lessons(single), "The one lesson, only, has all its audio (1 dialog).")
        self.assertEqual(nb.counted(1, "lesson"), "1 lesson")
        self.assertEqual(nb.counted(0, "lesson"), "0 lessons")

    def test_a_dialog_two_lessons_share_counts_for_each_of_them(self):
        # The studio files a shared dialog under the first lesson and names the others.
        pack = nb.load_pack(
            pack_data(
                dialogs=[
                    {"hash": digest(1), "lesson": "a", "sharedWith": ["b", "a", "b", 7], "text": "hello", "seed": 1},
                    {"hash": digest(2), "lesson": "a", "text": "only in a", "seed": 1},
                    {"hash": digest(3), "lesson": "b", "text": "only in b", "seed": 1},
                ]
            ),
            ENGINE,
            LIMITS,
        )
        self.assertEqual(pack.dialogs[0].lessons, ("a", "b"))
        progress = nb.LessonProgress(pack.dialogs, {digest(2), digest(3)})
        # Neither lesson is whole while the take they share is missing.
        self.assertEqual(progress.lessons, [("a", 1, 2), ("b", 1, 2)])
        self.assertEqual(progress.complete, 0)
        self.assertTrue(progress.completes([digest(1)]))
        self.assertEqual(progress.add([digest(1)]), ["a", "b"])

    def test_the_same_hash_under_two_lessons_is_one_dialog_that_both_need(self):
        pack = nb.load_pack(
            pack_data(
                dialogs=[
                    {"hash": digest(1), "lesson": "a", "text": "hello", "seed": 1},
                    {"hash": digest(1), "lesson": "b", "text": "hello", "seed": 1},
                    {"hash": digest(2), "lesson": "c", "sharedWith": ["a"], "text": "bye", "seed": 1},
                ]
            ),
            ENGINE,
            LIMITS,
        )
        self.assertEqual([d.lessons for d in pack.dialogs], [("a", "b"), ("c", "a")])
        # A lesson with no dialog filed under it comes after those that have one.
        self.assertEqual(nb.LessonProgress(pack.dialogs).lessons, [("a", 0, 2), ("c", 0, 1), ("b", 0, 1)])

    def test_keeps_the_progress_beside_the_parts_and_never_fails_for_it(self):
        pack = lesson_pack({"l1": 1, "l2": 1})
        nb.write_progress(self.out, nb.LessonProgress(pack.dialogs, {digest(1)}))
        with open(os.path.join(self.out, nb.PROGRESS_FILE), encoding="utf-8") as kept:
            text = kept.read()
        self.assertIn("1 of 2 lessons have all their audio", text)
        self.assertIn("not one lesson", text)
        self.assertEqual(os.listdir(self.out), [nb.PROGRESS_FILE])
        # The progress file is not a part: it changes nothing about what is finished.
        self.assertEqual(nb.finished_hashes(self.out), set())
        blocked = os.path.join(self.folder.name, "a-file")
        with open(blocked, "w") as other:
            other.write("")
        nb.write_progress(os.path.join(blocked, "inside"), nb.LessonProgress(pack.dialogs))


class FakeWave(list):
    """Stands in for the model's numpy array: len(), abs() and max() are all it is asked."""

    def __abs__(self):
        return FakeWave(abs(sample) for sample in self)

    def max(self):
        return max(iter(self))


class MakeSynthesizer(unittest.TestCase):
    def setUp(self):
        outer = self
        self.calls = []
        self.seeds = []
        self.written = []
        self.wave = FakeWave([0.0, 0.5, -0.25] * 16000)

        class Model:
            def generate(self, **arguments):
                outer.calls.append(arguments)
                return outer.wave

        class Torch:
            @staticmethod
            def manual_seed(seed):
                outer.seeds.append(seed)

        class SoundFile:
            @staticmethod
            def write(target, wav, rate, format, subtype):  # noqa: A002 - soundfile's own name
                outer.written.append((rate, format, subtype))
                target.write(b"encoded")

        self.synthesize = lambda extension="flac": nb.make_synthesizer(
            Model(),
            torch=Torch,
            soundfile=SoundFile,
            reference_path="/tmp/reference.wav",
            prompt="Speak plainly",
            engine=ENGINE,
            extension=extension,
        )
        self.dialog = nb.Dialog(hash=digest(1), lesson="lesson", text="မင်္ဂလာပါ", seed=8101)

    def test_asks_the_model_as_the_hosted_synthesizer_does(self):
        audio, seconds = self.synthesize()(self.dialog)
        self.assertEqual((audio, seconds), (b"encoded", 1.0))
        self.assertEqual(self.seeds, [8101])
        self.assertEqual(
            self.calls,
            [
                {
                    "text": "(Speak plainly) မင်္ဂလာပါ",
                    "reference_wav_path": "/tmp/reference.wav",
                    "cfg_value": 2.0,
                    "inference_timesteps": 10,
                }
            ],
        )
        self.assertEqual(self.written, [(48000, "FLAC", "PCM_16")])
        self.synthesize("wav")(self.dialog)
        self.assertEqual(self.written[-1], (48000, "WAV", "PCM_16"))

    def test_refuses_an_empty_or_silent_take(self):
        self.wave = FakeWave([])
        with self.assertRaisesRegex(ValueError, "no audio"):
            self.synthesize()(self.dialog)
        self.wave = FakeWave([0.001, -0.002])
        with self.assertRaisesRegex(ValueError, "silence"):
            self.synthesize()(self.dialog)
        # What a model that overflowed returns: it must not pass for sound.
        self.wave = FakeWave([float("nan")] * 100)
        with self.assertRaisesRegex(ValueError, "not numbers"):
            self.synthesize()(self.dialog)
        self.wave = FakeWave([0.2, float("inf")])
        with self.assertRaisesRegex(ValueError, "not numbers"):
            self.synthesize()(self.dialog)

    def test_reuses_prompt_cache_and_denoises_reference_once_across_dialogs(self):
        import hashlib

        outer = self
        denoise_calls = []
        cache_calls = []
        cached_gen_calls = []

        class Denoiser:
            def enhance(self, src, output_path):
                denoise_calls.append((src, output_path))

        class TtsModel:
            def build_prompt_cache(
                self, *, reference_wav_path=None, prompt_wav_path=None, prompt_text=None
            ):
                cache_calls.append((reference_wav_path, prompt_wav_path, prompt_text))
                return {"mode": "ref_continuation"}

            def generate_with_prompt_cache(
                self,
                *,
                target_text,
                prompt_cache,
                cfg_value,
                inference_timesteps,
                retry_badcase=True,
                retry_badcase_max_times=3,
                retry_badcase_ratio_threshold=6.0,
                max_len=4096,
            ):
                cached_gen_calls.append(
                    {
                        "target_text": target_text,
                        "prompt_cache": prompt_cache,
                        "cfg_value": cfg_value,
                        "inference_timesteps": inference_timesteps,
                        "retry_badcase_ratio_threshold": retry_badcase_ratio_threshold,
                        "max_len": max_len,
                    }
                )
                return (outer.wave, None, None)

        class CachedModel:
            denoiser = Denoiser()
            tts_model = TtsModel()

            def generate(self, **kwargs):
                raise AssertionError(f"should use prompt_cache instead of generate({kwargs})")

        class Torch:
            @staticmethod
            def manual_seed(seed):
                outer.seeds.append(seed)

        class SoundFile:
            @staticmethod
            def write(target, wav, rate, format, subtype):  # noqa: A002
                target.write(b"encoded")

        prompt_text = "မင်္ဂလာပါ။"
        prompt_sha = hashlib.sha256(prompt_text.encode("utf-8")).hexdigest()
        ultimate_engine = {
            **ENGINE,
            "voiceDesignId": "ultimate-continuation-v1",
            "cloningMode": "ultimate",
            "cfgValue": 2.4,
            "inferenceTimesteps": 16,
            "referenceTranscriptSha256": prompt_sha,
            "denoiseReference": True,
            "textPrepVersion": 1,
        }
        supported = {
            "burmese-educator-v3": "v3 prompt",
            "burmese-educator-v4": "v4 prompt",
            "ultimate-continuation-v1": None,
        }
        pack = nb.load_pack(
            pack_data(
                engine=ultimate_engine,
                reference={
                    "sampleRate": 24000,
                    "wavBase64": base64.b64encode(reference_wav()).decode(),
                    "promptText": prompt_text,
                },
            ),
            ENGINE,
            {**LIMITS, "maxPromptTextChars": 500},
            supported_voice_designs=supported,
        )
        self.assertEqual(pack.prompt_text, prompt_text)
        self.assertTrue(pack.denoise_reference)

        # Mismatched transcript SHA-256 is rejected.
        with self.assertRaisesRegex(nb.PackError, "referenceTranscriptSha256"):
            nb.load_pack(
                pack_data(
                    engine=ultimate_engine,
                    reference={
                        "sampleRate": 24000,
                        "wavBase64": base64.b64encode(reference_wav()).decode(),
                        "promptText": "wrong transcript",
                    },
                ),
                ENGINE,
                {**LIMITS, "maxPromptTextChars": 500},
                supported_voice_designs=supported,
            )

        synth = nb.make_synthesizer(
            CachedModel(),
            torch=Torch,
            soundfile=SoundFile,
            reference_path="/tmp/reference.wav",
            prompt="v3 prompt",
            engine=pack.engine,
            prompt_text=pack.prompt_text,
            denoise=pack.denoise_reference,
            voice_design_prompts=supported,
        )
        d1 = nb.Dialog(hash=digest(1), lesson="l", text="(နမူနာ) မင်္ဂလာပါ။", seed=1)
        d2 = nb.Dialog(hash=digest(2), lesson="l", text="ဒုတိယ စာကြောင်းပါ။", seed=2)
        synth(d1)
        synth(d2)

        self.assertEqual(len(denoise_calls), 1)
        self.assertEqual(
            cache_calls,
            [
                (
                    "/tmp/reference.wav.denoised.wav",
                    "/tmp/reference.wav.denoised.wav",
                    f"{prompt_text} ",
                )
            ],
        )
        self.assertEqual(len(cached_gen_calls), 2)
        self.assertEqual(cached_gen_calls[0]["target_text"], "နမူနာ၊ မင်္ဂလာပါ။")
        self.assertEqual(cached_gen_calls[0]["cfg_value"], 2.4)
        self.assertEqual(cached_gen_calls[0]["inference_timesteps"], 16)
        self.assertEqual(
            cached_gen_calls[0]["retry_badcase_ratio_threshold"], nb.BURMESE_RATIO_THRESHOLD
        )

    def test_ultimate_prompt_boundary_padding_and_punctuation(self):
        self.assertEqual(nb.format_ultimate_prompt_text("မင်္ဂလာပါ"), "မင်္ဂလာပါ။ ")
        self.assertEqual(nb.format_ultimate_prompt_text("မင်္ဂလာပါ။"), "မင်္ဂလာပါ။ ")
        self.assertEqual(nb.format_ultimate_prompt_text("Hello world"), "Hello world. ")

        with tempfile.TemporaryDirectory() as directory:
            src = os.path.join(directory, "ref.wav")
            dst = os.path.join(directory, "ref.prompt.wav")
            sample_rate = 24_000
            samples = [10_000] * sample_rate  # 1.0 s constant voiced tone
            with wave.open(src, "wb") as writer:
                writer.setnchannels(1)
                writer.setsampwidth(2)
                writer.setframerate(sample_rate)
                writer.writeframes(struct.pack(f"<{len(samples)}h", *samples))

            out_path = nb.prepare_continuation_prompt_wav(src, dst)
            self.assertEqual(out_path, dst)
            with wave.open(dst, "rb") as reader:
                padded_frames = reader.readframes(reader.getnframes())
            unpacked = struct.unpack(f"<{len(padded_frames) // 2}h", padded_frames)
            expected_silence = int(sample_rate * nb.PROMPT_TRAILING_SILENCE_MS / 1000)
            self.assertEqual(len(unpacked), sample_rate + expected_silence)
            # Last 480 ms is pure silence and the 20 ms edge fades down smoothly.
            self.assertEqual(max(abs(x) for x in unpacked[-expected_silence:]), 0)
            self.assertLess(abs(unpacked[sample_rate - 1]), 500)


if __name__ == "__main__":
    unittest.main()
