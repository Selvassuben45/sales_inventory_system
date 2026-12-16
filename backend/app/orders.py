from decimal import Decimal, ROUND_HALF_UP
from datetime import UTC
from uuid import uuid4
from fastapi import Header, Response
from pydantic import Field, AwareDatetime, ValidationError
from sqlalchemy import select
from .auth import api, Input, DB, Actor, Manager, Sales, check, digest
from .models import (
    Order,
    Approval,
    Customer,
    Product,
    Category,
    Config,
    User,
    Assignment,
    Role,
    Reservation,
    History,
    Item,
    Notice,
    Event,
)
from .core import now
from .catalog import row, get, balances, move, DeliveryAddress


class Line(Input):
    product_id: int = Field(gt=0)
    quantity: int = Field(strict=True, gt=0, le=2147483647)


class Basket(Input):
    items: list[Line] = Field(min_length=1, max_length=100)


class Submission(Basket):
    customer_id: int = Field(gt=0)


class Reason(Input):
    reason: str


def transition(db, o, status, actor, comments=None):
    db.add(
        History(
            order_id=o.id,
            old_status=o.status or None,
            new_status=status,
            created_by=actor,
            changed_by=actor,
            comments=comments,
        )
    )
    if o.status:
        o.change(actor, status=status)
    else:
        o.status = status
    if status == "PENDING_APPROVAL":
        recipients = db.scalars(
            select(User)
            .join(Assignment, Assignment.user_id == User.id)
            .join(Role, Assignment.role_id == Role.id)
            .where(
                Role.name.in_(["MANAGER", "ADMIN"]),
                User.is_active,
                User.id != o.created_by,
            )
        ).unique()
    else:
        recipients = [db.get(User, o.created_by)]
    subject = {
        "PENDING_APPROVAL": "Approval required",
        "CONFIRMED": "Order approved" if o.requires_approval else "Order confirmed",
        "REJECTED": "Order rejected",
        "CANCELLED": "Order cancelled",
    }[status]
    for user in recipients:
        msg = (
            f"{o.order_number} · INR {o.total_amount:.2f} · {status.replace('_', ' ')}"
        )
        db.add(
            Notice(
                user_id=user.id,
                order_id=o.id,
                type=status,
                message=msg,
                created_by=actor,
            )
        )
        db.add(
            Event(
                event_id=uuid4().hex,
                event_type=status,
                aggregate_id=o.id,
                payload={
                    "to": user.email,
                    "subject": f"{subject} · {o.order_number[:11]}",
                    "message": f"{subject}\n\nOrder {o.order_number}\nTotal INR {o.total_amount:,.2f}\n\n"
                    + (
                        "Open Stockroom → Approvals to review this order."
                        if status == "PENDING_APPROVAL"
                        else "Open Stockroom to view your order history."
                    ),
                },
                created_by=actor,
            )
        )


def price(product, qty):
    base = product.unit_price * qty
    tax = (base * product.tax_rate / 100).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    return base, tax


@api.post("/orders/preview")
def preview(data: Basket, db=DB, u=Sales):
    """Quote current prices without taking locks or reserving stock."""
    subtotal = tax = Decimal(0)
    for line in data.items:
        product = get(db, Product, line.product_id)
        check(
            product.is_active and get(db, Category, product.category_id).is_active,
            409,
            "Product unavailable",
        )
        base, amount = price(product, line.quantity)
        subtotal += base
        tax += amount
    total = subtotal + tax
    check(total < 10**10, 422, "Total exceeds supported amount")
    return dict(
        subtotal=str(subtotal),
        tax_amount=str(tax),
        total_amount=str(total),
        requires_approval=total > get(db, Config, 1).approval_threshold,
    )


def destination(customer):
    try:
        address = DeliveryAddress.model_validate(customer, from_attributes=True)
    except ValidationError:
        check(
            False,
            422,
            "Edit the customer first. A phone, street address, city, state and PIN are required.",
        )
    check(
        address.address.casefold() != address.city.casefold(),
        422,
        "Enter the street and building, not only the city",
    )
    return address.model_dump()


