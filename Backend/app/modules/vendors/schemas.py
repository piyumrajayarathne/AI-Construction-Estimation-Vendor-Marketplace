from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, StringConstraints
from typing_extensions import Annotated

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]
Text = Annotated[str, StringConstraints(max_length=5000)]
Area = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


class ProfilePatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    business_name: Name | None = None
    contact_person: Name | None = None
    phone: Annotated[str, StringConstraints(strip_whitespace=True, max_length=40)] | None = None
    business_address: Text | None = None
    coverage_areas: list[Area] | None = Field(default=None, max_length=50)
    description: Text | None = None
    business_type: Literal["supplier", "contractor", "manufacturer", "mixed"] | None = None
    categories: list[Area] | None = Field(default=None, max_length=50)
    verification_documents: list[HttpUrl] | None = Field(default=None, max_length=10)


class ProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    user_id: str
    business_name: str
    contact_person: str
    phone: str
    business_address: str
    coverage_areas: list[str]
    description: str
    business_type: str
    categories: list[str]
    verification_documents: list[str]
    approval_status: str
    updated_at: datetime


class ProductInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name
    category: Literal["bricks", "concrete_blocks", "cement", "sand", "masonry_tools", "other"]
    description: Text = ""
    unit: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
    price: float = Field(ge=0, le=1_000_000_000)
    stock_quantity: int | None = Field(default=None, ge=0, le=2_000_000_000)
    availability: Literal["available", "limited", "on_request", "unavailable"] = "available"
    coverage_areas: list[Area] = Field(default_factory=list, max_length=50)
    image_reference: HttpUrl | None = None
    is_active: bool = False


class ProductPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Name | None = None
    category: Literal["bricks", "concrete_blocks", "cement", "sand", "masonry_tools", "other"] | None = None
    description: Text | None = None
    unit: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)] | None = None
    price: float | None = Field(default=None, ge=0, le=1_000_000_000)
    stock_quantity: int | None = Field(default=None, ge=0, le=2_000_000_000)
    availability: Literal["available", "limited", "on_request", "unavailable"] | None = None
    coverage_areas: list[Area] | None = Field(default=None, max_length=50)
    image_reference: HttpUrl | None = None
    is_active: bool | None = None


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    vendor_id: str
    name: str
    category: str
    description: str
    unit: str
    price: float
    stock_quantity: int | None
    availability: str
    coverage_areas: list[str]
    image_reference: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime


class ServiceInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: Name
    category: Literal["brick_laying", "block_laying", "wall_construction", "masonry_repair", "other"]
    description: Text = ""
    pricing_model: Literal["fixed", "per_unit", "quote"] = "quote"
    price: float | None = Field(default=None, ge=0, le=1_000_000_000)
    unit: Annotated[str, StringConstraints(max_length=80)] = ""
    availability: Literal["available", "limited", "on_request", "unavailable"] = "available"
    coverage_areas: list[Area] = Field(default_factory=list, max_length=50)
    image_reference: HttpUrl | None = None
    is_active: bool = False


class ServicePatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: Name | None = None
    category: Literal["brick_laying", "block_laying", "wall_construction", "masonry_repair", "other"] | None = None
    description: Text | None = None
    pricing_model: Literal["fixed", "per_unit", "quote"] | None = None
    price: float | None = Field(default=None, ge=0, le=1_000_000_000)
    unit: Annotated[str, StringConstraints(max_length=80)] | None = None
    availability: Literal["available", "limited", "on_request", "unavailable"] | None = None
    coverage_areas: list[Area] | None = Field(default=None, max_length=50)
    image_reference: HttpUrl | None = None
    is_active: bool | None = None


class ServiceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    vendor_id: str
    title: str
    category: str
    description: str
    pricing_model: str
    price: float | None
    unit: str
    availability: str
    coverage_areas: list[str]
    image_reference: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime


class ActivityOut(BaseModel):
    type: str
    label: str
    item_name: str
    created_at: datetime


class DashboardOut(BaseModel):
    profile: ProfileOut
    active_products: int
    active_services: int
    pending_rfqs: None = None
    quotations_submitted: None = None
    orders_received: None = None
    service_bookings: None = None
    recent_activity: list[ActivityOut]
