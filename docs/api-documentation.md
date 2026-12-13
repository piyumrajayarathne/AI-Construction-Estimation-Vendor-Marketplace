# AURABUILD API

Base URL: `http://127.0.0.1:8000`. The Vite app proxies `/api` to this origin. All project and document routes require `Authorization: Bearer <access_token>` except register, login, and health.

## Health

`GET /api/health` → `{ "status": "ok", "service": "aurabuild" }`

## Auth

### `POST /api/auth/register`

Body:

```json
{
  "email": "amal@example.com",
  "password": "at-least-8-chars",
  "full_name": "Amal Perera",
  "role": "customer"
}
```

`role` must be `customer` or `vendor`. `admin` is rejected. `201` returns the user. Duplicate email: `409`.

### `POST /api/auth/login`

```json
{ "email": "amal@example.com", "password": "at-least-8-chars" }
```

`200`:

```json
{ "access_token": "<jwt>", "token_type": "bearer" }
```

### `GET /api/auth/me`

Returns `{ id, email, full_name, role }`.

## Admin

Admin APIs use the existing bearer JWT and require an active user with role `admin`. Customer and vendor tokens receive `403`; missing or expired tokens receive `401`. Admins are provisioned by a trusted operator with `python -m scripts.provision_admin` from `Backend`; public registration rejects admin accounts. The dedicated admin login is `POST /api/admin/login` with the same email/password body as customer login.

- `GET /api/admin/summary` returns database counts for customers, vendors, pending vendor approvals, projects and documents, plus recent platform and admin activity. Marketplace listings are reported unavailable because this checkout has no marketplace listing model/API.
- `GET /api/admin/customers?search=&active=&limit=&offset=` and `GET /api/admin/customers/{id}` list or inspect customers. `PATCH /api/admin/customers/{id}/status` accepts `{ "is_active": false }` to suspend or reactivate an account.
- `GET /api/admin/vendors?search=&status=&active=&limit=&offset=` and `GET /api/admin/vendors/{id}` list or inspect vendor profiles. `PATCH /api/admin/vendors/{id}/status` accepts status `approved`, `rejected` or `suspended`. New vendors start `pending`; old vendor rows are migrated as `approved`. Suspension revokes subsequent requests through active account checks.
- `GET /api/admin/projects` lists project metadata with owner and document counts. `GET /api/admin/documents` lists document metadata and processing/verification state, without file storage keys or extracted document contents.
- `GET /api/admin/activity` lists auditable admin status changes with actor, target, action, details and timestamp.

All admin list endpoints accept `limit` (1–100) and `offset`. Search is case-insensitive. Marketplace moderation and submitted vendor verification files await the shared marketplace/vendor APIs and models.

## Projects

### `POST /api/projects`

```json
{
  "name": "Benchmark Residences — Block A",
  "description": "Residential masonry",
  "location": "Colombo, Sri Lanka",
  "budget_cap": 1000000
}
```

### `GET /api/projects`

Owned projects only.

### `GET /api/projects/{id}`

`404` if missing or not owned.

### `PATCH /api/projects/{id}`

Any of `name`, `description`, `location`, `budget_cap`, `status`. `status=estimated` is rejected while the engine is a stub.

### `GET /api/projects/{id}/activity`

Newest first: `{ id, project_id, event_type, message, created_at, actor_email, metadata }`.

## Documents

### `POST /api/projects/{id}/documents`

Multipart form: field **`file`** (PDF), optional `document_kind` (`drawing` | `specification` | `existing_boq` | `other`). `202` with:

```json
{
  "id": "...",
  "project_id": "...",
  "file_name": "GA-01.pdf",
  "file_type": "application/pdf",
  "status": "pending",
  "uploaded_at": "...",
  "document_kind": "drawing",
  "verification_status": "unverified",
  "page_count": null,
  "error": null,
  "error_message": null,
  "parse_metadata": null
}
```

Storage keys are not returned. Non-PDF: `400`. Over 25 MB: `413`.

Status lifecycle: `pending` → `processing` → `processed` | `failed`.

### `GET /api/projects/{id}/documents`

### `GET /api/projects/{id}/documents/{doc_id}`

### `GET /api/projects/{id}/documents/{doc_id}/chunks`

```json
[
  {
    "id": "...",
    "chunk_index": 1,
    "content": "extracted page text",
    "metadata": { "page_number": 1, "char_count": 120 },
    "has_embedding": false
  }
]
```

Embeddings are not generated in this slice.

## Masonry verification

All endpoints require the project owner's token; other users get `404`. Decimals are returned as strings.

