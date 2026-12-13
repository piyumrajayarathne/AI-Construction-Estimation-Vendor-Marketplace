# AURABUILD Backend

FastAPI service for AURABUILD Construction Intelligence.

## Stack

Python 3.11, FastAPI, SQLAlchemy, Alembic, JWT, PyMuPDF, pytest, Docker.

## PostgreSQL setup

PostgreSQL is required. Set `DATABASE_URL` before starting the backend or running Alembic. Use the SQLAlchemy `postgresql+psycopg2` URL form and replace the placeholders with the database user and database you configure. The same URL is used by the application and Alembic. The `psycopg2-binary` driver is already included in `requirements.txt`.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export JWT_SECRET=change-me-in-local-only
export DATABASE_URL=postgresql+psycopg2://username:password@localhost:5432/aurabuild
export UPLOAD_DIR=./uploads
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Configure and start PostgreSQL, then run `alembic upgrade head` from `Backend` to apply the existing migrations. The database must exist before migrations run. Starting the backend or its Compose container does not run migrations automatically. For Compose, configure the root `.env`, start PostgreSQL with `docker compose up -d postgres`, run the migration explicitly with `docker compose run --rm backend alembic upgrade head`, then start the application with `docker compose up --build`.

## Tests

```bash
pytest
```

Backend tests use the PostgreSQL database configured by `DATABASE_URL`. Set it to a dedicated test database before running tests; tests create their tables there.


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
