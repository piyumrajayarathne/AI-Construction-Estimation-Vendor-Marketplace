from datetime import datetime, timezone
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, field_validator

from app.modules.marketplace.catalogue import ListingKind

TransactionKind = Literal["orders", "bookings", "rfqs"]


class TransactionIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    submission_id: UUID
    listing_id: str = Field(min_length=1, max_length=64)
    listing_kind: ListingKind
    quantity: Decimal | None = Field(default=None, gt=0, max_digits=12, decimal_places=3)
    expected_unit_price: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    unit: str | None = Field(default=None, min_length=1, max_length=80)
    location: str = Field(min_length=1, max_length=500)
    contact: str = Field(min_length=1, max_length=255)
    requirements: str | None = Field(default=None, min_length=1, max_length=4000)
    project_info: str | None = Field(default=None, max_length=2000)
    notes: str | None = Field(default=None, max_length=2000)
    preferred_at: AwareDatetime | None = None


class VendorUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    status: Literal["accepted", "rejected", "processing", "completed", "scheduled", "in_progress", "responded"]
    response: str | None = Field(default=None, min_length=1, max_length=4000)
    quote_amount: Decimal | None = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    quote_currency: str | None = Field(default=None, pattern=r"^[A-Z]{3}$")


class TransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    customer_id: str
    vendor_id: str
    kind: TransactionKind
    listing_id: str
    listing_kind: ListingKind
    listing_name: str
    vendor_name: str
    status: str
    quantity: Decimal | None
    unit: str | None
    unit_price: Decimal | None
    total: Decimal | None
    currency: str | None
    location: str
    contact: str
    requirements: str | None
    project_info: str | None
    notes: str | None
    preferred_at: datetime | None
    vendor_response: str | None
    quote_amount: Decimal | None
    quote_currency: str | None
    created_at: datetime
    updated_at: datetime

    @field_validator("preferred_at", "created_at", "updated_at")
    @classmethod
    def include_utc_offset(cls, value: datetime | None) -> datetime | None:
        if value is not None and value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value
