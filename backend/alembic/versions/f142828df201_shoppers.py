"""Link checkout profiles to individual shopper accounts."""

from alembic import op
import sqlalchemy as sa

revision = "f142828df201"
down_revision = "e193bc72345f"


def upgrade():
    op.add_column("customers", sa.Column("account_id", sa.BigInteger()))
    op.create_unique_constraint("uq_customer_account", "customers", ["account_id"])
    op.create_foreign_key(
        "fk_customer_account", "customers", "users", ["account_id"], ["id"]
    )
    op.execute(
        "INSERT INTO roles (name, created_at) SELECT 'CUSTOMER', UTC_TIMESTAMP() WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name='CUSTOMER')"
    )


def downgrade():
    if op.get_bind().scalar(
        sa.text("SELECT count(*) FROM customers WHERE account_id IS NOT NULL")
    ):
        raise RuntimeError("Export and unlink customer accounts before downgrade")
    op.execute("DELETE FROM roles WHERE name='CUSTOMER'")
    op.drop_constraint("fk_customer_account", "customers", type_="foreignkey")
    op.drop_index("uq_customer_account", table_name="customers")
    op.drop_column("customers", "account_id")
