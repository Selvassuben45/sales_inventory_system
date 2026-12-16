"""Initialize only the empty, isolated Compose assessment database."""

import os

from app.auth import Signup, assign, create
from app.catalog import move
from app.core import engine, settings
from app.demo_history import seed
from app.demo_visuals import samples
from app.models import Category, Customer, Product, Stock, User
from sqlalchemy import select
from sqlalchemy.orm import Session

if (
    engine.url.host != "db"
    or engine.url.database != "sales_inventory_db"
    or settings.smtp_host
    or settings.app_env != "development"
):
    raise SystemExit("Expected an isolated preview-only database")

import app.bootstrap  # noqa: F401

with Session(engine) as db, db.begin():
    admin = db.scalar(select(User).filter_by(email="admin@example.org"))
    if not admin:
        raise SystemExit("Unexpected database owner")
    if db.scalar(select(User.id).filter_by(email="demo.sales@example.org")):
        print("Demo data already initialized")
    else:
        for role in ("SALES", "MANAGER"):
            account = create(
                db,
                Signup(
                    email=f"demo.{role.lower()}@example.org",
                    full_name=f"Demo {role.title()}",
                    password=os.environ[f"{role}_PASSWORD"],
                ),
                admin.id,
            )
            assign(db, account, {role}, admin.id)
        category = Category(name="Office equipment", created_by=admin.id)
        db.add(category)
        db.flush()
        for i, (name, image, specs) in enumerate(samples):
            product = Product(
                category_id=category.id,
                name="Demo · " + name,
                sku=f"DEMO-OFFICE-{i}",
                specifications=specs,
                image_key=image,
                unit_price=[60000, 30000, 12000, 4000, 3000, 1500][i],
                tax_rate=18,
                created_by=admin.id,
            )
            db.add(product)
            db.flush()
            stock = Stock(product_id=product.id, created_by=admin.id)
            db.add(stock)
            db.flush()
            move(db, stock, admin.id, "ADJUST", 20, 0, notes="Sample opening balance")
        for i, name in enumerate(("Atlas", "Meridian", "Coastal", "Harbour")):
            db.add(
                Customer(
                    name="Demo · " + name,
                    email=f"customer{i}@example.org",
                    phone=f"900000000{i}",
                    address=f"{i + 1} Example Street",
                    city="Chennai",
                    state="Tamil Nadu",
                    pin_code="600001",
                    created_by=admin.id,
                )
            )
        db.flush()
        # Reload MySQL DECIMAL values before passing prices to the order service.
        db.expire_all()
        seed(db)
