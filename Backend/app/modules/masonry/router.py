from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.masonry import MasonryItem
from app.models.user import User
from app.modules.masonry.schemas import (
    DecisionOut,
    ExtractionOut,
    MasonryItemDetail,
    MasonryItemOut,
    ReviewIn,
)
from app.modules.masonry.service import apply_review, extract_for_project, get_project_item
from app.modules.projects.service import get_owned_project

router = APIRouter(prefix="/api/projects/{project_id}/masonry", tags=["masonry verification"])


def _item_out(item: MasonryItem) -> dict:
    data = {column.name: getattr(item, column.name) for column in MasonryItem.__table__.columns}
    data["document_name"] = item.document.file_name if item.document else None
    return data


@router.post("/extract", response_model=ExtractionOut)
def extract_items(
    project_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ExtractionOut:
    """Read masonry lines from every processed existing BOQ and specification in the project."""
    project = get_owned_project(db, project_id, user)
    return ExtractionOut(**extract_for_project(db, project.id))


@router.get("/items", response_model=list[MasonryItemOut])
def list_items(
    project_id: str,
    status: str | None = Query(default=None, pattern="^(needs_review|verified|rejected)$"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[dict]:
    """The verification queue is just ?status=needs_review."""
    project = get_owned_project(db, project_id, user)
    query = select(MasonryItem).where(MasonryItem.project_id == project.id)
    if status:
        query = query.where(MasonryItem.status == status)
    items = db.scalars(query.order_by(MasonryItem.document_id, MasonryItem.page_number, MasonryItem.created_at)).all()
    return [_item_out(item) for item in items]


@router.get("/items/{item_id}", response_model=MasonryItemDetail)
def get_item(
    project_id: str,
    item_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    project = get_owned_project(db, project_id, user)
    item = get_project_item(db, project.id, item_id)
    data = _item_out(item)
    data["decisions"] = [DecisionOut.model_validate(d, from_attributes=True) for d in item.decisions]
    return data


@router.post("/items/{item_id}/review", response_model=MasonryItemDetail)
def review_item(
    project_id: str,
    item_id: str,
    review: ReviewIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    project = get_owned_project(db, project_id, user)
    item = get_project_item(db, project.id, item_id)
    apply_review(db, item, user, review)
    db.commit()
    db.refresh(item)
    return get_item(project_id, item_id, db, user)
