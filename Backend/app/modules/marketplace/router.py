from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Path, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.modules.marketplace import service
from app.modules.marketplace.catalogue import (
    Catalogue, Listing, ListingKind, ListingPage, PublicVendor, Sort, get_catalogue,
)
from app.modules.marketplace.schemas import TransactionIn, TransactionKind, TransactionOut, VendorUpdate

router = APIRouter(prefix="/api/marketplace", tags=["marketplace"])
Database = Annotated[Session, Depends(get_db)]
CatalogueDep = Annotated[Catalogue, Depends(get_catalogue)]
Offset = Annotated[int, Query(ge=0)]
Limit = Annotated[int, Query(ge=1, le=100)]
StatusFilter = Annotated[str | None, Query(max_length=20)]


def customer(user: Annotated[User, Depends(get_current_user)]) -> User:
    if user.role != "customer":
        raise HTTPException(403, "Customer account required")
    return user


def vendor(user: Annotated[User, Depends(get_current_user)]) -> User:
    if user.role != "vendor":
        raise HTTPException(403, "Vendor account required")
    return user


Customer = Annotated[User, Depends(customer)]
Vendor = Annotated[User, Depends(vendor)]


@router.get("/vendors/{vendor_id}", response_model=PublicVendor)
def public_vendor(vendor_id: Annotated[str, Path(min_length=1, max_length=64)],
                  db: Database, catalogue: CatalogueDep):
    if not (record := catalogue.vendor(db, vendor_id)):
        raise HTTPException(404, "Vendor not found")
    return record


@router.get("/vendor/{kind}", response_model=list[TransactionOut])
def vendor_inbox(kind: TransactionKind, db: Database, user: Vendor,
                 status: StatusFilter = None, offset: Offset = 0, limit: Limit = 30):
    return service.inbox(db, kind, user, status, offset, limit)


@router.get("/vendor/{kind}/{reference}", response_model=TransactionOut)
def vendor_detail(kind: TransactionKind, reference: UUID, db: Database, user: Vendor):
    return service.owned(db, kind, str(reference), user)


@router.post("/vendor/{kind}/{reference}/status", response_model=TransactionOut)
def vendor_status(kind: TransactionKind, reference: UUID, data: VendorUpdate,
                  db: Database, catalogue: CatalogueDep, user: Vendor):
    return service.transition(db, catalogue, service.owned(db, kind, str(reference), user),
                              data.status, user, data)


@router.get("/transactions/{kind}", response_model=list[TransactionOut])
def history(kind: TransactionKind, db: Database, user: Customer,
            status: StatusFilter = None, offset: Offset = 0, limit: Limit = 30):
    return service.inbox(db, kind, user, status, offset, limit)


@router.get("/transactions/{kind}/{reference}", response_model=TransactionOut)
def transaction_detail(kind: TransactionKind, reference: UUID, db: Database, user: Customer):
    return service.owned(db, kind, str(reference), user)


@router.post("/transactions/{kind}", response_model=TransactionOut, status_code=201)
def submit(kind: TransactionKind, data: TransactionIn, db: Database,
           catalogue: CatalogueDep, user: Customer):
    return service.create(db, catalogue, kind, user, data)


@router.post("/transactions/{kind}/{reference}/{action}", response_model=TransactionOut)
def customer_status(kind: TransactionKind, reference: UUID, action: Literal["cancel", "accept", "reject"],
                    db: Database, catalogue: CatalogueDep, user: Customer):
    target = {"cancel": "cancelled", "accept": "accepted", "reject": "rejected"}[action]
    return service.transition(db, catalogue, service.owned(db, kind, str(reference), user), target, user)


@router.get("/{kind}", response_model=ListingPage)
def browse(kind: ListingKind, db: Database, catalogue: CatalogueDep,
           search: Annotated[str, Query(max_length=150)] = "",
           category: Annotated[str, Query(max_length=100)] = "",
           min_price: Annotated[Decimal | None, Query(ge=0, max_digits=14, decimal_places=2)] = None,
           max_price: Annotated[Decimal | None, Query(ge=0, max_digits=14, decimal_places=2)] = None,
           available: bool | None = None, sort: Sort = "name", offset: Offset = 0, limit: Limit = 18):
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(422, "Minimum price exceeds maximum price")
    eligible = catalogue.listings(db, kind)
    search = search.strip().casefold()
    items = [
        row for row in eligible
        if (not category or row.category == category)
        and (available is None or row.available == available)
        and (not search or any(search in value.casefold() for value in
                               (row.name, row.description, row.category, row.vendor.name)))
        and (min_price is None or row.unit_price is not None and row.unit_price >= min_price)
        and (max_price is None or row.unit_price is not None and row.unit_price <= max_price)
    ]
    items.sort(key=lambda row: (row.name.casefold(), row.id))
    if sort != "name":
        direction = -1 if sort == "price_desc" else 1
        items.sort(key=lambda row: (row.unit_price is None, (row.unit_price or 0) * direction))
    return ListingPage(items=items[offset:offset + limit], total=len(items),
                       categories=sorted({row.category for row in eligible}))


@router.get("/{kind}/{listing_id}", response_model=Listing)
def listing_detail(kind: ListingKind, listing_id: Annotated[str, Path(min_length=1, max_length=64)], db: Database, catalogue: CatalogueDep):
    if not (record := catalogue.listing(db, kind, listing_id)):
        raise HTTPException(404, "Listing not found")
    return record
