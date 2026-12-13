# AURABUILD architecture

AURABUILD is a construction intelligence workspace for Benchmark Residences – Sri Lanka. This slice covers authentication, customer projects, PDF intake, extracted text, masonry extraction with human verification, a deterministic masonry estimation, and foundation placeholders for marketplace / vendor / admin.

## Principles

- Existing BOQs are source documents, not generated output.
- The product does not invent quantities, rates, CIDA, or BSR numbers.
- Missing data is flagged. Only values a person has verified are used in an estimate.
- `unavailable` and `partial` are valid, honest estimation states; a missing value is never treated as zero.
- The assistant must not pretend to be connected when no language model is configured.

## Stack

| Layer | Choice |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, `fetch` |
| Backend | Python 3.11, FastAPI (modular routers), SQLAlchemy 2, Alembic, JWT, PyMuPDF |
| Database | PostgreSQL 15 (SQLite allowed for local/dev tests) |
| Object storage | Local filesystem under `UPLOAD_DIR` (MinIO-compatible key layout; paths are not exposed) |
| Jobs | FastAPI `BackgroundTasks` for PDF processing. Redis/Celery is optional and not required locally. |
| Packaging | Docker Compose: `frontend`, `backend`, `postgres` |

## Modules

```text
Browser (Vite :43123)
  └─ /api  →  FastAPI (:8000)
                ├─ auth
                ├─ projects + activity
                ├─ documents + chunks
                ├─ masonry extraction + verification
                ├─ estimation (deterministic)
                └─ ai status
         PostgreSQL 15
         uploads/  (opaque keys only)
```

### Auth

Customers and vendors self-register. Admin cannot be created through the public API. JWT access tokens carry `sub` (user id) and `role`.

### Projects

A project is a job folder owned by one user. List/get/patch are ownership-checked. Status starts at `draft` and may move to `analyzing` when a document is processed, and to `estimated` when the masonry estimation is `ready`. Users can't set `estimated` themselves.

### Documents

Multipart field name is `file`. Optional `document_kind`: `drawing` | `specification` | `existing_boq` | `other`. Files are stored as `{project_id}/{document_id}.pdf` under `UPLOAD_DIR`. Responses never include that path. Status: `pending` → `processing` → `processed` | `failed`. PyMuPDF extracts one chunk per page.

### Estimation

`POST /api/projects/{id}/estimation` runs the deterministic masonry engine (`masonry-deterministic-v1`) over **verified** existing-BOQ masonry items; `GET` returns the last saved result. The only rule is `amount = verified quantity × verified rate` (Decimal, rounded to 0.01, LKR). Status is `ready`, `partial` or `unavailable`. See [masonry-estimation-and-verification.md](./masonry-estimation-and-verification.md) for exactly what is and isn't supported.

### Masonry extraction and verification

Processing an `existing_boq` or `specification` PDF also extracts masonry lines into `masonry_items`, each with its document, page and original text. A reviewer confirms, corrects (with a note) or rejects each item; every decision is stored in `verification_decisions` and the activity log.

### AI

`GET /api/ai/status` reports `connected: false` unless `LLM_ENABLED` is true and a key is present. The UI shows a violet workspace with an honest “not connected” state.

### Placeholders

Vendor profiles, vendor-owned product and service drafts, approval-gated publishing, and vendor catalogue summaries are backed by the `/api/vendor` API. Public marketplace discovery and shared RFQ, quotation, order, and booking lifecycle APIs remain Member 3 integration dependencies. Vendor endpoints derive the vendor identity from the authenticated JWT user; clients cannot supply a vendor ID.

Vendor approval is pending by default. Member 1's admin workflow owns approval and suspension; vendor profile writes cannot change `approval_status`. Until that workflow exists, publishing active listings remains blocked and vendors can maintain inactive drafts.

## Deployment

`docker compose up --build` starts Postgres 15, the API on `:8000`, and the nginx-hosted frontend on `:43123` with `/api` proxied to the backend. Healthchecks are defined on all three services.
