"""Latest account suspension and email delivery details."""

import sqlalchemy as sa

from alembic import op

revision = "a0526a398167"
down_revision = "f142828df201"


def upgrade():
    op.add_column("users", sa.Column("deactivated_at", sa.DateTime()))
    op.add_column("users", sa.Column("deactivated_by", sa.BigInteger()))
    op.add_column("users", sa.Column("deactivation_reason", sa.String(500)))
    op.create_foreign_key(
        "fk_deactivator", "users", "users", ["deactivated_by"], ["id"]
    )
    op.add_column("outbox_events", sa.Column("last_error", sa.String(200)))
    op.add_column("outbox_events", sa.Column("manual_by", sa.BigInteger()))
    op.create_foreign_key(
        "fk_retry_actor", "outbox_events", "users", ["manual_by"], ["id"]
    )


def downgrade():
    op.drop_constraint("fk_retry_actor", "outbox_events", type_="foreignkey")
    op.drop_column("outbox_events", "manual_by")
    op.drop_column("outbox_events", "last_error")
    op.drop_constraint("fk_deactivator", "users", type_="foreignkey")
    for name in ("deactivated_at", "deactivated_by", "deactivation_reason"):
        op.drop_column("users", name)
