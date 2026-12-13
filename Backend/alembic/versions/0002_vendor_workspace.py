"""vendor workspace profiles and listings

Revision ID: 0002_vendor_workspace
Revises: 0001
Create Date: 2026-12-10
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0002_vendor_workspace"
down_revision: Union[str, None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "vendor_profiles",
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("business_name", sa.String(255), nullable=False, server_default=""),
        sa.Column("contact_person", sa.String(255), nullable=False, server_default=""),
        sa.Column("phone", sa.String(40), nullable=False, server_default=""),
        sa.Column("business_address", sa.Text(), nullable=False, server_default=""),
        sa.Column("coverage_areas", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("business_type", sa.String(80), nullable=False, server_default="supplier"),
        sa.Column("categories", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("verification_documents", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("approval_status", sa.String(24), nullable=False, server_default="pending"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "vendor_products",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("vendor_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("category", sa.String(80), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("unit", sa.String(40), nullable=False),
        sa.Column("price", sa.Numeric(12, 2), nullable=False),
        sa.Column("stock_quantity", sa.Integer(), nullable=True),
        sa.Column("availability", sa.String(32), nullable=False, server_default="available"),
        sa.Column("coverage_areas", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("image_reference", sa.String(512), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("price >= 0", name="ck_vendor_products_price_nonnegative"),
        sa.CheckConstraint("stock_quantity IS NULL OR stock_quantity >= 0", name="ck_vendor_products_stock_nonnegative"),
    )
    op.create_index("ix_vendor_products_vendor_id", "vendor_products", ["vendor_id"])
    op.create_index("ix_vendor_products_category", "vendor_products", ["category"])
    op.create_table(
        "vendor_services",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("vendor_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("category", sa.String(80), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("pricing_model", sa.String(32), nullable=False, server_default="quote"),
        sa.Column("price", sa.Numeric(12, 2), nullable=True),
        sa.Column("unit", sa.String(80), nullable=False, server_default=""),
        sa.Column("availability", sa.String(32), nullable=False, server_default="available"),
        sa.Column("coverage_areas", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("image_reference", sa.String(512), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("price IS NULL OR price >= 0", name="ck_vendor_services_price_nonnegative"),
    )
    op.create_index("ix_vendor_services_vendor_id", "vendor_services", ["vendor_id"])
    op.create_index("ix_vendor_services_category", "vendor_services", ["category"])


def downgrade() -> None:
    op.drop_table("vendor_services")
    op.drop_table("vendor_products")
    op.drop_table("vendor_profiles")
