"""Merge the feature migration heads for a single backend upgrade target."""

from typing import Sequence, Union


revision: str = "0003_merge_heads"
down_revision: Union[str, Sequence[str], None] = (
    "0002",
    "0002_masonry_verification",
    "0002_vendor_workspace",
    "0002_marketplace_transactions",
)
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
