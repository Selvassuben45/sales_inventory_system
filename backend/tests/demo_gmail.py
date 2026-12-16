"""Manual demo only. Redirect four synthetic test messages to the sender."""

import sys
from pathlib import Path

if __name__ == "__main__":
    if sys.argv[1:] != ["--send-to-self"]:
        raise SystemExit("Use --send-to-self to explicitly authorize four demo emails.")
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    import conftest  # noqa: F401
    from sqlalchemy.orm import Session
    from test_approval_mail import exercise

    from app import worker
    from app.core import engine, settings
    from app.models import Event

    if not (
        engine.url.database == "sales_inventory_test"
        and engine.url.host in {"localhost", "127.0.0.1"}
        and settings.app_env == "development"
        and settings.smtp_host == "smtp.gmail.com"
        and settings.smtp_user == settings.smtp_from
        and settings.smtp_password
    ):
        raise SystemExit("Requires local test MySQL and configured Gmail.")

    def deliver(event):
        with Session(engine) as db, db.begin():
            message = db.get(Event, event.id, with_for_update=True)
            role = "Manager" if event.event_type == "PENDING_APPROVAL" else "Seller"
            message.payload = {
                "to": settings.smtp_user,
                "subject": f"[DEMO · {role}] " + message.payload["subject"],
                "message": "Stockroom test order. No action needed.\n\n"
                + message.payload["message"],
            }
        worker.process(event.id)

    exercise(deliver)
