from email import policy
from email.parser import BytesParser
from unittest.mock import MagicMock

import pytest

from app import worker
from app.models import Event


@pytest.fixture
def event():
    return Event(
        event_id="example-event",
        payload={"to": "sales@example.org", "message": "Order confirmed · INR 150.00"},
    )


def test_preview_is_repeatable(tmp_path, monkeypatch, event):
    monkeypatch.setattr(worker, "root", tmp_path)
    monkeypatch.setattr(worker.cfg, "smtp_host", "")
    monkeypatch.setattr(worker.cfg, "app_env", "development")
    assert worker.send(event) == "PREVIEW"
    assert worker.send(event) == "PREVIEW"
    [preview] = (tmp_path / ".local" / "mail").glob("*.eml")
    message = BytesParser(policy=policy.default).parsebytes(preview.read_bytes())
    assert message["To"] == event.payload["to"]
    assert message.get_content().strip() == event.payload["message"]


def test_smtp_delivery_uses_stable_identity(monkeypatch, event):
    transport = MagicMock()
    monkeypatch.setattr(worker.smtplib, "SMTP", transport)
    monkeypatch.setattr(worker.cfg, "smtp_host", "mail.example.org")
    monkeypatch.setattr(worker.cfg, "smtp_tls", True)
    monkeypatch.setattr(worker.cfg, "smtp_user", "")
    assert worker.send(event) == "SENT"
    client = transport.return_value.__enter__.return_value
    client.starttls.assert_called_once()
    client.send_message.assert_called_once()
    message = client.send_message.call_args.args[0]
    assert message["Message-ID"] == "<example-event@sales.local>"
    assert message["To"] == event.payload["to"]


def test_production_never_falls_back_to_preview(monkeypatch, event):
    monkeypatch.setattr(worker.cfg, "app_env", "production")
    monkeypatch.setattr(worker.cfg, "smtp_host", "")
    with pytest.raises(ValueError, match="SMTP required"):
        worker.send(event)
