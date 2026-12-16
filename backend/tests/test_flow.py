from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import inspect

from app.core import engine
from app.main import app


def client(email="admin@example.org"):
    c = TestClient(app, base_url="http://testserver/api/v1/")
    data = {"email": email, "password": "IntegrationTestsOnly!"}
    if email != "admin@example.org":
        assert (
            client().post("users", json=dict(data, full_name="Seller")).status_code
            == 201
        )
    assert c.post("auth/login", json=data).status_code == 200
    return c


def test_schema():
    schema = inspect(engine)
    names = set(schema.get_table_names()) - {"alembic_version"}
    assert len(names) == 17
    for n in names:
        assert {"created_by", "updated_by", "created_at", "updated_at"} <= {
            x["name"] for x in schema.get_columns(n)
        }


def test_orders(monkeypatch):
    admin = client()
    a, b = [client(uuid4().hex + "@example.org") for _ in range(2)]

    def create(path, **values):
        r = admin.post(path, json=values)
        assert r.status_code == 201, r.text
        return r.json()["id"]

    category = create("categories", name=uuid4().hex)
    address = {
        "name": "Customer",
        "phone": "9000000000",
        "address": "1 Demo Street",
        "city": "Chennai",
        "state": "Tamil Nadu",
        "pin_code": "600001",
    }
    assert admin.post("customers", json={**address, "phone": ""}).status_code == 422
    assert (
        admin.post("customers", json={**address, "pin_code": "123"}).status_code == 422
    )
    customer = create("customers", **address)
    pid = create(
        "products",
        sku=uuid4().hex,
        name="Clock",
        category_id=category,
        unit_price="50000",
        tax_rate="0",
    )

    def adjust(n):
        return admin.post(
            "inventory/adjustments",
            json={"product_id": pid, "quantity": n, "reason": "Receipt"},
        )

    def stock():
        return admin.get("inventory/" + str(pid)).json()

    def submit(c, q=1, key=None):
        return c.post(
            "orders",
            headers={"Idempotency-Key": key or uuid4().hex},
            json={
                "customer_id": customer,
                "items": [{"product_id": pid, "quantity": q}],
            },
        )

    assert adjust(3).status_code == 200
    from fastapi import HTTPException

    from app import orders

    original = orders.transition

    def abort_after_flush(db, *args):
        original(db, *args)
        db.flush()
        raise HTTPException(409, "Simulated downstream failure")

    initial = stock()
    with monkeypatch.context() as scoped:
        scoped.setattr(orders, "transition", abort_after_flush)
        assert submit(a, 2).status_code == 409
    assert stock() == initial
    assert a.get("orders").json() == []
    key = uuid4().hex
    assert submit(a, 1, key).json()["status"] == "CONFIRMED"
    assert submit(a, 1, key).status_code == 200
    summary = a.get("dashboard/summary").json()
    assert summary["sales"] == "50000.00"
    assert summary["orders"] == 1
    assert summary["recent"][0]["customer_id"] == customer
    assert "request_hash" not in summary["recent"][0]
    assert b.get("dashboard/sales").json()["orders"] == 0
    assert a.get("dashboard/approvals").status_code == 403
    assert "sales" not in admin.get("dashboard/inventory").json()
    assert submit(a, 2, key).status_code == 409
    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(lambda c: submit(c, 2), [a, b]))
    assert sorted(r.status_code for r in results) == [201, 409]
    oid = next(r.json()["id"] for r in results if r.status_code == 201)
    assert stock()["quantity_reserved"] == 2
    report = admin.get("dashboard/approvals").json()
    assert report["pending"] == len(admin.get("approvals/pending").json())
    balances = admin.get("inventory").json()
    inventory = admin.get("dashboard/inventory").json()
    assert inventory["available"] == sum(x["available"] for x in balances)
    assert inventory["reserved"] == sum(x["quantity_reserved"] for x in balances)
    assert adjust(-1).status_code == 409

    def approval(oid):
        return next(
            x["id"]
            for x in admin.get("approvals/pending").json()
            if x["order_id"] == oid
        )

    path = f"approvals/{approval(oid)}/approve"
    assert a.post(path).status_code == 403
    assert admin.post(path).status_code == 200
    assert admin.post(path).status_code == 409
    url = f"orders/{oid}"
    shipment = {
        "courier": "Test",
        "tracking": "TEST-1",
        "expected_at": "2099-01-01T00:00:00Z",
    }
    assert admin.post(url + "/deliver").status_code == 409
    assert a.post(url + "/dispatch", json=shipment).status_code == 403
    assert admin.post(url + "/dispatch", json=shipment).status_code == 200
    assert admin.post(url + "/dispatch", json=shipment).status_code == 409
    assert admin.post(url + "/deliver").status_code == 200
    assert admin.post(url + "/deliver").status_code == 409
    detail = admin.get(url).json()
    assert detail["status"] == "CONFIRMED"
    assert detail["shipment"]["stage"] == "DELIVERED"
    assert detail["destination"] == address
    assert [h["new_status"] for h in detail["history"]][-2:] == [
        "DISPATCHED",
        "DELIVERED",
    ]
    assert len(admin.get(f"products/{pid}/orders").json()) == 2
    assert stock()["quantity_on_hand"] == 0
    adjust(2)
    oid = submit(a, 2).json()["id"]
    assert (
        admin.post(
            f"approvals/{approval(oid)}/reject", json={"reason": "Budget"}
        ).status_code
        == 200
    )
    assert stock()["available"] == 2
    oid = submit(a, 2).json()["id"]
    assert b.post(f"orders/{oid}/cancel", json={"reason": "Test"}).status_code == 403
    assert a.post(f"orders/{oid}/cancel", json={"reason": "Changed"}).status_code == 200
    assert stock()["available"] == 2
    assert (
        admin.patch(
            f"products/{pid}", json={"tax_rate": "5", "unit_price": "0.10"}
        ).status_code
        == 200
    )
    assert submit(a).json()["total_amount"] == "0.11"
    before = stock()
    bad = a.post(
        "orders",
        headers={"Idempotency-Key": uuid4().hex},
        json={
            "customer_id": customer,
            "items": [
                {"product_id": pid, "quantity": 1},
                {"product_id": pid, "quantity": 1},
            ],
        },
    )
    assert bad.status_code == 409
    assert stock() == before
    assert admin.get("dashboard/summary").status_code == 200
    uid = a.get("auth/me").json()["id"]
    assert (
        admin.put(
            f"users/{uid}/roles", json={"roles": ["SALES", "MANAGER"]}
        ).status_code
        == 200
    )
    assert adjust(8).json()["updated_by"] == admin.get("auth/me").json()["id"]

    def reprice(price):
        result = admin.patch(
            f"products/{pid}", json={"tax_rate": "0", "unit_price": price}
        )
        assert result.status_code == 200

    reprice("49999")
    assert submit(b).json()["status"] == "CONFIRMED"
    reprice("50001")
    oid = submit(a).json()["id"]
    aid = approval(oid)
    assert a.post(f"approvals/{aid}/approve").status_code == 403
    assert (
        admin.post(f"approvals/{aid}/reject", json={"reason": "  "}).status_code == 422
    )
    with ThreadPoolExecutor(2) as pool:
        approval_result = pool.submit(admin.post, f"approvals/{aid}/approve")
        cancellation = pool.submit(
            a.post, f"orders/{oid}/cancel", json={"reason": "Withdrawn"}
        )
        assert sorted(
            [approval_result.result().status_code, cancellation.result().status_code]
        ) == [200, 409]
    assert stock()["quantity_reserved"] == 0
    oid = submit(b).json()["id"]
    assert a.post(f"approvals/{approval(oid)}/approve").status_code == 200
    notice = next(x for x in b.get("notifications").json() if x["order_id"] == oid)
    assert a.patch(f"notifications/{notice['id']}/read").status_code == 403
    assert b.patch(f"notifications/{notice['id']}/read").json()["is_read"]
    assert (
        admin.patch(
            f"users/{uid}", json={"is_active": False, "reason": "Test complete"}
        ).status_code
        == 200
    )
    assert a.get("auth/me").status_code == 401


