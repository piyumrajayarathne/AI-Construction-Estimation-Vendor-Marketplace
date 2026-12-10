from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class DecisionOut(BaseModel):
    id: str
    action: str
    reviewer_email: str
    previous: dict | None = None
    new: dict | None = None
    note: str | None = None
    created_at: datetime


class MasonryItemOut(BaseModel):
    id: str
    project_id: str
    document_id: str
    document_name: str | None = None
    source_kind: str
    page_number: int | None = None
    source_text: str
    item_code: str | None = None
    description: str
    category: str
    attributes: dict | None = None
    quantity_raw: str | None = None
    unit_raw: str | None = None
    quantity: Decimal | None = None
    unit: str | None = None
    rate: Decimal | None = None
    rate_source: str | None = None
    issues: list[str] = Field(default_factory=list)
    status: str
    original: dict | None = None
    reviewed_by_email: str | None = None
    reviewed_at: datetime | None = None
    review_note: str | None = None
    created_at: datetime


class MasonryItemDetail(MasonryItemOut):
    decisions: list[DecisionOut] = Field(default_factory=list)


class ExtractionOut(BaseModel):
    added: int
    documents_read: int
    skipped: list[dict] = Field(default_factory=list)


class ReviewIn(BaseModel):
    action: Literal["confirm", "correct", "reject", "needs_review"]
    description: str | None = Field(default=None, max_length=2000)
    quantity: Decimal | None = Field(default=None, max_digits=14, decimal_places=3)
    unit: str | None = Field(default=None, max_length=16)
    rate: Decimal | None = Field(default=None, max_digits=14, decimal_places=2)
    rate_source: str | None = Field(default=None, max_length=255)
    note: str | None = Field(default=None, max_length=1000)
