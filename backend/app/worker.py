import json
import logging
import smtplib
import ssl
import time
from datetime import timedelta
from email.message import EmailMessage

from sqlalchemy import select
from sqlalchemy.orm import Session

from .core import engine, now, root
from .core import settings as cfg
from .models import Event

logger = logging.getLogger(__name__)


def send(event):
    message = EmailMessage()
    message["Message-ID"] = f"<{event.event_id}@sales.local>"
    message["From"] = cfg.smtp_from
    message["To"] = event.payload["to"]
    message["Subject"] = "Stockroom · " + event.payload.get(
        "subject", "Sales order update"
    )
    message.set_content(event.payload["message"])
    # Synthetic training messages must never reach the configured SMTP relay.
    demo = event.payload.get("local_retry_demo")
    if demo == "timeout":
        raise TimeoutError("Simulated timeout")
    if demo or (not cfg.smtp_host and cfg.app_env == "development"):
        folder = root / ".local" / "mail"
        folder.mkdir(parents=True, exist_ok=True)
        (folder / (event.event_id + ".eml")).write_bytes(message.as_bytes())
        return "PREVIEW"
    if not cfg.smtp_host:
        raise ValueError("SMTP required")
    if cfg.smtp_host.lower() == "smtp.gmail.com" and not (
        cfg.smtp_tls and cfg.smtp_port == 587 and cfg.smtp_user and cfg.smtp_password
    ):
        raise ValueError("Gmail requires STARTTLS on port 587 and an app password")
    with smtplib.SMTP(cfg.smtp_host, cfg.smtp_port, timeout=15) as smtp:
        if cfg.smtp_tls:
            smtp.starttls(context=ssl.create_default_context())
        if cfg.smtp_user:
            smtp.login(cfg.smtp_user, cfg.smtp_password)
        smtp.send_message(message)
    return "SENT"


def failure_reason(exc):
    # Never persist SMTP replies, which can include addresses and credentials.
    if isinstance(exc, smtplib.SMTPAuthenticationError):
        return "SMTP authentication failed"
    if isinstance(exc, smtplib.SMTPRecipientsRefused):
        return "Recipient rejected by mail server"
    if isinstance(exc, smtplib.SMTPResponseException):
        return f"Mail server returned SMTP {exc.smtp_code}"
    if isinstance(exc, TimeoutError):
        return "Mail server timed out"
    if isinstance(exc, ValueError):
        return "Check SMTP settings and message headers"
    return f"Delivery failed ({type(exc).__name__})"


def process(event_id=None):
    with Session(engine, expire_on_commit=False) as db, db.begin():
        query = select(Event)
        if event_id is not None:
            query = query.where(Event.id == event_id)
        event = db.scalar(
            query.where(
                Event.status.in_(["PENDING", "RETRY", "SENDING"]),
                Event.next_attempt_at <= now(),
            )
            .order_by(Event.id)
            .limit(1)
            .with_for_update(skip_locked=True)
        )
        if not event:
            return False
        event.change(
            None,
            status="SENDING",
            attempts=event.attempts + 1,
            next_attempt_at=now() + timedelta(minutes=5),
        )
    error = None
    try:
        status = send(event)
    except Exception as exc:  # noqa: BLE001 - isolate a failed message without leaking SMTP replies
        error = failure_reason(exc)
        status = "FAILED" if event.manual_by or event.attempts >= 6 else "RETRY"
        logger.error(
            json.dumps(
                {"event": event.event_id, "error": type(exc).__name__, "status": status}
            )
        )
    with Session(engine) as db, db.begin():
        current = db.get(Event, event.id, with_for_update=True)
        if current.attempts == event.attempts:
            current.change(
                None,
                status=status,
                last_error=error,
                sent_at=now() if status == "SENT" else None,
                next_attempt_at=now() + timedelta(seconds=15 * 2**min(event.attempts, 6)),
            )
    return True


if __name__ == "__main__":
    while True:
        try:
            if not process():
                time.sleep(3)
        except Exception as e:  # noqa: BLE001 - keep polling after database or transport failures
            logger.error(type(e).__name__)
            time.sleep(10)
