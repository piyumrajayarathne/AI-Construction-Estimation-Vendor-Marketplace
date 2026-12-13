from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.models import activity, admin_audit, document, estimation, project, user  # noqa: F401
from app.modules.admin.router import router as admin_router
from app.modules.ai.router import router as ai_router
from app.modules.auth.router import router as auth_router
from app.modules.documents.router import router as documents_router
from app.modules.estimation.router import router as estimation_router
from app.modules.masonry.router import router as masonry_router
from app.modules.marketplace.router import router as marketplace_router
from app.modules.projects.router import router as projects_router
from app.modules.vendors.router import router as vendors_router


app = FastAPI(
    title="AURABUILD Construction Intelligence",
    version="1.0.0",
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
