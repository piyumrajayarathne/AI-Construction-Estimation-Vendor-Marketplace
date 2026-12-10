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
