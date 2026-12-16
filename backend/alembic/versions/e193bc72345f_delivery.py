"""Structured delivery address and order snapshots."""

from alembic import op
import sqlalchemy as sa

revision = "e193bc72345f"
down_revision = "d292fa6ac911"


def upgrade():
    for name, size in [("city", 120), ("state", 120), ("pin_code", 6)]:
        op.add_column("customers", sa.Column(name, sa.String(size)))
    for name in ("destination", "shipment"):
        op.add_column("sales_orders", sa.Column(name, sa.JSON()))


def downgrade():
    for name in ("destination", "shipment"):
        op.drop_column("sales_orders", name)
    for name in ("city", "state", "pin_code"):
        op.drop_column("customers", name)
