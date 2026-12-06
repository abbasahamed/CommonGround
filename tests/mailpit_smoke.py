"""Loopback-only Mailpit acceptance test. Requires Python 3 and a verified Mailpit binary."""

import json
import smtplib
import socket
import subprocess
import sys
import time
from email.message import EmailMessage
from pathlib import Path
from urllib.request import ProxyHandler, build_opener


def available_port():
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        return listener.getsockname()[1]


def main(mailpit):
    smtp_port = available_port()
    http_port = available_port()
    while http_port == smtp_port:
        http_port = available_port()
    target = f"http://127.0.0.1:{http_port}"
    recipient = "self@example.test"
    subject = "CommonGround synthetic Mailpit smoke"
    opener = build_opener(ProxyHandler({}))
    with subprocess.Popen(
        [
            str(Path(mailpit).resolve()),
            "--smtp", f"127.0.0.1:{smtp_port}",
            "--listen", f"127.0.0.1:{http_port}",
            "--smtp-allowed-recipients", r"^self@example\.test$",
            "--smtp-max-recipients", "1",
            "--smtp-disable-rdns",
            "--disable-version-check",
        ],
        env={"PATH": "/usr/bin:/bin"},
    ) as server:
        try:
            for attempt in range(40):
                try:
                    with opener.open(f"{target}/api/v1/messages", timeout=1):
                        break
                except OSError:
                    if server.poll() is not None or attempt == 39:
                        raise
                    time.sleep(0.1)
            message = EmailMessage()
            message["From"] = "sender@example.test"
            message["To"] = recipient
            message["Subject"] = subject
            message.set_content("Synthetic data. Local capture only.")
            with smtplib.SMTP("127.0.0.1", smtp_port, timeout=5) as connection:
                connection.send_message(message)
                try:
                    connection.send_message(message, to_addrs=["rejected@example.test"])
                except smtplib.SMTPRecipientsRefused:
                    pass
                else:
                    raise AssertionError("Capture rejected-recipient boundary failed")
            with opener.open(f"{target}/api/v1/messages", timeout=5) as response:
                captured = json.load(response)["messages"]
            assert len(captured) == 1, captured
            assert captured[0]["Subject"] == subject, captured
            assert captured[0]["To"][0]["Address"] == recipient, captured
            print("PASS: one loopback SMTP capture; one unauthorized test recipient rejected.")
        finally:
            server.terminate()


if __name__ == "__main__":
    main(sys.argv[1])
