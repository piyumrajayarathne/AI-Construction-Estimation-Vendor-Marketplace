from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.models.vendor import VendorProfile, VendorProduct, VendorService
from app.modules.vendors.schemas import (
    ActivityOut, DashboardOut, ProductInput, ProductOut, ProductPatch,
    ProfileOut, ProfilePatch, ServiceInput, ServiceOut, ServicePatch,
)

router = APIRouter(prefix="/api/vendor", tags=["vendor"])


def vendor_user(user: User = Depends(get_current_user)) -> User:
    if user.role != "vendor":
        raise HTTPException(status_code=403, detail="Vendor account required")
    return user


def profile_for(db: Session, user: User) -> VendorProfile:
    profile = db.get(VendorProfile, user.id)
    if profile is None:
        profile = VendorProfile(user_id=user.id, contact_person=user.full_name)
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile


def require_publish_approval(db: Session, user: User, is_active: bool) -> None:
    if is_active and profile_for(db, user).approval_status != "approved":
        raise HTTPException(status_code=403, detail="Vendor approval is required before publishing listings")


def owned(db: Session, model: type, item_id: str, user: User):
    item = db.scalar(select(model).where(model.id == item_id, model.vendor_id == user.id))
    if item is None:
        raise HTTPException(status_code=404, detail="Listing not found")
    return item


def listing_values(payload):
    values = payload.model_dump()
    if values.get("image_reference") is not None:
        values["image_reference"] = str(values["image_reference"])
    return values


def validate_patch_nulls(changes: dict, nullable_fields: set[str]) -> None:
    invalid = [key for key, value in changes.items() if value is None and key not in nullable_fields]
    if invalid:
        raise HTTPException(status_code=422, detail=f"Fields cannot be null: {', '.join(invalid)}")


@router.get("/profile", response_model=ProfileOut)
def get_profile(db: Session = Depends(get_db), user: User = Depends(vendor_user)):
    return profile_for(db, user)


@router.patch("/profile", response_model=ProfileOut)
def update_profile(payload: ProfilePatch, db: Session = Depends(get_db), user: User = Depends(vendor_user)):
    profile = profile_for(db, user)
    changes = payload.model_dump(exclude_unset=True)
    validate_patch_nulls(changes, set())
    for key, value in changes.items():
        if key == "verification_documents" and value is not None:
            value = [str(url) for url in value]
        setattr(profile, key, value)
    profile.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(profile)
    return profile


@router.get("/dashboard", response_model=DashboardOut)
def dashboard(db: Session = Depends(get_db), user: User = Depends(vendor_user)):
    profile = profile_for(db, user)
    products = db.scalars(select(VendorProduct).where(VendorProduct.vendor_id == user.id)).all()
    services = db.scalars(select(VendorService).where(VendorService.vendor_id == user.id)).all()
    events = []
    for kind, records, label_field in (("product", products, "name"), ("service", services, "title")):
        for record in records:
            state = "active" if record.is_active else "draft"
            events.append(ActivityOut(type=kind, label=f"Updated {state} {kind} listing", item_name=getattr(record, label_field), created_at=record.updated_at))
    events.sort(key=lambda event: event.created_at, reverse=True)
    return DashboardOut(
        profile=profile,
        active_products=sum(item.is_active for item in products),
        active_services=sum(item.is_active for item in services),
        recent_activity=events[:8],
    )


@router.get("/products", response_model=list[ProductOut])
def list_products(search: str | None = Query(default=None, max_length=120), category: str | None = Query(default=None), db: Session = Depends(get_db), user: User = Depends(vendor_user)):
    query = select(VendorProduct).where(VendorProduct.vendor_id == user.id)
    if search:
        term = f"%{search.strip()}%"
        query = query.where(or_(VendorProduct.name.ilike(term), VendorProduct.description.ilike(term)))
    if category:
        query = query.where(VendorProduct.category == category)
    return list(db.scalars(query.order_by(VendorProduct.updated_at.desc())).all())


@router.post("/products", response_model=ProductOut, status_code=201)
def create_product(payload: ProductInput, db: Session = Depends(get_db), user: User = Depends(vendor_user)):
    require_publish_approval(db, user, payload.is_active)
    product = VendorProduct(vendor_id=user.id, **listing_values(payload))
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@router.patch("/products/{item_id}", response_model=ProductOut)
def update_product(item_id: str, payload: ProductPatch, db: Session = Depends(get_db), user: User = Depends(vendor_user)):
    product = owned(db, VendorProduct, item_id, user)
    changes = payload.model_dump(exclude_unset=True)
    validate_patch_nulls(changes, {"stock_quantity", "image_reference"})
    if "is_active" in changes:
        require_publish_approval(db, user, changes["is_active"])
    for key, value in changes.items():
        if key == "image_reference" and value is not None:
            value = str(value)
        setattr(product, key, value)
    product.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(product)
    return product


@router.delete("/products/{item_id}", status_code=204)
def delete_product(item_id: str, db: Session = Depends(get_db), user: User = Depends(vendor_user)):
    db.delete(owned(db, VendorProduct, item_id, user))
    db.commit()


@router.get("/services", response_model=list[ServiceOut])
def list_services(search: str | None = Query(default=None, max_length=120), category: str | None = Query(default=None), db: Session = Depends(get_db), user: User = Depends(vendor_user)):
    query = select(VendorService).where(VendorService.vendor_id == user.id)
    if search:
        term = f"%{search.strip()}%"
        query = query.where(or_(VendorService.title.ilike(term), VendorService.description.ilike(term)))
    if category:
        query = query.where(VendorService.category == category)
    return list(db.scalars(query.order_by(VendorService.updated_at.desc())).all())


@router.post("/services", response_model=ServiceOut, status_code=201)
def create_service(payload: ServiceInput, db: Session = Depends(get_db), user: User = Depends(vendor_user)):
    require_publish_approval(db, user, payload.is_active)
    service = VendorService(vendor_id=user.id, **listing_values(payload))
    db.add(service)
    db.commit()
    db.refresh(service)
    return service


@router.patch("/services/{item_id}", response_model=ServiceOut)
def update_service(item_id: str, payload: ServicePatch, db: Session = Depends(get_db), user: User = Depends(vendor_user)):
    service = owned(db, VendorService, item_id, user)
    changes = payload.model_dump(exclude_unset=True)
    validate_patch_nulls(changes, {"price", "image_reference"})
    if "is_active" in changes:
        require_publish_approval(db, user, changes["is_active"])
    for key, value in changes.items():
        if key == "image_reference" and value is not None:
            value = str(value)
        setattr(service, key, value)
    service.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(service)
    return service


@router.delete("/services/{item_id}", status_code=204)
def delete_service(item_id: str, db: Session = Depends(get_db), user: User = Depends(vendor_user)):
    db.delete(owned(db, VendorService, item_id, user))
    db.commit()
