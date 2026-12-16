"""Optional catalog artwork and product specifications."""

from alembic import op
import sqlalchemy as sa

revision = "d292fa6ac911"
down_revision = "cd8376530810"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("products", sa.Column("image_key", sa.String(24)))
    op.add_column("products", sa.Column("specifications", sa.String(500)))


def downgrade():
    op.drop_column("products", "specifications")
    op.drop_column("products", "image_key")
