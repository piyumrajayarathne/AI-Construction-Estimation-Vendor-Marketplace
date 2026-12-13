from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.deps import get_current_admin
from app.core.security import create_access_token, verify_password
from app.db.session import get_db
from app.models import ActivityEvent, AdminAuditLog, Document, Project, User
from app.modules.admin.schemas import (
    AdminLoginIn, AuditOut, DocumentOut, ProjectOut, TokenOut,
    UserOut, UserStatusIn, VendorOut, VendorStatusIn,
)

router = APIRouter(prefix="/api/admin", tags=["admin"])


def _audit(db: Session, admin: User, action: str, target_type: str, target_id: str, details: dict) -> None:
    db.add(AdminAuditLog(admin_id=admin.id, action=action, target_type=target_type,
                         target_id=target_id, details=details))


def _users(db: Session, role: str, search: str | None, active: bool | None,
           vendor_status: str | None, limit: int, offset: int) -> list[User]:
    query = select(User).where(User.role == role)
    if search:
        term = f"%{search.strip()}%"
        query = query.where(or_(User.email.ilike(term), User.full_name.ilike(term)))
    if active is not None:
        query = query.where(User.is_active == active)
    if vendor_status:
        query = query.where(User.vendor_status == vendor_status)
    return list(db.scalars(query.order_by(User.created_at.desc()).offset(offset).limit(limit)))


def _vendor_dict(user: User, project_count: int) -> dict:
    return {**UserOut.model_validate(user).model_dump(), "project_count": project_count}


@router.post("/login", response_model=TokenOut)
def admin_login(payload: AdminLoginIn, db: Session = Depends(get_db)) -> TokenOut:
    user = db.scalar(select(User).where(User.email == payload.email.strip().lower()))
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    if user.role.strip().lower() != "admin" or not user.is_active:
        raise HTTPException(status_code=403, detail="Admin access required")
    return TokenOut(access_token=create_access_token(user.id, user.role))


@router.get("/summary")
def summary(_: User = Depends(get_current_admin), db: Session = Depends(get_db)) -> dict:
    def count(model, *criteria) -> int:
        return int(db.scalar(select(func.count()).select_from(model).where(*criteria)) or 0)

    platform = db.scalars(select(ActivityEvent).order_by(ActivityEvent.created_at.desc()).limit(8)).all()
    audits = db.scalars(select(AdminAuditLog).order_by(AdminAuditLog.created_at.desc()).limit(8)).all()
    activity = [{"id": e.id, "kind": "platform", "action": e.event_type,
                 "message": e.message, "actor": e.actor_email, "created_at": e.created_at} for e in platform]
    activity.extend({"id": e.id, "kind": "admin", "action": e.action,
                     "message": f"{e.action.replace('_', ' ').title()} {e.target_type}",
                     "actor": e.admin.email, "created_at": e.created_at} for e in audits)
    activity.sort(key=lambda item: item["created_at"], reverse=True)
    return {
        "customers": count(User, User.role == "customer"),
        "vendors": count(User, User.role == "vendor"),
        "pending_vendors": count(User, User.role == "vendor", User.vendor_status == "pending"),
        "projects": count(Project), "documents": count(Document),
        "marketplace": {"available": False, "listing_count": None,
                        "message": "Marketplace listing API is not connected."},
        "recent_activity": activity[:10],
    }


@router.get("/customers", response_model=list[UserOut])
def customers(search: str | None = None, active: bool | None = None,
              limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0),
              _: User = Depends(get_current_admin), db: Session = Depends(get_db)) -> list[User]:
    return _users(db, "customer", search, active, None, limit, offset)


@router.get("/customers/{user_id}", response_model=UserOut)
def customer_detail(user_id: str, _: User = Depends(get_current_admin), db: Session = Depends(get_db)) -> User:
    user = db.get(User, user_id)
    if user is None or user.role != "customer":
        raise HTTPException(status_code=404, detail="Customer not found")
    return user


@router.patch("/customers/{user_id}/status", response_model=UserOut)
def customer_status(user_id: str, payload: UserStatusIn, admin: User = Depends(get_current_admin),
                    db: Session = Depends(get_db)) -> User:
    user = db.get(User, user_id)
    if user is None or user.role != "customer":
        raise HTTPException(status_code=404, detail="Customer not found")
    user.is_active = payload.is_active
    _audit(db, admin, "customer_status_changed", "customer", user.id, {"is_active": user.is_active})
    db.commit()
    db.refresh(user)
    return user


