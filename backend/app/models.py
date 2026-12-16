from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    CheckConstraint,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.mysql import DATETIME
from sqlalchemy.orm import Mapped
from sqlalchemy.orm import mapped_column as col

from .core import Base, now

money = Numeric(12, 2)
rate = Numeric(9, 4)


def pk():
    return col(BigInteger, primary_key=True)


def fk(table, **kw):
    return col(BigInteger, ForeignKey(table + ".id"), **kw)


def field(t, **kw):
    return col(t, nullable=False, **kw)


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = pk()
    full_name: Mapped[str] = field(String(120))
    email = field(String(254), unique=True)
    password_hash = field(String(255))
    is_active = field(Boolean, default=True)
    deactivated_at = col(DATETIME())
    deactivated_by = fk("users")
    deactivation_reason = col(String(500))
    last_login_at = col(DATETIME(fsp=6))


class Role(Base):
    __tablename__ = "roles"
    id = pk()
    name = field(String(20), unique=True)
    description = col(String(200))


class Assignment(Base):
    __tablename__ = "user_roles"
    user_id = fk("users", primary_key=True)
    role_id = fk("roles", primary_key=True)


class Login(Base):
    __tablename__ = "sessions"
    id = pk()
    user_id = fk("users", nullable=False)
    refresh_token_hash = field(String(64), unique=True)
    expires_at = field(DATETIME(fsp=6))
    revoked_at = col(DATETIME(fsp=6))


class Customer(Base):
    __tablename__ = "customers"
    id = pk()
    account_id = fk("users", unique=True)
    name = field(String(120))
    email = col(String(254))
    phone = col(String(32))
    address = col(Text)
    city = col(String(120))
    state = col(String(120))
    pin_code = col(String(6))
    is_active = field(Boolean, default=True)


class Category(Base):
    __tablename__ = "categories"
    id = pk()
    name = field(String(120), unique=True)
    description = col(Text)
    is_active = field(Boolean, default=True)


class Product(Base):
    __tablename__ = "products"
    id = pk()
    category_id = fk("categories", nullable=False)
    sku = field(String(64), unique=True)
    image_key = col(String(24))
    specifications = col(String(500))
    name = field(String(120))
    unit_price = field(money)
    tax_rate = field(rate)
    is_active = field(Boolean, default=True)
    __table_args__ = (CheckConstraint("unit_price>=0 AND tax_rate>=0"),)


class Stock(Base):
    __tablename__ = "inventory"
    id = pk()
    product_id = fk("products", nullable=False, unique=True)
    quantity_on_hand = field(Integer, default=0)
    quantity_reserved = field(Integer, default=0)
    __table_args__ = (
        CheckConstraint("quantity_reserved>=0 AND quantity_on_hand>=quantity_reserved"),
    )


class Movement(Base):
    __tablename__ = "inventory_movements"
    id = pk()
    product_id = fk("products", nullable=False)
    movement_type = field(String(30))
    quantity_delta_on_hand = field(Integer)
    quantity_delta_reserved = field(Integer)
    reference_type = field(String(30))
    reference_id = field(BigInteger)
    notes = col(Text)


class Config(Base):
    __tablename__ = "system_settings"
    id = col(BigInteger, primary_key=True, autoincrement=False)
    approval_threshold = field(money)
    currency = field(String(3))
    __table_args__ = (CheckConstraint("id=1 AND approval_threshold>=0"),)


class Order(Base):
    __tablename__ = "sales_orders"
    id = pk()
    order_number = field(String(50), unique=True)
    customer_id = fk("customers", nullable=False)
    idempotency_key = field(String(128, collation="utf8mb4_bin"))
    request_hash = field(String(64))
    destination = col(JSON)
    shipment = col(JSON)
    approval_threshold = field(money)
    requires_approval = field(Boolean)
    subtotal = field(money)
    tax_amount = field(money)
    total_amount = field(money)
    status = field(String(30), index=True)
    __table_args__ = (UniqueConstraint("created_by", "idempotency_key"),)


class Item(Base):
    __tablename__ = "sales_order_items"
    id = pk()
    order_id = fk("sales_orders", nullable=False)
    product_id = fk("products", nullable=False)
    quantity = field(Integer)
    unit_price = field(money)
    tax_rate = field(rate)
    tax_amount = field(money)
    line_total = field(money)
    __table_args__ = (CheckConstraint("quantity>0 AND unit_price>=0 AND tax_rate>=0"),)


class Reservation(Base):
    __tablename__ = "stock_reservations"
    id = pk()
    order_item_id = fk("sales_order_items", nullable=False, unique=True)
    quantity = field(Integer)
    status = field(String(20))
    __table_args__ = (CheckConstraint("quantity>0"),)


class Approval(Base):
    __tablename__ = "approval_requests"
    id = pk()
    order_id = fk("sales_orders", nullable=False, unique=True)
    decision = field(String(30), default="PENDING")
    decided_by = fk("users")
    requested_at = field(DATETIME(fsp=6), default=now)
    decided_at = col(DATETIME(fsp=6))
    rejection_reason = col(Text)


class History(Base):
    __tablename__ = "order_status_history"
    id = pk()
    order_id = fk("sales_orders", nullable=False)
    old_status = col(String(30))
    new_status = field(String(30))
    changed_by = fk("users", nullable=False)
    comments = col(Text)
    __table_args__ = (Index("history_time", "order_id", "created_at"),)


class Notice(Base):
    __tablename__ = "notifications"
    id = pk()
    user_id = fk("users", nullable=False)
    order_id = fk("sales_orders")
    type = field(String(30))
    message = field(Text)
    is_read = field(Boolean, default=False)
    __table_args__ = (Index("inbox", "user_id", "is_read", "created_at"),)


class Event(Base):
    __tablename__ = "outbox_events"
    id = pk()
    event_id = field(String(64), unique=True)
    event_type = field(String(30))
    aggregate_type = field(String(30), default="ORDER")
    aggregate_id = field(BigInteger)
    payload = field(JSON)
    status = field(String(20), default="PENDING")
    last_error = col(String(200))
    manual_by = fk("users")
    attempts = field(Integer, default=0)
    next_attempt_at = field(DATETIME(fsp=6), default=now)
    sent_at = col(DATETIME(fsp=6))
    __table_args__ = (Index("due", "status", "next_attempt_at"),)
