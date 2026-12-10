from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.estimation import EstimationRecord
from app.models.masonry import MasonryItem
from app.models.user import User
from app.modules.estimation.engine import CURRENCY, ENGINE_NAME, build_estimate
from app.modules.estimation.schemas import EstimationOut
from app.modules.projects.service import get_owned_project, log_activity

router = APIRouter(prefix="/api/projects/{project_id}/estimation", tags=["estimation"])

NOT_RUN_REASON = (
    "Masonry estimation has not been run for this project yet. Review the extracted "
    "masonry items first, then run it. AURABUILD never invents quantities, rates, CIDA or BSR figures."
)


def _record_out(record: EstimationRecord | None) -> EstimationOut:
    if record is None:
        return EstimationOut(
            status="unavailable",
            engine=ENGINE_NAME,
            reason=NOT_RUN_REASON,
            lines=[],
            missing_data=["Estimation not run yet"],
            verification_status="unverified",
        )

    lines = record.lines or []
    # the total isn't stored separately, so it can never disagree with the lines
    amounts = [Decimal(line["amount"]) for line in lines if line.get("amount")]
    return EstimationOut(
        status=record.status,
        engine=record.engine,
        reason=record.reason,
        lines=lines,
        missing_data=record.missing_data or [],
        verification_status=record.verification_status,
        requested_at=record.requested_at,
        total_amount=sum(amounts, Decimal("0")) if amounts else None,
        currency=CURRENCY,
        calculated_count=len(amounts),
    )


@router.get("", response_model=EstimationOut)
def get_estimation(
    project_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> EstimationOut:
    project = get_owned_project(db, project_id, user)
    return _record_out(project.estimation)


@router.post("", response_model=EstimationOut)
def run_estimation(
    project_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> EstimationOut:
    """Re-calculates from the current reviewed items. Running it twice gives the same answer."""
    project = get_owned_project(db, project_id, user)
    items = db.scalars(select(MasonryItem).where(MasonryItem.project_id == project.id)).all()
    result = build_estimate(items)

    record = project.estimation
    if record is None:
        record = EstimationRecord(project_id=project.id)
        db.add(record)
    record.status = result.status
    record.engine = ENGINE_NAME
    record.reason = result.reason
    record.lines = result.lines
    record.missing_data = result.missing_data
    record.verification_status = result.verification_status
    record.requested_at = datetime.now(timezone.utc)

    if result.status == "ready" and project.status in ("draft", "analyzing"):
        project.status = "estimated"

    log_activity(
        db,
        project.id,
        "estimation.calculated",
        f"Masonry estimation: {result.status}, {result.calculated_count} line(s) calculated",
        user.email,
        {"status": result.status, "total": str(result.total_amount) if result.total_amount is not None else None},
    )
    db.commit()
    db.refresh(record)
    return _record_out(record)