@router.get("/vendors", response_model=list[VendorOut])
def vendors(search: str | None = None, status_filter: str | None = Query(None, alias="status"),
            active: bool | None = None, limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0),
            _: User = Depends(get_current_admin), db: Session = Depends(get_db)) -> list[dict]:
    users = _users(db, "vendor", search, active, status_filter, limit, offset)
    counts = dict(db.execute(select(Project.owner_id, func.count(Project.id)).group_by(Project.owner_id)).all())
    return [_vendor_dict(user, counts.get(user.id, 0)) for user in users]


@router.get("/vendors/{user_id}", response_model=VendorOut)
def vendor_detail(user_id: str, _: User = Depends(get_current_admin), db: Session = Depends(get_db)) -> dict:
    user = db.get(User, user_id)
    if user is None or user.role != "vendor":
        raise HTTPException(status_code=404, detail="Vendor not found")
    count = db.scalar(select(func.count(Project.id)).where(Project.owner_id == user.id)) or 0
    return _vendor_dict(user, count)


@router.patch("/vendors/{user_id}/status", response_model=VendorOut)
def vendor_status(user_id: str, payload: VendorStatusIn, admin: User = Depends(get_current_admin),
                  db: Session = Depends(get_db)) -> dict:
    user = db.get(User, user_id)
    if user is None or user.role != "vendor":
        raise HTTPException(status_code=404, detail="Vendor not found")
    old_status = user.vendor_status or "pending"
    user.vendor_status = payload.status
    user.is_active = payload.status != "suspended"
    _audit(db, admin, f"vendor_{payload.status}", "vendor", user.id,
           {"previous_status": old_status, "status": payload.status})
    db.commit()
    db.refresh(user)
    count = db.scalar(select(func.count(Project.id)).where(Project.owner_id == user.id)) or 0
    return _vendor_dict(user, count)


@router.get("/projects", response_model=list[ProjectOut])
def projects(search: str | None = None, limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0),
             _: User = Depends(get_current_admin), db: Session = Depends(get_db)) -> list[dict]:
    query = select(Project, User).join(User, Project.owner_id == User.id)
    if search:
        term = f"%{search.strip()}%"
        query = query.where(or_(Project.name.ilike(term), User.email.ilike(term), User.full_name.ilike(term)))
    rows = db.execute(query.order_by(Project.created_at.desc()).offset(offset).limit(limit)).all()
    return [{"id": p.id, "name": p.name, "status": p.status, "owner_id": u.id,
             "owner_name": u.full_name, "owner_email": u.email, "created_at": p.created_at,
             "document_count": db.scalar(select(func.count(Document.id)).where(Document.project_id == p.id)) or 0}
            for p, u in rows]


@router.get("/documents", response_model=list[DocumentOut])
def documents(search: str | None = None, status_filter: str | None = Query(None, alias="status"),
              limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0),
              _: User = Depends(get_current_admin), db: Session = Depends(get_db)) -> list[dict]:
    query = select(Document, Project, User).join(Project, Document.project_id == Project.id).join(User, Project.owner_id == User.id)
    if search:
        term = f"%{search.strip()}%"
        query = query.where(or_(Document.file_name.ilike(term), Project.name.ilike(term), User.email.ilike(term)))
    if status_filter:
        query = query.where(Document.status == status_filter)
    rows = db.execute(query.order_by(Document.uploaded_at.desc()).offset(offset).limit(limit)).all()
    return [{"id": d.id, "project_id": p.id, "project_name": p.name, "owner_email": u.email,
             "file_name": d.file_name, "file_type": d.file_type, "document_kind": d.document_kind,
             "status": d.status, "verification_status": d.verification_status,
             "uploaded_at": d.uploaded_at, "page_count": d.page_count, "error_message": d.error_message}
            for d, p, u in rows]


@router.get("/activity", response_model=list[AuditOut])
def activity(limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0),
             _: User = Depends(get_current_admin), db: Session = Depends(get_db)) -> list[dict]:
    rows = db.execute(select(AdminAuditLog, User.email).join(User, AdminAuditLog.admin_id == User.id)
                      .order_by(AdminAuditLog.created_at.desc()).offset(offset).limit(limit)).all()
    return [{"id": e.id, "admin_id": e.admin_id, "admin_email": email, "action": e.action,
             "target_type": e.target_type, "target_id": e.target_id, "details": e.details,
             "created_at": e.created_at} for e, email in rows]
