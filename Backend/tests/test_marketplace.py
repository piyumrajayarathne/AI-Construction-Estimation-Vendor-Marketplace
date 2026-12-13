from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
from uuid import uuid4

import pytest
from sqlalchemy import Column, Integer, MetaData, Table, select, update

from app.core.security import create_access_token
from app.db.session import SessionLocal, engine
from app.main import app
from app.models.user import User, utcnow
from app.modules.marketplace.catalogue import Listing, PublicVendor, get_catalogue

API = "/api/marketplace"


def account(role):
    identity = str(uuid4())
    with SessionLocal() as db:
        db.add(User(id=identity, email=f"{identity}@example.test", full_name="Marketplace test account",
                    role=role, hashed_password="fixture-only"))
        db.commit()
    return identity, {"Authorization": f"Bearer {create_access_token(identity, role)}"}


class FixtureCatalogue:
    def __init__(self, vendor, stock):
        self.public_vendor = PublicVendor(id=vendor, name="Fixture masonry vendor")
        self.stock = stock

    def listings(self, db, kind):
        common = {"kind": kind, "vendor": self.public_vendor, "description": "Marketplace fixture"}
        if kind == "services":
            return [Listing(**common, id="bricklaying", name="Bricklaying", category="Masonry", available=True)]
        quantity = db.scalar(select(self.stock.c.amount))
        return [
            Listing(**common, id="brick", name="Clay bricks", category="Bricks", unit="each",
                    unit_price=Decimal("2.35"), currency="LKR", stock=quantity, available=quantity > 0),
            Listing(**common, id="cement", name="Cement", category="Cement", available=True),
            Listing(**common, id="blocks", name="Blocks", category="Blocks", available=False),
        ]

    def listing(self, db, kind, listing_id):
        return next((item for item in self.listings(db, kind) if item.id == listing_id), None)

    def vendor(self, db, vendor_id):
        return self.public_vendor if vendor_id == self.public_vendor.id else None

    def reserve(self, db, listing, quantity):
        result = db.execute(update(self.stock).where(self.stock.c.amount >= quantity)
                            .values(amount=self.stock.c.amount - quantity))
        return result.rowcount == 1

    def release(self, db, vendor_id, listing_id, quantity):
        assert vendor_id == self.public_vendor.id and listing_id == "brick"
        db.execute(update(self.stock).values(amount=self.stock.c.amount + quantity))


@pytest.fixture()
def marketplace():
    vendor_id, vendor = account("vendor")
    _, alternate_vendor = account("vendor")
    _, customer = account("customer")
    _, alternate_customer = account("customer")
    _, admin = account("admin")
    stock = Table(f"test_stock_{uuid4().hex}", MetaData(), Column("amount", Integer, nullable=False))
    stock.create(engine)
    with engine.begin() as connection:
        connection.execute(stock.insert().values(amount=10))
    app.dependency_overrides[get_catalogue] = lambda: FixtureCatalogue(vendor_id, stock)
    try:
        yield vendor_id, vendor, alternate_vendor, customer, alternate_customer, admin, stock
    finally:
        app.dependency_overrides.pop(get_catalogue)
        stock.drop(engine)


def payload(kind="products", listing_id="brick", **changes):
    return {
        "submission_id": str(uuid4()), "listing_kind": kind, "listing_id": listing_id,
        "location": "Test address", "contact": "fixture@example.test", **changes,
    }


def test_default_catalogue_has_no_placeholders(client):
    response = client.get(f"{API}/products")
    assert response.status_code == 200
    assert response.json() == {"items": [], "categories": [], "total": 0}
    assert client.get(f"{API}/products/brick").status_code == 404


def test_public_browse_uses_only_eligible_projections(client, marketplace):
    vendor_id, *_ = marketplace
    response = client.get(f"{API}/products", params={
        "search": "CLAY", "category": "Bricks", "min_price": "2.00",
        "max_price": "3.00", "available": "true", "sort": "price_desc", "limit": 1,
    })
    assert response.status_code == 200, response.text
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["unit_price"] == "2.35"
    assert client.get(f"{API}/products", params={"offset": 1, "limit": 1}).json()["total"] == 3
    assert client.get(f"{API}/products/brick").json()["id"] == "brick"
    assert client.get(f"{API}/services").json()["items"][0]["id"] == "bricklaying"
    assert client.get(f"{API}/services/bricklaying").status_code == 200
    assert client.get(f"{API}/products/hidden").status_code == 404
    assert set(client.get(f"{API}/vendors/{vendor_id}").json()) == {"id", "name", "description"}


