from decimal import Decimal
from pydantic import EmailStr, Field, create_model
from fastapi import Query
from sqlalchemy import select
from .auth import api, Input, check, Admin, Actor, DB, require
from .models import Customer, Category, Product, Config, Stock, Movement
from typing import Annotated, Literal

Price = Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=2)]
Name = Annotated[str, Field(max_length=120)]


class CategoryData(Input):
    name: Name
    description: str | None = None
    is_active: bool = True


class ProductData(Input):
    image_key: (
        Literal["laptop", "mini-pc", "monitor", "dock", "keyboard", "mouse"] | None
    ) = None
    specifications: str | None = Field(None, max_length=500)
    category_id: int = Field(gt=0)
    sku: str = Field(max_length=64)
    name: Name
    unit_price: Price
    tax_rate: Decimal = Field(ge=0, max_digits=9, decimal_places=4)
    is_active: bool = True


class DeliveryAddress(Input):
    name: Name
    address: str = Field(min_length=8)
    city: str = Field(min_length=2, max_length=120)
    state: str = Field(min_length=2, max_length=120)
    pin_code: str = Field(pattern=r"^[1-9][0-9]{5}$")
    phone: str = Field(pattern=r"^(?:\+91[ -]?)?[1-9][0-9]{9}$")


class CustomerData(DeliveryAddress):
    email: EmailStr | None = None
    is_active: bool = True


class Threshold(Input):
    approval_threshold: Price


class Adjustment(Input):
    product_id: int
    quantity: int = Field(strict=True, ge=-2147483647, le=2147483647)
    reason: str


def row(x):
    def serialize(v):
        return str(v) if isinstance(v, Decimal) else v

    return {c.name: serialize(getattr(x, c.name)) for c in x.__table__.columns}


def get(db, model, key, lock=False):
    x = db.get(model, key, with_for_update=lock)
    check(x, 404, "Record not found")
    return x


def catalog(path, model, schema, permission):
    url = "/" + path
    patch = create_model(
        "Edit" + model.__name__,
        __base__=Input,
        **{k: (f.rebuild_annotation(), None) for k, f in schema.model_fields.items()},
    )

    @api.get(url, name="list_" + path)
    def listing(
        q: str = "",
        offset: int = Query(0, ge=0),
        limit: int = Query(100, ge=1, le=500),
        db=DB,
        u=Actor,
    ):
        stmt = (
            select(model)
            .where(model.name.contains(q, autoescape=True))
            .order_by(model.id.desc())
            .offset(offset)
            .limit(limit)
        )
        return [row(x) for x in db.scalars(stmt)]

    @api.get(url + "/{key}", name="read_" + path)
    def one(key: int, db=DB, u=Actor):
        return row(get(db, model, key))

    @api.post(url, status_code=201, name="add_" + path)
    def add(data: schema, db=DB, u=permission):
        if model == Product:
            check(get(db, Category, data.category_id).is_active)
        x = model(**data.model_dump(), created_by=u.id)
        db.add(x)
        db.flush()
        if model == Product:
            db.add(Stock(product_id=x.id, created_by=u.id))
        return row(x)

    @api.patch(url + "/{key}", name="edit_" + path)
    def edit(key: int, data: patch, db=DB, u=permission):
        fields = data.model_dump(exclude_unset=True)
        if "category_id" in fields:
            check(get(db, Category, data.category_id).is_active)
        x = get(db, model, key, True)
        x.change(u.id, **fields)
        return row(x)


catalog("categories", Category, CategoryData, Admin)
catalog("products", Product, ProductData, Admin)
catalog("customers", Customer, CustomerData, require("ADMIN", "SALES"))


@api.get("/settings")
def config(db=DB, u=Admin):
    return row(get(db, Config, 1))


@api.patch("/settings")
def configure(data: Threshold, db=DB, u=Admin):
    x = get(db, Config, 1, True)
    x.change(u.id, **data.model_dump())
    return row(x)


def balances(db, ids, lock=True):
    stmt = select(Stock).where(Stock.product_id.in_(ids)).order_by(Stock.product_id)
    return {
        s.product_id: s for s in db.scalars(stmt.with_for_update() if lock else stmt)
    }


def move(db, s, actor, kind, physical, reserved, order=None, notes=None):
    hand = s.quantity_on_hand + physical
    held = s.quantity_reserved + reserved
    check(
        0 <= held <= hand <= 2147483647,
        409,
        "Insufficient available stock or invalid balance",
    )
    s.change(actor, quantity_on_hand=hand, quantity_reserved=held)
    db.add(
        Movement(
            product_id=s.product_id,
            created_by=actor,
            movement_type=kind,
            quantity_delta_on_hand=physical,
            quantity_delta_reserved=reserved,
            reference_type="ORDER" if order else "PRODUCT",
            reference_id=order or s.product_id,
            notes=notes,
        )
    )


def balance(s):
    return row(s) | {"available": s.quantity_on_hand - s.quantity_reserved}


@api.get("/inventory")
def inventory(db=DB, u=Actor):
    return [balance(x) for x in db.scalars(select(Stock))]


@api.get("/inventory/movements")
def movements(db=DB, u=Actor):
    return [
        row(x)
        for x in db.scalars(select(Movement).order_by(Movement.id.desc()).limit(500))
    ]


@api.get("/inventory/{pid}")
def stock(pid: int, db=DB, u=Actor):
    s = balances(db, [pid], False).get(pid)
    check(s, 404, "Product missing")
    return balance(s)


@api.post("/inventory/adjustments")
def adjust(data: Adjustment, db=DB, u=Admin):
    s = balances(db, [data.product_id]).get(data.product_id)
    check(s, 404, "Product missing")
    check(data.quantity, 422, "Quantity must be nonzero")
    move(db, s, u.id, "ADJUST", data.quantity, 0, notes=data.reason)
    return balance(s)
