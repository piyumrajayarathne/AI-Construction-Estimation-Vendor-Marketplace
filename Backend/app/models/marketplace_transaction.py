from datetime import datetime
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.user import utcnow


class MarketplaceTransaction(Base):
    __tablename__ = "marketplace_transactions"
    __table_args__ = (
        UniqueConstraint("customer_id", "submission_id", name="uq_marketplace_submission"),
        Index("ix_marketplace_customer_kind", "customer_id", "kind", "created_at"),
        Index("ix_marketplace_vendor_kind", "vendor_id", "kind", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    customer_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    vendor_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    submission_id: Mapped[str] = mapped_column(String(36))
    request_hash: Mapped[str] = mapped_column(String(64))
    kind: Mapped[str] = mapped_column(String(12))
    listing_kind: Mapped[str] = mapped_column(String(12))
    listing_id: Mapped[str] = mapped_column(String(64))
    listing_name: Mapped[str] = mapped_column(String(255))
    vendor_name: Mapped[str] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(20), default="pending")
    quantity: Mapped[Decimal | None] = mapped_column(Numeric(12, 3))
    unit: Mapped[str | None] = mapped_column(String(80))
    unit_price: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    total: Mapped[Decimal | None] = mapped_column(Numeric(22, 2))
    currency: Mapped[str | None] = mapped_column(String(3))
    stock_reserved: Mapped[bool] = mapped_column(Boolean, default=False)
    location: Mapped[str] = mapped_column(String(500))
    contact: Mapped[str] = mapped_column(String(255))
    requirements: Mapped[str | None] = mapped_column(Text)
    project_info: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    preferred_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    vendor_response: Mapped[str | None] = mapped_column(Text)
    quote_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    quote_currency: Mapped[str | None] = mapped_column(String(3))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
