"""Exercise both decisions through the API and a loopback SMTP receiver."""

from email import policy
from email.parser import BytesParser
from socketserver import StreamRequestHandler, TCPServer
from threading import Thread
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import worker
from app.core import engine
from app.main import app
from app.models import Event


class Inbox(StreamRequestHandler):
    def handle(self):
        self.wfile.write(b"220 localhost\r\n")
        for line in self.rfile:
            command = line.split()[0].upper()
            if command == b"QUIT":
                self.wfile.write(b"221 Bye\r\n")
                return
            if command == b"DATA":
                self.wfile.write(b"354 Send message\r\n")
                body = bytearray()
                for chunk in self.rfile:
                    if chunk == b".\r\n":
                        break
                    body.extend(chunk)
                self.server.mail.append(
                    BytesParser(policy=policy.default).parsebytes(bytes(body))
                )
            self.wfile.write(b"250 OK\r\n")


def exercise(deliver):
    assert engine.url.database == "sales_inventory_test"
    uid = uuid4().hex

    def session(email):
        c = TestClient(app, base_url="http://testserver/api/v1/")
        c.post(
            "auth/login", json={"email": email, "password": "IntegrationTestsOnly!"}
        ).raise_for_status()
        return c

    admin = session("admin@example.org")

    def create(path, **data):
        return admin.post(path, json=data).raise_for_status().json()["id"]

    seller_email = f"sales-{uid}@example.org"
    manager_email = f"manager-{uid}@example.org"
    for email in (seller_email, manager_email):
        user = create(
            "users",
            full_name="Email demonstration",
            email=email,
            password="IntegrationTestsOnly!",
        )
    admin.put(f"users/{user}/roles", json={"roles": ["MANAGER"]}).raise_for_status()
    manager = session(manager_email)
    seller = session(seller_email)
    customer = create(
        "customers",
        name="Demo buyer",
        phone="9000000000",
        address="1 Example Street",
        city="Chennai",
        state="Tamil Nadu",
        pin_code="600001",
    )
    product = create(
        "products",
        name="Demo laptop",
        sku=uid,
        category_id=create("categories", name=uid),
        unit_price="48000",
        tax_rate="18",
    )
    admin.post(
        "inventory/adjustments",
        json={"product_id": product, "quantity": 3, "reason": "Email workflow test"},
    ).raise_for_status()

    def stock():
        s = admin.get(f"inventory/{product}").json()
        return s["quantity_on_hand"], s["quantity_reserved"]

    def notify(order, kind, recipient):
        with Session(engine) as db:
            events = db.scalars(
                select(Event).filter_by(aggregate_id=order["id"], event_type=kind)
            )
            [event] = [e for e in events if e.payload["to"] == recipient]
            assert event.status == "PENDING"
            assert order["order_number"] in event.payload["message"]
            deliver(event)
            db.refresh(event)
            assert event.status == "SENT" and event.sent_at
            assert not worker.process(event.id)
            print(
                order["order_number"][:11],
                kind,
                "SMTP accepted",
                "on hand / reserved",
                stock(),
            )

    for action, decision, start in [
        ("approve", "CONFIRMED", 3),
        ("reject", "REJECTED", 2),
    ]:
        order = (
            seller.post(
                "orders",
                headers={"Idempotency-Key": uuid4().hex},
                json={
                    "customer_id": customer,
                    "items": [{"product_id": product, "quantity": 1}],
                },
            )
            .raise_for_status()
            .json()
        )
        assert (
            order["status"] == "PENDING_APPROVAL"
            and order["total_amount"] == "56640.00"
        )
        assert stock() == (start, 1)
        notify(order, "PENDING_APPROVAL", manager_email)
        aid = next(
            x["id"]
            for x in manager.get("approvals/pending").json()
            if x["order_id"] == order["id"]
        )
        result = manager.post(
            f"approvals/{aid}/{action}", json={"reason": "Demo budget exceeded"}
        ).raise_for_status()
        assert result.json()["status"] == decision
        assert stock() == (2, 0)
        notify(order, decision, seller_email)
    admin.patch(
        f"users/{user}", json={"is_active": False, "reason": "Test complete"}
    ).raise_for_status()


def test_approval_mail(monkeypatch):
    with TCPServer(("127.0.0.1", 0), Inbox) as server:
        server.mail = []
        for key, value in {
            "smtp_host": "127.0.0.1",
            "smtp_port": server.server_address[1],
            "smtp_tls": False,
            "smtp_user": "",
            "smtp_password": "",
            "smtp_from": "stockroom@example.org",
        }.items():
            monkeypatch.setattr(worker.cfg, key, value)
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()

        def deliver(event):
            assert worker.process(event.id)
            message = server.mail[-1]
            assert message["To"] == event.payload["to"]
            assert event.payload["subject"] in message["Subject"]
            assert "56,640.00" in message.get_content()

        try:
            exercise(deliver)
            assert len(server.mail) == 4
        finally:
            server.shutdown()
            thread.join()
