from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect

from app.core.config import get_settings
from app.db.base import Base
from app.db.session import engine
from app.modules.admin.router import router as admin_router
from app.modules.ai.router import router as ai_router
from app.modules.auth.router import router as auth_router
from app.modules.documents.router import router as documents_router
from app.modules.estimation.router import router as estimation_router
from app.modules.masonry.router import router as masonry_router
from app.modules.marketplace.router import router as marketplace_router
from app.modules.projects.router import router as projects_router
from app.modules.vendors.router import router as vendors_router


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    if settings.is_sqlite:
        Base.metadata.create_all(bind=engine)
        # create_all creates missing tables but does not evolve existing ones.
        # Older local SQLite databases predate the account-management columns.
        with engine.begin() as connection:
            user_columns = {
                column["name"]
                for column in inspect(connection).get_columns("users")
            }
            if "is_active" not in user_columns:
                connection.exec_driver_sql(
                    "ALTER TABLE users ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT 1"
                )
            if "vendor_status" not in user_columns:
                connection.exec_driver_sql(
                    "ALTER TABLE users ADD COLUMN vendor_status VARCHAR(32)"
                )
    yield


app = FastAPI(
    title="AURABUILD Construction Intelligence",
    version="1.0.0",
    lifespan=lifespan,
)

settings = get_settings()

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list or ["http://127.0.0.1:43123"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(projects_router)
app.include_router(documents_router)
app.include_router(estimation_router)
app.include_router(masonry_router)
app.include_router(ai_router)
app.include_router(vendors_router)
app.include_router(marketplace_router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "aurabuild"}
