from decimal import Decimal
from typing import Literal, Protocol, Sequence

from pydantic import BaseModel
from sqlalchemy.orm import Session

ListingKind = Literal["products", "services"]
Sort = Literal["name", "price_asc", "price_desc"]


class PublicVendor(BaseModel):
    id: str
    name: str
    description: str | None = None


class Listing(BaseModel):
    id: str
    kind: ListingKind
    vendor: PublicVendor
    name: str
    description: str
    category: str
    unit: str | None = None
    unit_price: Decimal | None = None
    currency: str | None = None
    stock: Decimal | None = None
    available: bool


class ListingPage(BaseModel):
    items: list[Listing]
    total: int
    categories: list[str]


class Catalogue(Protocol):
    """The shared vendor catalogue supplies only approved, active masonry records."""

    def listings(self, db: Session, kind: ListingKind) -> Sequence[Listing]: ...
    def listing(self, db: Session, kind: ListingKind, listing_id: str) -> Listing | None: ...
    def vendor(self, db: Session, vendor_id: str) -> PublicVendor | None: ...
    def reserve(self, db: Session, listing: Listing, quantity: Decimal) -> bool: ...
    def release(self, db: Session, vendor_id: str, listing_id: str, quantity: Decimal) -> None: ...


class PendingCatalogue:
    def listings(self, db: Session, kind: ListingKind) -> Sequence[Listing]:
        return ()

    def listing(self, db: Session, kind: ListingKind, listing_id: str) -> Listing | None:
        return None

    def vendor(self, db: Session, vendor_id: str) -> PublicVendor | None:
        return None

    def reserve(self, db: Session, listing: Listing, quantity: Decimal) -> bool:
        return False

    def release(self, db: Session, vendor_id: str, listing_id: str, quantity: Decimal) -> None:
        raise RuntimeError("Vendor inventory integration is unavailable")


def get_catalogue() -> Catalogue:
    return PendingCatalogue()