def submit(db, u, data, key, response, *, checkout=None):
    get(db, User, u.id, True)
    fingerprint = digest((checkout or data).model_dump_json())
    existing = db.scalar(
        select(Order).filter_by(created_by=u.id, idempotency_key=key).with_for_update()
    )
    if existing:
        check(
            existing.request_hash == fingerprint,
            409,
            "Retry key already used for another order",
        )
        response.status_code = 200
        return row(existing)
    customer = get(db, Customer, data.customer_id)
    check(customer.is_active, 409, "Inactive customer")
    delivery = destination(customer)
    config = get(db, Config, 1)
    ids = [x.product_id for x in data.items]
    stock = balances(db, ids)
    from collections import Counter

    requested = Counter()
    for line in data.items:
        requested[line.product_id] += line.quantity
    for pid, quantity in requested.items():
        check(
            pid in stock
            and stock[pid].quantity_on_hand - stock[pid].quantity_reserved >= quantity,
            409,
            "Insufficient available stock",
        )
    subtotal = tax = Decimal(0)
    lines = []
    for line in data.items:
        p = get(db, Product, line.product_id)
        check(
            p.is_active
            and get(db, Category, p.category_id).is_active
            and p.id in stock,
            409,
            "Product unavailable",
        )
        base, t = price(p, line.quantity)
        subtotal += base
        tax += t
        lines.append(
            Item(
                **line.model_dump(),
                unit_price=p.unit_price,
                tax_rate=p.tax_rate,
                tax_amount=t,
                line_total=base + t,
                created_by=u.id,
            )
        )
    total = subtotal + tax
    check(total < 10**10, 422, "Total exceeds supported amount")
    pending = total > config.approval_threshold
    order = Order(
        destination=delivery,
        customer_id=data.customer_id,
        created_by=u.id,
        order_number="SO-" + uuid4().hex.upper(),
        status="",
        subtotal=subtotal,
        tax_amount=tax,
        total_amount=total,
        requires_approval=pending,
        approval_threshold=config.approval_threshold,
        idempotency_key=key,
        request_hash=fingerprint,
    )
    db.add(order)
    db.flush()
    for item in lines:
        item.order_id = order.id
        db.add(item)
        db.flush()
        s = stock[item.product_id]
        move(db, s, u.id, "RESERVE", 0, item.quantity, order.id)
        db.add(
            Reservation(
                order_item_id=item.id,
                created_by=u.id,
                quantity=item.quantity,
                status="RESERVED" if pending else "CONSUMED",
            )
        )
        if not pending:
            move(db, s, u.id, "CONSUME", -item.quantity, -item.quantity, order.id)
    if pending:
        db.add(Approval(order_id=order.id, created_by=u.id))
    transition(db, order, "PENDING_APPROVAL" if pending else "CONFIRMED", u.id)
    return row(order)


@api.post("/orders", status_code=201)
def place(
    data: Submission,
    response: Response,
    idempotency_key: str = Header(pattern=r"^[!-~]{1,128}$"),
    db=DB,
    u=Sales,
):
    return submit(db, u, data, idempotency_key, response)


def visible(u):
    return bool(u.permissions & {"MANAGER", "ADMIN"})


def orders_for(db, u):
    stmt = select(Order).order_by(Order.id.desc())
    return list(db.scalars(stmt if visible(u) else stmt.filter_by(created_by=u.id)))


@api.get("/orders")
def orders(db=DB, u=Actor):
    return [row(x) for x in orders_for(db, u)]


def allowed(db, u, oid):
    o = get(db, Order, oid)
    check(visible(u) or u.id == o.created_by, 403, "Private order")
    return o


@api.get("/orders/{oid}/history")
def history(oid: int, db=DB, u=Actor):
    allowed(db, u, oid)
    return [
        row(x)
        for x in db.scalars(
            select(History).filter_by(order_id=oid).order_by(History.id)
        )
    ]


@api.get("/products/{pid}/orders")
def product_orders(pid: int, db=DB, u=Actor):
    get(db, Product, pid)
    stmt = (
        select(Order, Item)
        .join(Item, Item.order_id == Order.id)
        .where(Item.product_id == pid)
        .order_by(Order.created_at.desc(), Item.id.desc())
    )
    if not visible(u):
        stmt = stmt.where(Order.created_by == u.id)
    return [
        {
            "id": item.id,
            "order_id": order.id,
            "order_number": order.order_number,
            "created_at": order.created_at,
            "customer_id": order.customer_id,
            "status": order.status,
            "quantity": item.quantity,
            "tax_rate": str(item.tax_rate),
            "line_total": str(item.line_total),
        }
        for order, item in db.execute(stmt)
    ]


@api.get("/orders/{oid}")
def details(oid: int, db=DB, u=Actor):
    o = allowed(db, u, oid)
    return row(o) | {
        "items": [row(x) for x in db.scalars(select(Item).filter_by(order_id=oid))],
        "history": history(oid, db, u),
    }


