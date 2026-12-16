from .core import engine
from .auth import create, Signup, assign
from .models import Config, User, Role
from sqlalchemy.orm import Session
from sqlalchemy import select
from getpass import getpass
import os

with Session(engine) as db, db.begin():
    for name in ["SALES", "MANAGER", "ADMIN", "CUSTOMER"]:
        if not db.scalar(select(Role).filter_by(name=name)):
            db.add(Role(name=name))
    if not db.get(Config, 1):
        db.add(Config(id=1, approval_threshold=50000, currency="INR"))
    if not db.scalar(select(User.id).limit(1)):
        user = create(
            db,
            Signup(
                full_name="Administrator",
                email=os.getenv("ADMIN_EMAIL", "admin@example.org"),
                password=os.getenv("ADMIN_PASSWORD")
                or getpass("Initial admin password: "),
            ),
        )
        assign(db, user, {"ADMIN"}, user.id)
