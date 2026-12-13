# AURABUILD Backend

FastAPI service for AURABUILD Construction Intelligence.

## Stack

Python 3.11, FastAPI, SQLAlchemy, Alembic, JWT, PyMuPDF, pytest, Docker.

## Local PostgreSQL

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export JWT_SECRET=change-me-in-local-only
export DATABASE_URL=postgresql+psycopg2://aurabuild:aurabuild@localhost:5432/aurabuild
export UPLOAD_DIR=./uploads
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

The PostgreSQL database must exist before migrations run. For a complete local stack, use `docker compose up --build` from the repository root.

## Tests

```bash
pytest
```


## Admin account provisioning

Admin accounts cannot be created through public registration. Apply database migrations first (`alembic upgrade head` from `Backend`), then provision an initial administrator interactively:

```bash
python -m scripts.provision_admin
```

The script prompts for the administrator email, name and password (hidden input), requires a 12-character minimum, hashes the password, and refuses to overwrite an existing account. Keep database access restricted to trusted operators. Admins sign in at `/admin/login`; their API token expires according to `JWT_EXPIRE_MINUTES`.

New vendor registrations begin in `pending` status. Existing vendors are marked `approved` by migration `0002` to preserve existing access. Suspended accounts cannot authenticate or continue using their current token.

## Vendor workspace

Vendor profile and masonry product/service APIs are documented in `../docs/api-documentation.md`. Apply schema updates with `alembic upgrade head`. Approval remains an admin-owned integration: profiles start pending and vendor APIs cannot approve accounts. RFQ, quotation, order, and booking lifecycles depend on Member 3 shared transaction APIs and are not represented by duplicate vendor models.

## Document processing and masonry estimation

Uploads are stored under `UPLOAD_DIR` using opaque keys. API responses never include server filesystem paths. Existing BOQs are stored as input documents. Masonry lines from existing BOQs and specifications go to a verification queue; the deterministic masonry estimation uses verified values only (see `docs/masonry-estimation-and-verification.md`).

Uploads are stored under `UPLOAD_DIR` using opaque keys. API responses never include server filesystem paths. Existing BOQs are stored as input documents. The masonry estimation stub returns `pending` / `unavailable` with empty lines.