@api.get("/approvals/pending")
def pending(db=DB, u=Manager):
    return [row(x) for x in db.scalars(select(Approval).filter_by(decision="PENDING"))]


@api.get("/approvals/history")
def decisions(db=DB, u=Manager):
    return [
        row(x)
        for x in db.scalars(select(Approval).where(Approval.decision != "PENDING"))
    ]


@api.get("/approvals/{aid}")
def approval(aid: int, db=DB, u=Manager):
    a = get(db, Approval, aid)
    return row(a) | {"order": details(a.order_id, db, u)}


def decide(db, u, oid, action, reason=None):
    o = get(db, Order, oid, True)
    if action == "CANCELLED":
        check(
            u.id == o.created_by or "ADMIN" in u.permissions,
            403,
            "Only creator or Admin can cancel",
        )
    else:
        check(u.id != o.created_by, 403, "Cannot decide own order")
    check(o.status == "PENDING_APPROVAL")
    a = db.scalar(select(Approval).filter_by(order_id=oid).with_for_update())
    check(a and a.decision == "PENDING")
    approved = action == "APPROVED"
    items = list(db.scalars(select(Item).filter_by(order_id=oid)))
    stocks = balances(db, [i.product_id for i in items])
    for i in items:
        r = db.scalar(
            select(Reservation).filter_by(order_item_id=i.id).with_for_update()
        )
        check(r and r.status == "RESERVED")
        move(
            db,
            stocks[i.product_id],
            u.id,
            "CONSUME" if approved else "RELEASE",
            -r.quantity if approved else 0,
            -r.quantity,
            oid,
            reason,
        )
        r.change(u.id, status="CONSUMED" if approved else "RELEASED")
    a.change(
        u.id,
        decision=action,
        decided_by=u.id,
        decided_at=now(),
        rejection_reason=reason if action == "REJECTED" else None,
    )
    transition(db, o, "CONFIRMED" if approved else action, u.id, reason)
    return row(o)


@api.post("/orders/{oid}/cancel")
def cancel(oid: int, data: Reason, db=DB, u=Actor):
    return decide(db, u, oid, "CANCELLED", data.reason)


class Dispatch(Input):
    courier: str = Field(max_length=100)
    tracking: str = Field(max_length=100)
    expected_at: AwareDatetime


def milestone(db, order, actor, stage, changes):
    previous = (order.shipment or {}).get("stage", order.status)
    shipment = {**(order.shipment or {}), **changes, "stage": stage}
    order.change(actor.id, shipment=shipment)
    db.add(
        History(
            order_id=order.id,
            old_status=previous,
            new_status=stage,
            changed_by=actor.id,
            created_by=actor.id,
            comments=shipment["courier"] + " · " + shipment["tracking"],
        )
    )
    return shipment


@api.post("/orders/{oid}/dispatch")
def dispatch(oid: int, data: Dispatch, db=DB, u=Manager):
    order = get(db, Order, oid, True)
    check(
        order.status == "CONFIRMED" and not order.shipment,
        409,
        "Only confirmed, unshipped orders can be dispatched",
    )
    stamp = now().replace(tzinfo=UTC)
    check(data.expected_at > stamp, 422, "Expected delivery must be in the future")
    if not order.destination:
        order.destination = destination(get(db, Customer, order.customer_id))
    return milestone(
        db,
        order,
        u,
        "DISPATCHED",
        {
            "courier": data.courier,
            "tracking": data.tracking,
            "expected_at": data.expected_at.astimezone(UTC).isoformat(),
            "dispatched_at": stamp.isoformat(),
        },
    )


@api.post("/orders/{oid}/deliver")
def deliver(oid: int, db=DB, u=Manager):
    order = get(db, Order, oid, True)
    check(
        order.status == "CONFIRMED"
        and (order.shipment or {}).get("stage") == "DISPATCHED",
        409,
        "Dispatch the order first",
    )
    return milestone(
        db,
        order,
        u,
        "DELIVERED",
        {"delivered_at": now().replace(tzinfo=UTC).isoformat()},
    )


@api.post("/approvals/{aid}/approve")
def approve(aid: int, db=DB, u=Manager):
    return decide(db, u, get(db, Approval, aid).order_id, "APPROVED")


@api.post("/approvals/{aid}/reject")
def reject(aid: int, data: Reason, db=DB, u=Manager):
    return decide(db, u, get(db, Approval, aid).order_id, "REJECTED", data.reason)
