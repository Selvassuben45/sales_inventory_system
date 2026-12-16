"""One-time local dashboard fixtures for the existing office demo."""

from collections import Counter
from datetime import UTC, datetime, timedelta, timezone

from fastapi import Response
from sqlalchemy import event, select
from sqlalchemy.orm import Session

from .auth import roles
from .catalog import balances, move
from .core import engine, settings
from .models import (
    Approval,
    Customer,
    Event,
    Notice,
    Order,
    Product,
    Reservation,
    User,
)
from .orders import Submission, decide, submit

# Days ago, office SKU suffix, units, expected approval path.
samples = [
    (89, 2, 2, "AUTO"),
    (84, 0, 1, "APPROVED"),
    (78, 1, 2, "REJECTED"),
    (72, 3, 3, "AUTO"),
    (66, 0, 1, "CANCELLED"),
    (60, 1, 1, "AUTO"),
    (53, 0, 2, "APPROVED"),
    (46, 4, 5, "AUTO"),
    (39, 0, 1, "REJECTED"),
    (30, 2, 3, "AUTO"),
    (29, 1, 2, "APPROVED"),
    (24, 5, 4, "AUTO"),
    (20, 0, 1, "CANCELLED"),
    (16, 3, 5, "AUTO"),
    (12, 0, 1, "REJECTED"),
    (9, 2, 1, "AUTO"),
    (7, 0, 1, "PENDING"),
    (6, 4, 3, "AUTO"),
    (5, 0, 1, "APPROVED"),
    (4, 1, 2, "CANCELLED"),
    (3, 3, 2, "AUTO"),
    (2, 0, 1, "REJECTED"),
    (1, 5, 3, "AUTO"),
    (1, 0, 1, "APPROVED"),
    (1, 1, 2, "REJECTED"),
    (1, 0, 1, "CANCELLED"),
    (1, 0, 1, "PENDING"),
]


def seed(db):
    def actor(name, role):
        user = db.scalar(
            select(User)
            .filter_by(email=name + "@example.org", is_active=True)
            .with_for_update()
        )
        if not user or role not in roles(db, user.id):
            raise SystemExit("Missing demo role: " + role)
        return user

    sales = actor("demo.sales", "SALES")
    manager = actor("demo.manager", "MANAGER")
    admin = actor("admin", "ADMIN")
    prefix = "demo-history-v1-"
    if db.scalar(select(Order.id).where(Order.idempotency_key.startswith(prefix))):
        print("History already loaded")
        return
    customers = [
        db.execute(
            select(Customer.id).where(
                Customer.email == f"customer{i}@example.org",
                Customer.name.startswith("Demo · "),
            )
        ).scalar_one()
        for i in range(4)
    ]
    products = [
        db.execute(
            select(Product.id).where(
                Product.sku == f"DEMO-OFFICE-{i}", Product.name.startswith("Demo · ")
            )
        ).scalar_one()
        for i in range(6)
    ]
    stock = balances(db, products)
    initial = {
        pid: s.quantity_on_hand - s.quantity_reserved for pid, s in stock.items()
    }
    morning = (
        datetime.now(timezone(timedelta(hours=5, minutes=30)))
        .replace(hour=9, minute=0, second=0, microsecond=0)
        .astimezone(UTC)
        .replace(tzinfo=None)
    )
    stamp = morning - timedelta(days=89, hours=1)

    @event.listens_for(db, "before_flush")
    def historical_rows(session, context, instances):
        for record in list(session.new):
            if isinstance(record, (Notice, Event)):
                session.expunge(record)
                continue
            record.created_at = stamp
            if isinstance(record, Approval):
                record.requested_at = stamp
        for record in session.dirty:
            if isinstance(record, (Order, Approval, Reservation)):
                record.updated_at = stamp
            if isinstance(record, Approval):
                record.decided_at = stamp

    supply = Counter()
    for _, sku, qty, action in samples:
        if action not in ("REJECTED", "CANCELLED"):
            supply[products[sku]] += qty
    for pid, qty in supply.items():
        move(
            db,
            stock[pid],
            admin.id,
            "ADJUST",
            qty,
            0,
            notes="Demo history opening stock",
        )
    db.flush()
    for i, (days, sku, qty, action) in enumerate(samples):
        stamp = (
            morning
            - timedelta(days=days)
            + timedelta(hours=i % 4 if days != 1 else i - len(samples) + 5)
        )
        body = Submission(
            customer_id=customers[i % 4],
            items=[{"product_id": products[sku], "quantity": qty}],
        )
        order = submit(db, sales, body, prefix + str(i), Response())
        db.flush()
        if order["requires_approval"] != (action != "AUTO"):
            raise SystemExit("Unexpected demo price or approval threshold")
        if action not in ("PENDING", "AUTO"):
            stamp += timedelta(minutes=25)
            actor_user = sales if action == "CANCELLED" else manager
            reason = {
                "REJECTED": "Demo budget exceeded",
                "CANCELLED": "Demo customer withdrew request",
            }.get(action)
            decide(db, actor_user, order["id"], action, reason)
            db.flush()
    if initial != {
        pid: s.quantity_on_hand - s.quantity_reserved for pid, s in stock.items()
    }:
        raise RuntimeError("Available inventory mismatch")
    print("Prepared", len(samples), "orders")


if __name__ == "__main__":
    if (
        settings.app_env != "development"
        or engine.url.host != "127.0.0.1"
        or engine.url.database != "sales_inventory_db"
    ):
        raise SystemExit("Local development only")
    with Session(engine) as db, db.begin():
        seed(db)