def test_half_paise():
    from decimal import Decimal

    from app.models import Product
    from app.orders import price

    p = Product(unit_price=Decimal("0.10"), tax_rate=Decimal(5))
    assert price(p, 1) == (Decimal("0.10"), Decimal("0.01"))


def test_retry(monkeypatch):
    from sqlalchemy import select
    from sqlalchemy.orm import Session

    from app import worker
    from app.models import Event

    with Session(engine) as db, db.begin():
        event = Event(
            event_type="TEST", aggregate_id=1, payload={}, event_id=uuid4().hex
        )
        db.add(event)
        db.flush()
        eid = event.id

    def fail(event):
        raise OSError()

    monkeypatch.setattr(worker, "send", fail)
    # Only claim this test's event, even when earlier runs left a backlog.
    monkeypatch.setattr(
        worker, "select", lambda model: select(model).where(model.id == eid)
    )
    assert worker.process()
    with Session(engine) as db:
        assert db.get(Event, eid).status == "RETRY"
        assert db.get(Event, eid).attempts == 1
    assert not worker.process()


def test_admin_controls(monkeypatch):
    from sqlalchemy.orm import Session

    from app import worker
    from app.models import Event

    admin = client()
    email = uuid4().hex + "@example.org"
    seller = client(email)
    credentials = {"email": email, "password": "IntegrationTestsOnly!"}
    uid = seller.get("auth/me").json()["id"]
    path = f"users/{uid}"
    for reason in (None, "   ", "a" * 501):
        assert (
            admin.patch(path, json={"is_active": False, "reason": reason}).status_code
            == 422
        )
    assert admin.patch(
        path, json={"is_active": False, "reason": "Left company"}
    ).is_success
    assert seller.get("auth/me").status_code == 401
    assert seller.post("auth/login", json=credentials).status_code == 401
    assert admin.patch(path, json={"is_active": True}).is_success
    assert seller.get("auth/me").status_code == 401
    assert seller.post("auth/login", json=credentials).is_success
    assert seller.get("auth/me").json()["roles"] == ["SALES"]
    user = next(x for x in admin.get("users").json() if x["id"] == uid)
    assert user["deactivated_at"] and user["deactivated_by"]
    assert user["deactivation_reason"] == "Left company"

    with Session(engine) as db, db.begin():
        event = Event(
            event_id=uuid4().hex,
            event_type="CONFIRMED",
            aggregate_id=0,
            payload={"to": "demo@example.org", "subject": "Test", "message": "Preview"},
            status="FAILED",
            attempts=6,
        )
        db.add(event)
        db.flush()
        eid = event.id
    path = f"outbox/{eid}/retry"
    other = client(uuid4().hex + "@example.org")
    assert other.post(path).status_code == 403
    assert other.get("outbox/history").status_code == 403
    with ThreadPoolExecutor(2) as pool:
        clients = [admin, client()]
        assert sorted(pool.map(lambda c: c.post(path).status_code, clients)) == [
            202,
            409,
        ]

    def fail(event):
        raise TimeoutError("private details")

    monkeypatch.setattr(worker, "send", fail)
    assert worker.process(eid)
    assert not worker.process(eid)

    def item():
        return next(x for x in admin.get("outbox/history").json() if x["id"] == eid)

    result = item()
    assert result["attempts"] == 7 and result["status"] == "FAILED"
    assert result["last_error"] == "Mail server timed out"
    assert result["message"] == "Preview" and result["recipient"] == "demo@example.org"
    assert admin.post(path).status_code == 202
    monkeypatch.setattr(worker, "send", lambda event: "SENT")
    assert worker.process(eid)
    assert item()["attempts"] == 8 and item()["status"] == "SENT"
    assert admin.post(path).status_code == 409


def test_demo_delivery_stays_local(monkeypatch, tmp_path):
    import pytest

    from app import worker
    from app.models import Event

    monkeypatch.setattr(worker, "root", tmp_path)
    monkeypatch.setattr(worker.cfg, "smtp_host", "smtp.example.invalid")
    monkeypatch.setattr(
        worker.smtplib, "SMTP", lambda *a, **kw: pytest.fail("External delivery")
    )
    event = Event(
        event_id="demo",
        payload={
            "to": "demo@example.invalid",
            "message": "Test",
            "local_retry_demo": "preview",
        },
    )
    assert worker.send(event) == "PREVIEW"
    assert (tmp_path / ".local/mail/demo.eml").exists()
    event.payload["local_retry_demo"] = "timeout"
    with pytest.raises(TimeoutError):
        worker.send(event)