### `POST /api/projects/{id}/masonry/extract`

Reads masonry lines from every processed `existing_boq` and `specification` document. Items already reviewed are kept; only unreviewed ones are replaced.

```json
{ "added": 4, "documents_read": 1, "skipped": [] }
```

### `GET /api/projects/{id}/masonry/items?status=needs_review`

`status` is optional: `needs_review` (the verification queue), `verified` or `rejected`.

```json
[{
  "id": "…", "document_name": "boq.pdf", "page_number": 1, "item_code": "1",
  "source_kind": "existing_boq", "source_text": "1 | 230mm brick wall | m2 | 120 | 2500.00",
  "description": "230mm brick wall", "category": "brickwork", "attributes": {"thickness_mm": 230},
  "quantity_raw": "120", "unit_raw": "m2", "quantity": "120.000", "unit": "m2",
  "rate": "2500.00", "rate_source": "Existing BOQ: boq.pdf, page 1",
  "issues": [], "status": "needs_review", "original": {"quantity": "120.000", "…": "…"}
}]
```

Issue codes: `missing_quantity`, `invalid_quantity`, `missing_unit`, `unknown_unit`, `missing_rate`, `invalid_rate`, `thickness_not_stated`, `specification_only`.

### `GET /api/projects/{id}/masonry/items/{item_id}`

The item plus `decisions` (its full review history).

### `POST /api/projects/{id}/masonry/items/{item_id}/review`

```json
{ "action": "correct", "rate": "1800.00", "rate_source": "Supplier quotation Q-17", "note": "From signed quotation" }
```

`action`: `confirm` | `correct` | `reject` | `needs_review`. A correction needs a `note` and at least one changed value; a `rate` needs a `rate_source`; `unit` must be `m2`, `m3`, `m` or `nr`; `reject` needs a `note`. Invalid input returns `400` (or `422` for an unknown action).

## Estimation

### `POST /api/projects/{id}/estimation`

Runs the deterministic masonry engine on verified items and saves the result.

### `GET /api/projects/{id}/estimation`

Returns the last saved result (`unavailable` if never run).

```json
{
  "status": "partial",
  "engine": "masonry-deterministic-v1",
  "reason": "1 of 3 masonry line(s) calculated. The rest are listed under missing data.",
  "lines": [{
    "description": "230mm brick wall", "unit": "m2", "quantity": "120.000", "rate": "2500.00",
    "amount": "300000.00", "rate_source": "Existing BOQ: boq.pdf, page 1",
    "source": "boq.pdf, page 1", "status": "calculated", "reason": null
  }],
  "missing_data": ["1 masonry item(s) still need review and are not included"],
  "verification_status": "needs_review",
  "total_amount": "300000.00", "currency": "LKR", "calculated_count": 1
}
```

A line without a verified quantity, a supported unit or a sourced rate has `status: unavailable`, `amount: null` and a `reason`. It is never counted as zero.

## AI

### `GET /api/ai/status`

```json
{
  "connected": false,
  "provider": null,
  "message": "No language model is configured. The assistant is not connected and will not invent masonry quantities, rates, or BOQ lines."
}
```

`connected` is true only when `LLM_ENABLED=true` and `OPENAI_API_KEY` is set. Chat is not implemented without a model.

## Vendor workspace

All vendor endpoints require a JWT for a user with role `vendor`. The vendor owner ID is derived from the token. Profiles are initialized on first read with pending approval; approval fields are read-only to vendors. Listing creation defaults to draft/inactive, and setting a listing active requires `approval_status=approved`.

- `GET /api/vendor/dashboard` returns the vendor profile, active product/service counts and recent listing activity. RFQ, quotation, order and booking counts are `null` until Member 3's shared transaction APIs are integrated.
- `GET /api/vendor/profile` and `PATCH /api/vendor/profile` read or update the caller's profile. Profile updates accept business/contact/address/coverage/categories and URL references for verification documents.
- `GET /api/vendor/products?search=&category=` lists the caller's products. `POST /api/vendor/products`, `PATCH /api/vendor/products/{id}`, and `DELETE /api/vendor/products/{id}` implement vendor-owned product CRUD.
- `GET /api/vendor/services?search=&category=` lists the caller's services. `POST /api/vendor/services`, `PATCH /api/vendor/services/{id}`, and `DELETE /api/vendor/services/{id}` implement vendor-owned service CRUD.

Run `alembic upgrade head` from `Backend/` to create the vendor profile and listing tables. For SQLite local development, existing app startup calls `Base.metadata.create_all`; migration use is preferred for deployed databases.
