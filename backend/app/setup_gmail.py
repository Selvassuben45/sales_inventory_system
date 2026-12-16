"""Configure Gmail locally without exposing the app password in shell history."""

import smtplib
import ssl
import sys
from getpass import getpass

from .core import root, settings


def configure():
    if not sys.stdin.isatty():
        raise SystemExit("Use setup-gmail.cmd in an interactive terminal.")
    user = settings.smtp_user
    if not user or settings.smtp_from != user or settings.app_env != "development":
        raise SystemExit("Check the local SMTP_USER and SMTP_FROM settings first.")
    password = "".join(
        getpass("Paste the Stockroom Google app password (hidden): ").split()
    )
    if len(password) != 16 or not password.isascii() or not password.isalnum():
        raise SystemExit("Expected a 16-character app password. Nothing saved.")
    try:
        with smtplib.SMTP("smtp.gmail.com", 587, timeout=20) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            smtp.login(user, password)
    except (OSError, smtplib.SMTPException):
        raise SystemExit("Gmail authentication failed. Nothing saved.") from None
    path = root / ".env"
    lines = path.read_text(encoding="utf-8").splitlines()
    changes = {
        "SMTP_HOST": "smtp.gmail.com",
        "SMTP_PORT": "587",
        "SMTP_TLS": "true",
        "SMTP_PASSWORD": password,
    }
    lines = [line for line in lines if line.partition("=")[0].strip() not in changes]
    lines.extend(f"{key}={value}" for key, value in changes.items())
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(
        "Gmail authenticated. Settings saved locally. Restart the worker to activate."
    )


if __name__ == "__main__":
    configure()
