# AURABUILD setup guide

## Requirements

- Docker and Docker Compose, **or**
- Python 3.11+, Node.js 20+, and PostgreSQL

## Docker Compose (recommended)

From the `AURABUILD/` root:

```bash
cp .env.example .env
```

PostgreSQL is required. Review `.env` and set `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `DATABASE_URL` consistently. The Compose URL hostname must be `postgres`; for a backend running directly on your machine, use `localhost`. For Compose, start the PostgreSQL service and run migrations explicitly:

```bash
docker compose up -d postgres
docker compose run --rm backend alembic upgrade head
```

Then start the full stack with `docker compose up --build`. For a backend running directly on your machine, run `alembic upgrade head` from `Backend` after PostgreSQL has been configured and the database exists.

| Service | URL |
| --- | --- |
| Frontend | http://127.0.0.1:43123 |
| Backend | http://127.0.0.1:8000 |
| Health | http://127.0.0.1:8000/api/health |
| OpenAPI | http://127.0.0.1:8000/docs |
| PostgreSQL | localhost:5432 (credentials set in `.env`) |

The frontend image serves the production build through nginx and proxies `/api` to `backend:8000`. The backend waits for PostgreSQL's health check, but migrations are a manual step.

## Environment

Copy `.env.example` to `.env` and set PostgreSQL credentials and the matching `DATABASE_URL`. There is no committed `.env` and no production secret. The backend requires a valid PostgreSQL URL and does not fall back to another database.

| Variable | Purpose |
| --- | --- |
| `JWT_SECRET` | Signing key for access tokens |
| `DATABASE_URL` | Required PostgreSQL SQLAlchemy URL (`postgresql+psycopg2://...`) |
| `UPLOAD_DIR` | Directory for PDF bytes. Keys, not absolute paths, are stored. |
| `CORS_ORIGINS` | Comma-separated Vite origins |
| `LLM_ENABLED` | Leave `false` unless a real model is wired |
| `OPENAI_API_KEY` | Unused unless `LLM_ENABLED=true` |

## Local backend (PostgreSQL)

```bash
cd Backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export JWT_SECRET=change-me-in-local-only
export DATABASE_URL=postgresql+psycopg2://username:password@localhost:5432/aurabuild
export UPLOAD_DIR=./uploads
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

After PostgreSQL is configured and the database exists, run `alembic upgrade head` from `Backend` before starting the server. Starting the server does not apply migrations automatically. The `psycopg2-binary` driver is installed with `requirements.txt`.

## Local frontend

```bash
cd Frontend
npm install
npm run dev
```

Dev server: http://127.0.0.1:43123 with `/api` → `http://127.0.0.1:8000`.

```bash
npm run build
npm run preview
```

## Tests

```bash
cd Backend
pytest -q
```

```bash
cd Frontend
npm run build
```

## First walkthrough

1. Open the app and register as a customer.
2. Create a project (for example Benchmark Residences — Block A).
3. Upload a PDF drawing. Status moves pending → processing → processed (or failed).
4. Open the document to read per-page chunks.
5. Open Masonry Estimation Results — expect unavailable / pending, not a generated BOQ.
6. Open the AI assistant — expect “not connected” unless an LLM is configured.

Vendor registration works. Marketplace, vendor catalogue, and admin are labeled coming later.
