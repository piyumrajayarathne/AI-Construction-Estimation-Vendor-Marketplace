# Marketplace integration

The public storefront reads the vendor team's catalogue through `app.modules.marketplace.catalogue.Catalogue`. The default dependency returns an empty catalogue while the vendor and moderation models are pending. It does not create catalogue tables or load sample records. The fixtures in `Backend/tests/test_marketplace.py` exercise the same interface with isolated SQLite data.

## Catalogue and moderation

Member 2 supplies a `Catalogue` implementation and wires it through `get_catalogue`. Member 1 supplies the approval, suspension, and listing moderation state consumed by that implementation. Adapter methods must meet these conditions:

- `listings` and `listing` return approved, active masonry listings belonging to approved, active vendor accounts. They exclude rejected, suspended, or deactivated records. An otherwise eligible but out-of-stock listing may remain visible with `available=false`. `vendor` uses the same vendor eligibility policy.
- Listing identifiers are stable URL-safe identifiers, up to 64 characters, unique within their listing type. Public vendor IDs are the vendor's existing `users.id`. Public vendor fields contain only information intended for public display.
- Fixed-price products supply an exact non-negative decimal price with at most two fractional digits, a three-letter currency, and a measurement unit. Price and stock may be null where the listing does not support them. The storefront compares numeric prices within the catalogue; confirm a common currency before enabling a multi-vendor fixed-price catalogue.
- `reserve` checks the snapshot's price, currency, unit, vendor, inventory mode, eligibility, and availability atomically against the underlying catalogue, and conditionally deducts tracked inventory. It returns false if any of those checks fail. For untracked inventory it verifies the snapshot without changing stock. `release` restores tracked stock even if the listing is no longer public and raises if restoration fails, so the status change rolls back. Neither method commits. Changes participate in the order or status transaction on the supplied session.
- Catalogue data is read through the adapter. The initial browse implementation filters, sorts and paginates the eligible snapshot in the marketplace API. Move those operations into the catalogue query when catalogue size requires it.
- When the admin team adds account restrictions, reuse its authorization dependency for authenticated checkout and vendor status updates. Until then the shared authenticated user record exposes role but no suspension state. No admin transaction endpoints are registered.

## API

All routes below use the `/api/marketplace` prefix.

| Method and path | Access | Purpose |
| --- | --- | --- |
| GET `/{kind}` where kind is products or services | Public | Query by `search`, `category`, `min_price`, `max_price`, `available`, `sort`, `offset`, and `limit`. Returns `items`, `categories`, and `total`. |
| GET `/{kind}/{listing_id}` | Public | Public listing projection |
| GET `/vendors/{vendor_id}` | Public | Public vendor projection |
| GET, POST `/transactions/{kind}` | Customer | List own transactions or submit one |
| GET `/transactions/{kind}/{reference}` | Owning customer | Get transaction details |
| POST `/transactions/{kind}/{reference}/{action}` | Owning customer | Cancel a pending transaction or accept/reject an RFQ response |
| GET `/vendor/{kind}` | Vendor | List transactions assigned to the signed-in vendor |
| GET `/vendor/{kind}/{reference}` | Owning vendor | Get transaction details |
| POST `/vendor/{kind}/{reference}/status` | Owning vendor | Apply a legal transition, optionally adding a response |

Transaction kind is `orders`, `bookings`, or `rfqs`. Both inboxes support `status`, `offset`, and `limit`. References are UUIDs. Listing IDs are scoped by `listing_kind`. Monetary values and quantities are serialized as decimal strings.

Submissions include a client-generated UUID `submission_id`, `listing_kind`, `listing_id`, `location` and `contact`. Orders require positive `quantity`. They may include `expected_unit_price` to detect a price change at review time. Bookings require `requirements` and future `preferred_at` with an explicit timezone. RFQs require `requirements` and accept a quantity and unit together. Resend the same payload and submission UUID for retries. A different payload with the same key returns HTTP 409.

A vendor status request sends `status` and an optional `response`. An RFQ response requires response text, `quote_amount`, and `quote_currency`. The quote stays on the same record through the customer's decision.

## Shared lifecycle

| Transaction | Vendor transitions | Customer transitions |
| --- | --- | --- |
| Order | pending → accepted or rejected, accepted → processing → completed | pending → cancelled |
| Booking | pending → accepted or rejected, accepted → scheduled → in_progress → completed | pending → cancelled |
| RFQ | pending → responded or rejected | pending → cancelled, responded → accepted or rejected |

A preferred booking time is a request. The vendor confirms its status separately. Cancelling or rejecting a pending order releases tracked stock. A conditional database update enforces one winning transition when different actors update the same request.

Orders that exceed the transaction total column's range return HTTP 422 before reserving stock. SQLite also rejects a total if the database's numeric conversion would change its cents.

Revision `0002_marketplace_transactions` follows `0001` and creates one transaction table shared by the customer and vendor APIs. It adds ownership foreign keys and indexes, submission uniqueness, listing and vendor snapshots, monetary fields, contact and fulfillment details, preferred time, and vendor quotation fields. The listing reference is external until the team catalogue schema is available. Member 2 should reuse this record and confirm the lifecycle and stock policy before combining migration heads. Member 1 should confirm moderation field mapping and account-level permissions. The existing dashboard and document modules remain team-owned.

Run Alembic before the first startup on a fresh SQLite database. If a local database was initialized by FastAPI's SQLite startup, inspect its schema and back it up before reconciling Alembic history.
