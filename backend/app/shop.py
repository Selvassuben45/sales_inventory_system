"""Customer-only views. No staff identifiers or internal notes in responses."""

from fastapi import Header, Response
from sqlalchemy import select

from .auth import DB, Shopper, api, check
from .catalog import DeliveryAddress, get
from .models import Category, Customer, History, Item, Order, Product, Stock, User
from .orders import Basket, Submission, preview, submit


class Checkout(Basket):
    delivery: DeliveryAddress


@api.get("/shop/products")
def products(db=DB, u=Shopper):
    stmt = (
        select(Product, Category.name, Stock)
        .join(Category, Product.category_id == Category.id)
        .join(Stock, Stock.product_id == Product.id)
        .where(Product.is_active, Category.is_active)
        .order_by(Product.name)
    )
    return [
        {
            "id": p.id,
            "name": p.name,
            "category": category,
            "sku": p.sku,
            "unit_price": str(p.unit_price),
            "tax_rate": str(p.tax_rate),
            "specifications": p.specifications,
            "image_key": p.image_key,
            "in_stock": s.quantity_on_hand > s.quantity_reserved,
        }
        for p, category, s in db.execute(stmt)
    ]


@api.post("/shop/preview")
def quote(data: Basket, db=DB, u=Shopper):
    return preview(data, db, u)


def own_orders(u):
    return (
        select(Order)
        .join(Customer, Order.customer_id == Customer.id)
        .where(Customer.account_id == u.id, Order.created_by == u.id)
    )


def summary(o):
    return {
        "id": o.id,
        "order_number": o.order_number,
        "status": o.status,
        "total_amount": str(o.total_amount),
        "created_at": o.created_at,
        "shipment": o.shipment,
    }


@api.get("/shop/orders")
def orders(db=DB, u=Shopper):
    return [
        summary(o) for o in db.scalars(own_orders(u).order_by(Order.created_at.desc()))
    ]


@api.get("/shop/orders/{oid}")
def order(oid: int, db=DB, u=Shopper):
    o = db.scalar(own_orders(u).where(Order.id == oid))
    check(o, 404, "Order not found")
    lines = (
        select(Item, Product.name)
        .join(Product, Item.product_id == Product.id)
        .where(Item.order_id == oid)
    )
    return summary(o) | {
        "subtotal": str(o.subtotal),
        "tax_amount": str(o.tax_amount),
        "destination": o.destination,
        "items": [
            {
                "name": name,
                "quantity": i.quantity,
                "unit_price": str(i.unit_price),
                "line_total": str(i.line_total),
                "tax_rate": str(i.tax_rate),
            }
            for i, name in db.execute(lines)
        ],
        "history": [
            {"status": h.new_status, "time": h.created_at}
            for h in db.scalars(
                select(History).where(History.order_id == oid).order_by(History.id)
            )
        ],
    }


@api.post("/shop/orders", status_code=201)
def checkout(
    data: Checkout,
    response: Response,
    idempotency_key: str = Header(pattern=r"^[!-~]{1,128}$"),
    db=DB,
    u=Shopper,
):
    get(db, User, u.id, True)
    c = db.scalar(select(Customer).filter_by(account_id=u.id).with_for_update())
    if c is None:
        c = Customer(
            account_id=u.id,
            email=u.email,
            created_by=u.id,
            **data.delivery.model_dump(),
        )
        db.add(c)
        db.flush()
    else:
        check(c.is_active, 409, "Ordering is disabled. Contact the store.")
        if not db.scalar(
            select(Order.id).filter_by(created_by=u.id, idempotency_key=idempotency_key)
        ):
            c.change(u.id, **data.delivery.model_dump())
    result = submit(
        db,
        u,
        Submission(customer_id=c.id, items=data.items),
        idempotency_key,
        response,
        checkout=data,
    )
    return summary(db.get(Order, result["id"]))
