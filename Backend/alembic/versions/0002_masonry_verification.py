"""masonry items and verification decisions

Revision ID: 0002_masonry_verification
Revises: 0001
Create Date: 2026-12-10

NOTE for the team: if another branch also adds a migration on top of 0001,
whoever merges second changes `down_revision` to the other migration's id,
so there is only one head (check with `alembic heads`).
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0002_masonry_verification"
down_revision: Union[str, None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "masonry_items",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("project_id", sa.String(length=36), sa.ForeignKey("projects.id"), nullable=False),
        sa.Column("document_id", sa.String(length=36), sa.ForeignKey("documents.id"), nullable=False),
        sa.Column("source_kind", sa.String(length=32), nullable=False),
        sa.Column("page_number", sa.Integer(), nullable=True),
        sa.Column("source_text", sa.Text(), nullable=False),
        sa.Column("item_code", sa.String(length=32), nullable=True),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("category", sa.String(length=32), nullable=False),
        sa.Column("attributes", sa.JSON(), nullable=True),
        sa.Column("quantity_raw", sa.String(length=64), nullable=True),
        sa.Column("unit_raw", sa.String(length=32), nullable=True),
        sa.Column("quantity", sa.Numeric(14, 3), nullable=True),
        sa.Column("unit", sa.String(length=8), nullable=True),
        sa.Column("rate", sa.Numeric(14, 2), nullable=True),
        sa.Column("rate_source", sa.String(length=255), nullable=True),
        sa.Column("issues", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("original", sa.JSON(), nullable=True),
        sa.Column("reviewed_by_email", sa.String(length=255), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("review_note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_masonry_items_project_id", "masonry_items", ["project_id"])
    op.create_index("ix_masonry_items_document_id", "masonry_items", ["document_id"])

    op.create_table(
        "verification_decisions",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("project_id", sa.String(length=36), sa.ForeignKey("projects.id"), nullable=False),
        sa.Column("item_id", sa.String(length=36), sa.ForeignKey("masonry_items.id"), nullable=False),
        sa.Column("reviewer_id", sa.String(length=36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("reviewer_email", sa.String(length=255), nullable=False),
        sa.Column("action", sa.String(length=20), nullable=False),
        sa.Column("previous", sa.JSON(), nullable=True),
        sa.Column("new", sa.JSON(), nullable=True),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_verification_decisions_project_id", "verification_decisions", ["project_id"])
    op.create_index("ix_verification_decisions_item_id", "verification_decisions", ["item_id"])


def downgrade() -> None:
    op.drop_table("verification_decisions")
    op.drop_table("masonry_items")
