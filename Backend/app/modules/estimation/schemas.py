from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class EstimationLine(BaseModel):
    item_id: str | None = None
    description: str
    category: str | None = None
    unit: str | None = None
    quantity: Decimal | None = None
    rate: Decimal | None = None
    amount: Decimal | None = None
    rate_source: str | None = None
    source: str | None = None
    status: str | None = None  # calculated | unavailable
    reason: str | None = None


class EstimationOut(BaseModel):
    status: str
    engine: str | None = "stub"
    reason: str | None = None
    lines: list[EstimationLine] = Field(default_factory=list)
    missing_data: list[str] = Field(default_factory=list)
    verification_status: str | None = "unverified"
    requested_at: datetime | None = None
    total_amount: Decimal | None = None
    currency: str = "LKR"
    calculated_count: int = 0
