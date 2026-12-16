from sqlalchemy import func, select

from .auth import DB, Actor, Admin, Manager, api, check
from .catalog import balance, get, row
from .core import now
from .models import Approval, Event, Notice, Order, Stock
from .orders import visible
from .report_schemas import ApprovalReport, InventoryReport, SalesReport, Summary


@api.get("/notifications")
def inbox(db=DB, u=Actor):
    return [
        row(x)
        for x in db.scalars(
            select(Notice).filter_by(user_id=u.id).order_by(Notice.id.desc())
        )
    ]


@api.patch("/notifications/{nid}/read")
def read(nid: int, db=DB, u=Actor):
    x = get(db, Notice, nid, True)
    check(x.user_id == u.id, 403, "Private message")
    x.change(u.id, is_read=True)
    return row(x)


@api.get("/outbox")
def failed(db=DB, u=Admin):
    return [
        row(x)
        for x in db.scalars(select(Event).where(Event.status.in_(["FAILED", "RETRY"])))
    ]


@api.get("/outbox/history")
def mail_history(db=DB, u=Admin):
    query = (
        select(Event, Order.order_number)
        .outerjoin(
            Order, (Event.aggregate_id == Order.id) & (Event.aggregate_type == "ORDER")
        )
        .order_by(Event.id.desc())
    )
    return [
        {
            "id": e.id,
            "status": e.status,
            "created_at": e.created_at,
            "sent_at": e.sent_at,
            "next_attempt_at": e.next_attempt_at
            if e.status in ("RETRY", "PENDING")
            else None,
            "recipient": e.payload.get("to"),
            "subject": "Stockroom \u00b7 "
            + e.payload.get("subject", "Sales order update"),
            "message": e.payload.get("message", ""),
            "order_number": number,
            "attempts": e.attempts,
            "last_error": e.last_error,
        }
        for e, number in db.execute(query)
    ]


@api.post("/outbox/{eid}/retry", status_code=202)
def retry_mail(eid: int, db=DB, u=Admin):
    event = get(db, Event, eid, True)
    check(event.status == "FAILED", 409, "Only failed messages can be retried")
    event.change(u.id, manual_by=u.id, status="PENDING", next_attempt_at=now())
    return {"id": eid, "status": event.status}


def scoped(stmt, user):
    return stmt if visible(user) else stmt.where(Order.created_by == user.id)


@api.get("/dashboard/sales", response_model=SalesReport)
def sales(db=DB, u=Actor):
    totals = scoped(
        select(Order.status, func.count(), func.sum(Order.total_amount)).group_by(
            Order.status
        ),
        u,
    )
    groups = {status: (count, total) for status, count, total in db.execute(totals)}
    counts = {k: v[0] for k, v in groups.items()}
    return {
        "sales": str(groups.get("CONFIRMED", (0, "0.00"))[1]),
        "orders": sum(counts.values()),
        "pending": counts.get("PENDING_APPROVAL", 0),
        "status_counts": counts,
    }


@api.get("/dashboard/inventory", response_model=InventoryReport)
def inventory_summary(db=DB, u=Actor):
    hand, held = db.execute(
        select(func.sum(Stock.quantity_on_hand), func.sum(Stock.quantity_reserved))
    ).one()
    available = Stock.quantity_on_hand - Stock.quantity_reserved
    low = select(Stock).where(available <= 5).order_by(available, Stock.product_id)
    return {
        "on_hand": int(hand or 0),
        "reserved": int(held or 0),
        "available": int(hand or 0) - int(held or 0),
        "low_stock": [balance(s) for s in db.scalars(low)],
    }


@api.get("/dashboard/approvals", response_model=ApprovalReport)
def approval_summary(db=DB, u=Manager):
    counts = dict(
        db.execute(
            select(Approval.decision, func.count()).group_by(Approval.decision)
        ).all()
    )
    return {"decisions": counts, "pending": counts.get("PENDING", 0)}


@api.get("/dashboard/summary", response_model=Summary)
def dashboard(db=DB, u=Actor):
    recent = scoped(select(Order), u).order_by(Order.id.desc()).limit(8)
    return dict(
        **sales(db, u),
        **inventory_summary(db, u),
        recent=[row(o) for o in db.scalars(recent)],
    )
