from datetime import datetime, timezone
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class MasonryItem(Base):
    """
    One masonry line found in an uploaded document (existing BOQ or specification).

    The values are what the document says. Nothing here is calculated.
    `original` keeps the first extracted values, so a reviewer's correction
    can always be compared with what the document really said.
    """

    __tablename__ = "masonry_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), index=True)
    document_id: Mapped[str] = mapped_column(ForeignKey("documents.id"), index=True)

    # where it came from
    source_kind: Mapped[str] = mapped_column(String(32))  # existing_boq | specification
    page_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source_text: Mapped[str] = mapped_column(Text)
    item_code: Mapped[str | None] = mapped_column(String(32), nullable=True)

    description: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(32))
    attributes: Mapped[dict | None] = mapped_column(JSON, nullable=True)  # thickness_mm, mortar_mix ...

    # as written in the document
    quantity_raw: Mapped[str | None] = mapped_column(String(64), nullable=True)
    unit_raw: Mapped[str | None] = mapped_column(String(32), nullable=True)

    # cleaned values used by the estimation
    quantity: Mapped[Decimal | None] = mapped_column(Numeric(14, 3), nullable=True)
    unit: Mapped[str | None] = mapped_column(String(8), nullable=True)
    rate: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    rate_source: Mapped[str | None] = mapped_column(String(255), nullable=True)

    issues: Mapped[list] = mapped_column(JSON, default=list)
    status: Mapped[str] = mapped_column(String(20), default="needs_review")  # needs_review | verified | rejected
    original: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    reviewed_by_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    review_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    document = relationship("Document")
    decisions = relationship(
        "VerificationDecision",
        back_populates="item",
        cascade="all, delete-orphan",
        order_by="VerificationDecision.created_at",
    )


class VerificationDecision(Base):
    """Audit record: who reviewed which item, what it was before and what it became."""

    __tablename__ = "verification_decisions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), index=True)
    item_id: Mapped[str] = mapped_column(ForeignKey("masonry_items.id"), index=True)
    reviewer_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    reviewer_email: Mapped[str] = mapped_column(String(255))
    action: Mapped[str] = mapped_column(String(20))  # confirm | correct | reject | needs_review
    previous: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    new: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    item = relationship("MasonryItem", back_populates="decisions")
