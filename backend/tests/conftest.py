import os
from dotenv import dotenv_values
from sqlalchemy.engine import make_url

url = make_url(
    os.environ.get("DATABASE_URL") or dotenv_values("../.env")["DATABASE_URL"]
)
assert url.database in ("sales_inventory_db", "sales_inventory_test")
os.environ["DATABASE_URL"] = url.set(database="sales_inventory_test").render_as_string(
    hide_password=False
)
from alembic.config import Config
from alembic.command import upgrade

upgrade(Config("alembic.ini"), "head")
os.environ["ADMIN_PASSWORD"] = "IntegrationTestsOnly!"
import app.bootstrap