def test_order_price_idempotency_ownership_and_cancel(client, marketplace):
    _, vendor, alternate_vendor, customer, alternate_customer, admin, stock = marketplace
    path = f"{API}/transactions/orders"
    body = payload(quantity="3", expected_unit_price="2.35")
    assert client.post(path, json=body).status_code == 401
    for headers in (vendor, admin):
        assert client.post(path, headers=headers, json=body).status_code == 403
    assert client.post(path, headers=customer, json={**body, "quantity": "0"}).status_code == 422
    assert client.post(path, headers=customer, json={**body, "unit_price": "0.01"}).status_code == 422
    assert client.post(path, headers=customer, json={**body, "expected_unit_price": "1"}).status_code == 409
    assert client.post(path, headers=customer, json={**body, "quantity": "11"}).status_code == 409
    assert client.post(path, headers=customer, json=payload(listing_id="blocks", quantity="1")).status_code == 409
    assert client.post(path, headers=customer, json=payload(listing_id="cement", quantity="1")).status_code == 409
    response = client.post(path, headers=customer, json=body)
    assert response.status_code == 201, response.text
    order = response.json()
    assert order["total"] == "7.05"
    assert order["unit"] == "each"
    reference = order["id"]
    assert client.post(path, headers=customer, json=body).json()["id"] == reference
    assert client.post(path, headers=customer, json={**body, "quantity": "2"}).status_code == 409
    assert len(client.get(path, headers=customer).json()) == 1
    assert client.get(f"{path}/{reference}", headers=alternate_customer).status_code == 404
    vendor_path = f"{API}/vendor/orders"
    assert client.get(vendor_path, headers=alternate_vendor).json() == []
    assert client.get(f"{vendor_path}/{reference}", headers=alternate_vendor).status_code == 404
    assert client.post(f"{vendor_path}/{reference}/status", headers=alternate_vendor,
                       json={"status": "accepted"}).status_code == 404
    assert client.get(vendor_path, headers=vendor).json()[0]["id"] == reference
    with engine.connect() as connection:
        assert connection.scalar(select(stock.c.amount)) == 7
    assert client.post(f"{path}/{reference}/cancel", headers=customer).json()["status"] == "cancelled"
    assert client.post(f"{path}/{reference}/cancel", headers=customer).status_code == 409
    with engine.connect() as connection:
        assert connection.scalar(select(stock.c.amount)) == 10


def test_booking_and_rfq_lifecycles(client, marketplace):
    _, vendor, _, customer, _, _, _ = marketplace
    booking_path = f"{API}/transactions/bookings"
    data = payload("services", "bricklaying", requirements="Build a masonry wall")
    assert client.post(booking_path, headers=customer, json={
        **data, "preferred_at": utcnow().isoformat(),
    }).status_code == 422
    booking = client.post(booking_path, headers=customer, json={
        **data, "preferred_at": (utcnow() + timedelta(days=1)).isoformat(),
    })
    assert booking.status_code == 201, booking.text
    booking_id = booking.json()["id"]
    path = f"{API}/vendor/bookings/{booking_id}/status"
    assert client.post(path, headers=vendor, json={"status": "completed"}).status_code == 409
    assert client.post(path, headers=vendor, json={"status": "accepted", "response": "Request accepted"}).status_code == 200
    assert client.post(path, headers=vendor, json={"status": "scheduled"}).status_code == 200
    current = client.get(f"{booking_path}/{booking_id}", headers=customer).json()
    assert current["status"] == "scheduled" and current["vendor_response"] == "Request accepted"
    assert client.post(f"{booking_path}/{booking_id}/cancel", headers=customer).status_code == 409

    rfq_path = f"{API}/transactions/rfqs"
    response = client.post(rfq_path, headers=customer, json=payload(
        listing_id="cement", requirements="Quote for bagged cement", quantity="20", unit="bag",
    ))
    assert response.status_code == 201, response.text
    reference = response.json()["id"]
    assert client.post(f"{rfq_path}/{reference}/accept", headers=customer).status_code == 409
    vendor_path = f"{API}/vendor/rfqs/{reference}/status"
    assert client.post(vendor_path, headers=vendor, json={"status": "responded"}).status_code == 422
    assert client.post(vendor_path, headers=vendor, json={
        "status": "responded", "response": "Quote includes delivery", "quote_amount": "102.30", "quote_currency": "LKR",
    }).status_code == 200
    assert client.get(f"{rfq_path}/{reference}", headers=customer).json()["quote_amount"] == "102.30"
    assert client.post(f"{rfq_path}/{reference}/accept", headers=customer).json()["status"] == "accepted"
    assert client.post(f"{rfq_path}/{reference}/reject", headers=customer).status_code == 409


@pytest.mark.parametrize(("price", "quantity", "detail"), [
    ("123456789012.34", "1000.001", "Order total exceeds the supported precision"),
    ("999999999999.99", "999999999.999", "Order total exceeds the supported amount"),
])
def test_order_rejects_totals_that_cannot_be_stored_exactly(
    client, marketplace, monkeypatch, price, quantity, detail,
):
    _, _, _, customer, _, _, stock = marketplace
    original = FixtureCatalogue.listing

    def expensive_listing(self, db, kind, listing_id):
        listing = original(self, db, kind, listing_id)
        return listing.model_copy(update={"unit_price": Decimal(price)}) if listing else None

    monkeypatch.setattr(FixtureCatalogue, "listing", expensive_listing)
    path = f"{API}/transactions/orders"
    response = client.post(path, headers=customer, json=payload(quantity=quantity))
    assert response.status_code == 422, response.text
    assert response.json()["detail"] == detail
    assert client.get(path, headers=customer).json() == []
    with engine.connect() as connection:
        assert connection.scalar(select(stock.c.amount)) == 10


def test_concurrent_submissions_cannot_double_reserve(client, marketplace):
    _, _, _, customer, _, _, stock = marketplace
    path = f"{API}/transactions/orders"
    first = payload(quantity="6")
    rival = payload(quantity="6")

    def place(body):
        return client.post(path, headers=customer, json=body)

    with ThreadPoolExecutor(max_workers=2) as executor:
        duplicates = list(executor.map(place, [first, first]))
    assert [response.status_code for response in duplicates] == [201, 201]
    assert duplicates[0].json()["id"] == duplicates[1].json()["id"]
    assert place(rival).status_code == 409

    with ThreadPoolExecutor(max_workers=2) as executor:
        competing = list(executor.map(place, [payload(quantity="3"), payload(quantity="3")]))
    assert sorted(response.status_code for response in competing) == [201, 409]
    with engine.connect() as connection:
        assert connection.scalar(select(stock.c.amount)) == 1
