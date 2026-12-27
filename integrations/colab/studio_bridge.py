"""Local Studio companion. One job at a time, on loopback only."""

import json
import re
import secrets
import shutil
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import colab_runner
from narration_batch import PackError

ORIGINS = {"https://nexteditor.dev", "http://localhost:5173", "http://127.0.0.1:5173"}
MAX_PACK_BYTES = 32 * 1024 * 1024


class Job:
    def __init__(self, data, run):
        pack = colab_runner.validate(data)
        self.id = secrets.token_hex(12)
        self.stop = threading.Event()
        self.lock = threading.Lock()
        self.parts = []
        self.state = {
            "id": self.id,
            "phase": "running",
            "total": len(pack.dialogs),
            "done": 0,
            "message": "Starting Colab.",
            "parts": 0,
        }
        self.worker = threading.Thread(target=self.execute, args=(run, data), daemon=False)

    def snapshot(self):
        with self.lock:
            return self.state.copy()

    def report(self, message):
        print(message, flush=True)
        with self.lock:
            self.state.update(message=message)

    def saved(self, path, count):
        with self.lock:
            self.parts.append(path)
            self.state.update(parts=len(self.parts), done=self.state["done"] + count)

    def execute(self, run, data):
        try:
            run(data, report=self.report, saved=self.saved, cancelled=self.stop.is_set)
            phase = "complete" if self.state["done"] == self.state["total"] else "stopped"
            message = "Audio saved." if phase == "complete" else "Stopped after the last checkpoint."
        except Exception as error:  # noqa: BLE001 - the thread must always leave the running state
            phase = "error"
            print(f"Colab job failed: {error}", flush=True)
            message = str(error) if isinstance(error, RuntimeError) else "Check the helper terminal."
        with self.lock:
            self.state.update(phase=phase, message=message)


class StudioServer(ThreadingHTTPServer):
    def __init__(self, run=colab_runner.run):
        self.run = run
        self.key = secrets.token_urlsafe(24)
        self.job = None
        self.lock = threading.Lock()
        super().__init__(("127.0.0.1", 0), Handler)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, status, body=None, *, cors=True):
        self.send_response(status)
        if cors:
            self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
            self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Private-Network", "true")
            self.send_header("Vary", "Origin")
        self.send_header("Cache-Control", "no-store")
        if isinstance(body, dict):
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps(body).encode())
        elif body is not None:
            self.send_header("Content-Type", "application/zip")
            self.send_header("Content-Length", str(body.stat().st_size))
            self.end_headers()
            with body.open("rb") as part:
                shutil.copyfileobj(part, self.wfile)
        else:
            self.end_headers()

    def handle_request(self):
        if (
            self.headers.get("Origin") not in ORIGINS
            or self.headers.get("Host") != f"127.0.0.1:{self.server.server_port}"
        ):
            return self.reply(403, cors=False)
        if self.command == "OPTIONS":
            return self.reply(204)
        auth = self.headers.get("Authorization", "")
        if not secrets.compare_digest(auth.encode(), f"Bearer {self.server.key}".encode()):
            return self.reply(401, {"error": "Check the pairing code in the helper terminal."})
        job = self.server.job
        if self.command == "GET" and self.path == "/job":
            return self.reply(200, job.snapshot() if job else {"phase": "idle"})
        if self.command == "POST" and self.path == "/job":
            return self.start_job()
        if job and self.command == "POST" and self.path == f"/stop/{job.id}":
            job.stop.set()
            return self.reply(202, job.snapshot())
        if job and self.command == "GET":
            part = re.fullmatch(rf"/audio/{job.id}/([0-9]{{1,7}})", self.path)
            if part and int(part[1]) < len(job.parts):
                return self.reply(200, job.parts[int(part[1])])
        return self.reply(404, {"error": "This Colab job is no longer available."})

    def start_job(self):
        length = self.headers.get("Content-Length", "")
        if not re.fullmatch(r"[0-9]{1,8}", length) or not 0 < int(length) <= MAX_PACK_BYTES:
            return self.reply(413, {"error": "Choose a smaller set of lessons (32 MB maximum)."})
        if self.headers.get_content_type() != "application/json":
            return self.reply(415)
        try:
            data = json.loads(self.rfile.read(int(length)))
            with self.server.lock:
                if self.server.job and self.server.job.worker.is_alive():
                    return self.reply(409, {"error": "A Colab job is running. Use Reconnect."})
                job = Job(data, self.server.run)
                self.server.job = job
                job.worker.start()
            return self.reply(202, job.snapshot())
        except (PackError, ValueError, TypeError) as error:
            return self.reply(
                400, {"error": str(error) if isinstance(error, PackError) else "Invalid request pack."}
            )

    do_GET = do_POST = do_OPTIONS = handle_request


if __name__ == "__main__":
    with StudioServer() as server:
        print("Studio → Workflow → Narrate on Google Colab → Automatic")
        print(f"Pairing code: {server.server_port}.{server.key}", flush=True)
        print("Leave this terminal open. Press Ctrl+C to stop after the current part.")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            if server.job and server.job.worker.is_alive():
                server.job.stop.set()
                print("Finishing the current part and releasing the GPU…")
                server.job.worker.join()
