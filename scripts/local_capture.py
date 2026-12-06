"""Serve the static app and a fixed-recipient Mailpit test on loopback only."""

import argparse
from contextlib import contextmanager
from email.message import EmailMessage
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import smtplib
import socket
import subprocess
import threading
import time
from urllib.request import ProxyHandler, build_opener

HOST = "127.0.0.1"
PATH = "/__commonground_capture"
RECIPIENT = "self@example.test"
OPENER = build_opener(ProxyHandler({}))
CAPTURE_LOCK = threading.Lock()


def free_port():
    with socket.socket() as listener:
        listener.bind((HOST, 0))
        return listener.getsockname()[1]


def inbox(http_port):
    with OPENER.open(f"http://{HOST}:{http_port}/api/v1/messages?limit=250", timeout=2) as response:
        return json.load(response)["messages"] or []


@contextmanager
def mailpit(binary, smtp_port, http_port):
    with subprocess.Popen([
        str(binary), "--smtp", f"{HOST}:{smtp_port}", "--listen", f"{HOST}:{http_port}",
        "--smtp-allowed-recipients", r"^self@example\.test$", "--smtp-max-recipients", "1",
        "--smtp-disable-rdns", "--disable-version-check",
    ], env={"PATH": "/usr/bin:/bin"}) as process:
        try:
            for attempt in range(40):
                try:
                    inbox(http_port)
                    break
                except OSError:
                    if process.poll() is not None or attempt == 39:
                        raise
                    time.sleep(0.1)
            yield
        finally:
            process.terminate()


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, smtp_port, http_port, directory, **kwargs):
        self.smtp_port = smtp_port
        self.http_port = http_port
        super().__init__(*args, directory=directory, **kwargs)

    def reply(self, status, value):
        data = json.dumps(value).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, _message, *args):
        # Avoid emitting draft content or noisy static request logs.
        pass

    def do_GET(self):
        if self.path == PATH:
            if self.headers.get("Host") == f"{HOST}:{self.server.server_port}":
                self.reply(200, {"mode": "loopback-mailpit"})
            else:
                self.reply(403, {"error": "Loopback only"})
            return
        try:
            super().do_GET()
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_POST(self):
        if self.path != PATH:
            self.reply(404, {"error": "Missing route"})
            return
        host = f"{HOST}:{self.server.server_port}"
        if self.headers.get("Host") != host or self.headers.get("Origin") != f"http://{host}":
            self.reply(403, {"error": "Same-origin loopback only"})
            return
        if self.headers.get("Content-Type") != "application/json":
            self.reply(415, {"error": "JSON required"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 17000:
                raise ValueError()
            self.connection.settimeout(3)
            payload = json.loads(self.rfile.read(length))
            if not isinstance(payload, dict) or set(payload) != {"approvalId", "subject", "body"}:
                raise ValueError()
            request_id, subject, body = (payload[key] for key in ("approvalId", "subject", "body"))
            if not all(isinstance(value, str) and value.strip() for value in (request_id, subject, body)):
                raise ValueError()
            if not re.fullmatch(r"[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}", request_id):
                raise ValueError()
            if len(subject) > 200 or len(body) > 3000 or re.search(r"[\x00-\x1f\x7f]", subject) or re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", body):
                raise ValueError()
        except (ValueError, OSError):
            self.reply(400, {"error": "Invalid capture payload"})
            return

        message_id = f"{request_id}@example.test"
        try:
            with CAPTURE_LOCK:
                message = self.find_message(message_id)
                if not message and request_id not in self.server.submitted:
                    self.send_capture(message_id, subject, body, request_id)
                for _ in range(15):
                    message = self.find_message(message_id)
                    if message:
                        self.reply(200, {"messageId": message["ID"]})
                        return
                    time.sleep(0.1)
        except (smtplib.SMTPException, OSError, ValueError):
            self.reply(503, {"error": "Local capture unavailable"})
            return
        self.reply(503, {"error": "No capture confirmed"})

    def find_message(self, message_id):
        return next((message for message in inbox(self.http_port)
                     if message.get("MessageID", "").strip("<>") == message_id), None)

    def send_capture(self, message_id, subject, body, request_id):
        message = EmailMessage()
        message["From"] = "sender@example.test"
        message["To"] = RECIPIENT
        message["Message-ID"] = f"<{message_id}>"
        message["Subject"] = subject
        message.set_content(body)
        with smtplib.SMTP(HOST, self.smtp_port, timeout=3) as connection:
            # Once submission starts, an ambiguous SMTP timeout must not trigger a duplicate.
            self.server.submitted.add(request_id)
            connection.send_message(message, from_addr="sender@example.test", to_addrs=[RECIPIENT])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--mailpit", default=os.environ.get("COMMONGROUND_MAILPIT"), type=lambda value: Path(value).resolve(strict=True))
    parser.add_argument("--port", default=4400, type=int)
    parser.add_argument("--mailpit-http-port", type=int)
    options = parser.parse_args()
    if not options.mailpit:
        parser.error("Provide --mailpit or COMMONGROUND_MAILPIT.")
    http_port = options.mailpit_http_port or free_port()
    smtp_port = free_port()
    while smtp_port == http_port:
        smtp_port = free_port()
    directory = Path(__file__).resolve().parents[1] / "out"
    if not (directory / "index.html").is_file():
        parser.error("Build the static export first.")
    handler = partial(Handler, smtp_port=smtp_port, http_port=http_port, directory=directory)
    with ThreadingHTTPServer((HOST, options.port), handler) as server, mailpit(options.mailpit, smtp_port, http_port):
        server.submitted = set()
        print(f"CommonGround http://{HOST}:{options.port}/ | Mailpit http://{HOST}:{http_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
