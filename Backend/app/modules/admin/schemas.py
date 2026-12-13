from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class AdminLoginIn(BaseModel):
    email: str
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    email: str
    full_name: str
    role: str
    is_active: bool
    vendor_status: str | None = None
    created_at: datetime


class UserStatusIn(BaseModel):
    is_active: bool


class VendorStatusIn(BaseModel):
    status: str = Field(pattern="^(approved|rejected|suspended)$")


class VendorOut(UserOut):
    project_count: int = 0


class ProjectOut(BaseModel):
    id: str
    name: str
    status: str
    owner_id: str
    owner_name: str
    owner_email: str
    created_at: datetime
    document_count: int


class DocumentOut(BaseModel):
    id: str
    project_id: str
    project_name: str
    owner_email: str
    file_name: str
    file_type: str
    document_kind: str
    status: str
    verification_status: str
    uploaded_at: datetime
    page_count: int | None
    error_message: str | None


class AuditOut(BaseModel):
    id: str
    admin_id: str
    admin_email: str
    action: str
    target_type: str
    target_id: str
    details: dict | None
    created_at: datetime
