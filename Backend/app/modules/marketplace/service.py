from datetime import timezone
from decimal import Decimal
from hashlib import sha256

from fastapi import HTTPException
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.marketplace_transaction import MarketplaceTransaction as Transaction
from app.models.user import User, utcnow
from app.modules.marketplace.catalogue import Catalogue
from app.modules.marketplace.schemas import TransactionIn, TransactionKind, VendorUpdate

VENDOR_TRANSITIONS = {
    "orders": {"pending": {"accepted", "rejected"}, "accepted": {"processing"},
               "processing": {"completed"}},
    "bookings": {"pending": {"accepted", "rejected"}, "accepted": {"scheduled"},
                 "scheduled": {"in_progress"}, "in_progress": {"completed"}},
    "rfqs": {"pending": {"responded", "rejected"}},
}


def validated_order_total(unit_price: Decimal, quantity: Decimal) -> Decimal:
    exact_total = unit_price * quantity
    if exact_total >= Decimal("1e20"):
        raise HTTPException(422, "Order total exceeds the supported amount")
    if exact_total.quantize(Decimal("0.01")) != exact_total:
        raise HTTPException(422, "Order total exceeds the supported precision")
    return exact_total


def owned(db: Session, kind: TransactionKind, reference: str, user: User) -> Transaction:
    owner = Transaction.customer_id if user.role == "customer" else Transaction.vendor_id
    transaction = db.scalar(select(Transaction).where(
        Transaction.id == reference, Transaction.kind == kind, owner == user.id,
    ))
    if transaction is None:
        raise HTTPException(404, "Transaction not found")
    return transaction


def inbox(db: Session, kind: TransactionKind, user: User, status: str | None,
          offset: int, limit: int) -> list[Transaction]:
    owner = Transaction.customer_id if user.role == "customer" else Transaction.vendor_id
    query = select(Transaction).where(owner == user.id, Transaction.kind == kind)
    if status:
        query = query.where(Transaction.status == status)
    return list(db.scalars(query.order_by(Transaction.created_at.desc(), Transaction.id)
                           .offset(offset).limit(limit)))


def create(db: Session, catalogue: Catalogue, kind: TransactionKind,
           customer: User, data: TransactionIn) -> Transaction:
    submission_id = str(data.submission_id)
    fingerprint = sha256(f"{kind}:{data.model_dump_json()}".encode()).hexdigest()
    previous_query = select(Transaction).where(
        Transaction.customer_id == customer.id, Transaction.submission_id == submission_id,
    )

    def replay(previous: Transaction) -> Transaction:
        if previous.request_hash != fingerprint:
            raise HTTPException(409, "Submission key was already used for a different request")
        return previous

    if previous := db.scalar(previous_query):
        return replay(previous)

    if kind == "orders" and (data.listing_kind != "products" or data.quantity is None):
        raise HTTPException(422, "Orders require a product and quantity")
    if kind == "bookings" and (data.listing_kind != "services" or not data.requirements
                               or data.preferred_at is None or data.preferred_at <= utcnow()):
        raise HTTPException(422, "Bookings require a service, scope of work and future preferred time")
    if kind == "rfqs" and (not data.requirements or bool(data.quantity) != bool(data.unit)):
        raise HTTPException(422, "Quotations require a description and both quantity and unit if specified")

    listing = catalogue.listing(db, data.listing_kind, data.listing_id)
    if listing is None or not listing.available:
        if previous := db.scalar(previous_query):
            return replay(previous)
        raise HTTPException(409, "This listing is unavailable")
    vendor = db.get(User, listing.vendor.id)
    if vendor is None or vendor.role != "vendor":
        raise HTTPException(409, "This vendor is unavailable")

    unit_price = total = currency = None
    if kind == "orders":
        if listing.unit_price is None or listing.currency is None or listing.unit is None:
            raise HTTPException(409, "Request a quotation for this product")
        if data.expected_unit_price is not None and data.expected_unit_price != listing.unit_price:
            raise HTTPException(409, "The unit price changed. Refresh the listing before ordering")
        unit_price = listing.unit_price
        currency = listing.currency
        total = validated_order_total(unit_price, data.quantity)

        total = (unit_price * data.quantity).quantize(Decimal("0.01"), rounding="ROUND_HALF_UP")
        if total >= Decimal("1e20"):
            raise HTTPException(422, "Order total exceeds the supported amount")
        # SQLite's Numeric bind stores fractional amounts through binary floating point.
        if db.get_bind().dialect.name == "sqlite" and Decimal(format(float(total), ".2f")) != total:
            raise HTTPException(422, "Order total exceeds the supported precision")

    transaction = Transaction(
        customer_id=customer.id, vendor_id=vendor.id, kind=kind,
        submission_id=submission_id, request_hash=fingerprint, listing_kind=listing.kind,
        listing_id=listing.id, listing_name=listing.name, vendor_name=listing.vendor.name,
        quantity=data.quantity if kind != "bookings" else None,
        unit=listing.unit if kind == "orders" else data.unit if kind == "rfqs" else None,
        unit_price=unit_price, total=total, currency=currency,
        stock_reserved=kind == "orders" and listing.stock is not None,
        location=data.location, contact=data.contact, requirements=data.requirements,
        project_info=data.project_info, notes=data.notes,
        preferred_at=data.preferred_at.astimezone(timezone.utc) if kind == "bookings" else None,
    )
    db.add(transaction)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        if previous := db.scalar(previous_query):
            return replay(previous)
        raise
    if kind == "orders" and not catalogue.reserve(db, listing, data.quantity):
        db.rollback()
        raise HTTPException(409, "Product stock, price or availability has changed")
    db.commit()
    db.refresh(transaction)
    return transaction


def transition(db: Session, catalogue: Catalogue, transaction: Transaction, target: str,
               actor: User, vendor_update: VendorUpdate | None = None) -> Transaction:
    source = transaction.status
    if actor.role == "vendor":
        allowed = VENDOR_TRANSITIONS[transaction.kind].get(source, set())
    elif source == "pending":
        allowed = {"cancelled"}
    elif transaction.kind == "rfqs" and source == "responded":
        allowed = {"accepted", "rejected"}
    else:
        allowed = set()
    if target not in allowed:
        raise HTTPException(409, "This status change is not allowed")
    fields = {"status": target, "updated_at": utcnow()}
    if vendor_update is not None:
        if vendor_update.response is not None:
            fields["vendor_response"] = vendor_update.response
        if target == "responded":
            if not (vendor_update.response and vendor_update.quote_amount and vendor_update.quote_currency):
                raise HTTPException(422, "A quotation requires terms, amount and currency")
            fields.update(quote_amount=vendor_update.quote_amount, quote_currency=vendor_update.quote_currency)
        elif vendor_update.quote_amount is not None or vendor_update.quote_currency is not None:
            raise HTTPException(422, "Quotation pricing is only allowed for RFQ responses")

    release = transaction.stock_reserved and target in {"cancelled", "rejected"}
    if release:
        fields["stock_reserved"] = False
    result = db.execute(update(Transaction).where(Transaction.id == transaction.id,
                                                  Transaction.status == source).values(**fields))
    if result.rowcount != 1:
        db.rollback()
        raise HTTPException(409, "Transaction status changed. Refresh and try again")
    if release:
        catalogue.release(db, transaction.vendor_id, transaction.listing_id, transaction.quantity)
    db.commit()
    db.refresh(transaction)
    return transaction
