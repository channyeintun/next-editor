"""Exercise Colab transport, checkpoint recovery and the local HTTP boundary without a GPU."""

import contextlib
import io
import json
import shutil
import tempfile
import threading
import unittest
from http.client import HTTPConnection
from pathlib import Path

import colab_runner as runner
import narration_batch as batch
from narration_batch_test import digest, pack_data
from studio_bridge import StudioServer


def requests(n=3):
    settings, _ = runner.notebook()
    return pack_data(n, engine=settings["ENGINE"].copy())


class Runtime:
    """Simulate just VM provisioning and transport. Run the actual remote chunk program."""

    def __init__(self, directory):
        self.directory = directory
        self.uploads = []
        self.calls = []
        self.remote = directory / "remote.zip"
        self.failed = None
        self.audio = b"fLaCtest"

    def synthesize(self, dialog):
        if dialog.hash == self.failed:
            raise ValueError("bad take")
        return self.audio, 0.1

    def __call__(self, action, flag, name, *args, **kwargs):
        assert flag == "-s" and name.startswith("ne-")
        self.calls.append((action, name))
        if action == "new":
            assert args == ("--gpu", "T4")
            self.folder = self.directory / name
        elif action == "upload":
            assert args[1] == runner.REMOTE_REQUESTS
            pack = runner.validate(json.loads(Path(args[0]).read_text()))
            self.uploads.append([d.hash for d in pack.dialogs])
            self.namespace = {
                "todo": pack.dialogs,
                "OUT_DIR": str(self.folder),
                "AUDIO_FORMAT": "flac",
                "synthesize": self.synthesize,
                "run_batch": batch.run_batch,
                "shutil": shutil,
                "describe": batch.describe,
            }
        elif action == "exec":
            assert args[:3] == ("--timeout", "900", "-f")
            code = Path(args[-1]).read_text()
            compile(code, "<remote>", "exec")
            if "VoxCPM.from_pretrained" in code:
                assert runner.REMOTE_REQUESTS in code
                assert 'SAVE_TO = "runtime"' in code
                assert "trial = run_batch(" not in code
            else:
                with contextlib.redirect_stdout(io.StringIO()):
                    # Run our chunk program against the fake kernel and local test paths.
                    exec(code.replace(runner.REMOTE_AUDIO, str(self.remote)), self.namespace)  # noqa: S102
        elif action == "download":
            assert args[0] == runner.REMOTE_AUDIO
            shutil.copyfile(self.remote, args[1])
        else:
            assert action == "stop"


class RunnerTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.cli = Runtime(self.root)
        self.saved = []

    def run_pack(self, data, **kwargs):
        return runner.run(
            data,
            root=self.root,
            invoke=self.cli,
            report=lambda _: None,
            saved=lambda path, n: self.saved.append(n),
            **kwargs,
        )

    def test_chunks_resume_and_release_only_our_session(self):
        data = requests(12)
        folder = self.run_pack(data, cancelled=lambda: bool(self.saved))
        self.assertEqual(self.saved, [2])
        self.assertEqual(self.cli.calls[-1], ("stop", self.cli.calls[0][1]))
        data["createdAt"] = "exported again"
        self.assertEqual(self.run_pack(data), folder)
        self.assertEqual(self.saved, [2, 2, 8, 2])
        self.assertEqual(self.cli.uploads[-1], [digest(i) for i in range(3, 13)])
        self.assertEqual(batch.finished_hashes(str(folder)), set(self.cli.uploads[0]))
        self.assertEqual(self.cli.calls[-1][0], "stop")
        calls = len(self.cli.calls)
        self.run_pack(data)
        self.assertEqual(len(self.cli.calls), calls)

    def test_preserves_the_good_take_after_a_failure(self):
        self.cli.failed = digest(1)
        with self.assertRaisesRegex(RuntimeError, "Some dialogs failed"):
            self.run_pack(requests())
        self.assertEqual(self.saved, [1])
        self.assertEqual(self.cli.calls[-1][0], "stop")
        self.cli.failed = None
        self.run_pack(requests())
        self.assertEqual(self.cli.uploads[-1], [digest(1), digest(3)])

    def test_damaged_checkpoint_does_not_lose_other_parts(self):
        data = requests()
        folder = self.run_pack(data)
        (folder / "audio-0001.zip").write_bytes(b"incomplete")
        self.run_pack(data)
        self.assertEqual(self.cli.uploads[-1], [digest(1), digest(2)])
        self.assertEqual(len(list(folder.glob("*.bad-*"))), 1)
        self.assertEqual(batch.finished_hashes(str(folder)), set(self.cli.uploads[0]))

    def test_no_gpu_for_invalid_pack_or_missing_adapter(self):
        for invalid in ({}, requests()):
            if invalid:
                invalid["engine"]["loraId"] = "custom"
            with self.assertRaises(batch.PackError):
                self.run_pack(invalid)
        self.assertFalse(self.cli.calls)

    def test_bad_download_does_not_publish_or_leave_the_gpu_running(self):
        self.cli.audio = b"not audio"
        with self.assertRaisesRegex(ValueError, "invalid FLAC"):
            self.run_pack(requests())
        self.assertFalse(self.saved)
        self.assertEqual(self.cli.calls[-1][0], "stop")
        with self.assertRaisesRegex(ValueError, "Unexpected"):
            runner.checked_hashes(self.cli.remote, {digest(99)})


class BridgeTest(unittest.TestCase):
    def setUp(self):
        self.entered = threading.Event()

        def wait_for_stop(data, report, saved, cancelled):
            self.entered.set()
            self.server.job.stop.wait(timeout=3)

        self.server = StudioServer(wait_for_stop)
        thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def request(self, method, path, data=None, origin="https://nexteditor.dev", auth=True):
        with contextlib.closing(HTTPConnection(*self.server.server_address, timeout=3)) as client:
            headers = {"Origin": origin, "Content-Type": "application/json"}
            if auth:
                headers["Authorization"] = "Bearer " + self.server.key
            client.request(method, path, json.dumps(data) if data is not None else None, headers)
            response = client.getresponse()
            return response.status, response.read()

    def test_pairing_one_job_and_cancellation(self):
        self.assertEqual(self.request("OPTIONS", "/job", auth=False)[0], 204)
        self.assertEqual(self.request("GET", "/job", auth=False)[0], 401)
        self.assertEqual(self.request("POST", "/job", {}, origin="https://example.org")[0], 403)
        self.assertEqual(self.request("POST", "/job", {})[0], 400)
        status, body = self.request("POST", "/job", requests())
        self.assertEqual(status, 202)
        self.assertNotIn(b"wavBase64", body)
        self.assertTrue(self.entered.wait(timeout=2))
        self.assertEqual(self.request("POST", "/job", requests())[0], 409)
        self.assertEqual(self.request("GET", "/audio/../requests.json")[0], 404)
        self.assertEqual(self.request("POST", "/stop/other")[0], 404)
        self.assertEqual(self.request("POST", "/stop/" + json.loads(body)["id"])[0], 202)
        self.server.job.worker.join(timeout=2)
        self.assertEqual(json.loads(self.request("GET", "/job")[1])["phase"], "stopped")


if __name__ == "__main__":
    unittest.main()
