"""Create marketplace transactions."""

from alembic import op
import sqlalchemy as sa

revision = "0002_marketplace_transactions"
down_revision = "0001"
branch_labels = None
depends_on = None

TABLE = "marketplace_transactions"


def upgrade() -> None:
    op.create_table(
        TABLE,
        sa.Column("id", sa.String(36), nullable=False),
        sa.Column("customer_id", sa.String(36), nullable=False),
        sa.Column("vendor_id", sa.String(36), nullable=False),
        sa.Column("submission_id", sa.String(36), nullable=False),
        sa.Column("request_hash", sa.String(64), nullable=False),
        sa.Column("kind", sa.String(12), nullable=False),
        sa.Column("listing_kind", sa.String(12), nullable=False),
        sa.Column("listing_id", sa.String(64), nullable=False),
        sa.Column("listing_name", sa.String(255), nullable=False),
        sa.Column("vendor_name", sa.String(255), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("quantity", sa.Numeric(12, 3), nullable=True),
        sa.Column("unit", sa.String(80), nullable=True),
        sa.Column("unit_price", sa.Numeric(14, 2), nullable=True),
        sa.Column("total", sa.Numeric(22, 2), nullable=True),
        sa.Column("currency", sa.String(3), nullable=True),
        sa.Column("stock_reserved", sa.Boolean(), nullable=False),
        sa.Column("location", sa.String(500), nullable=False),
        sa.Column("contact", sa.String(255), nullable=False),
        sa.Column("requirements", sa.Text(), nullable=True),
        sa.Column("project_info", sa.Text(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("preferred_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("vendor_response", sa.Text(), nullable=True),
        sa.Column("quote_amount", sa.Numeric(14, 2), nullable=True),
        sa.Column("quote_currency", sa.String(3), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["customer_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["vendor_id"], ["users.id"]),
        sa.UniqueConstraint("customer_id", "submission_id", name="uq_marketplace_submission"),
    )
    op.create_index("ix_marketplace_customer_kind", TABLE, ["customer_id", "kind", "created_at"])
    op.create_index("ix_marketplace_vendor_kind", TABLE, ["vendor_id", "kind", "created_at"])


def downgrade() -> None:
    op.drop_table(TABLE)
