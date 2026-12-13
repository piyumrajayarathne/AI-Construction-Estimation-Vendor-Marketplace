"""
Saving extracted masonry items and applying reviewer decisions.

Re-running extraction never throws away a reviewer's work: items someone
already reviewed are kept, and only untouched items are replaced.
"""

from datetime import datetime, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.document import Document
from app.models.masonry import MasonryItem, VerificationDecision
from app.models.user import User
from app.modules.documents.parser import ParsedPdf, parse_pdf
from app.modules.documents.storage import resolve_key
from app.modules.masonry.extractor import ExtractedItem, extract_items
from app.modules.masonry.units import normalize_unit
from app.modules.projects.service import log_activity

MASONRY_SOURCE_KINDS = {"existing_boq", "specification"}


def _decimal_str(value: Decimal | None) -> str | None:
    return None if value is None else str(value)


def item_snapshot(item: MasonryItem) -> dict:
    """The reviewable values of an item, JSON friendly (decimals as strings)."""
    return {
        "description": item.description,
        "quantity": _decimal_str(item.quantity),
        "unit": item.unit,
        "rate": _decimal_str(item.rate),
        "rate_source": item.rate_source,
        "status": item.status,
    }


def _source_label(document: Document, page_number: int | None) -> str:
    page = f", page {page_number}" if page_number else ""
    return f"Existing BOQ: {document.file_name}{page}"


def _to_model(document: Document, found: ExtractedItem) -> MasonryItem:
    item = MasonryItem(
        project_id=document.project_id,
        document_id=document.id,
        source_kind=found.source_kind,
        page_number=found.page_number,
        source_text=found.source_text[:2000],
        item_code=found.item_code,
        description=found.description,
        category=found.category,
        attributes=found.attributes or None,
        quantity_raw=found.quantity_raw,
        unit_raw=found.unit_raw,
        quantity=found.quantity,
        unit=found.unit,
        rate=found.rate,
        # a rate printed in the customer's own BOQ is traceable, so we say exactly where it came from
        rate_source=_source_label(document, found.page_number) if found.rate is not None else None,
        issues=list(found.issues),
        status="needs_review",
    )
    item.original = item_snapshot(item)
    return item


def extract_for_document(db: Session, document: Document, parsed: ParsedPdf | None = None) -> int:
    """Extract masonry items from one processed document. Returns how many new items were added."""
    if document.document_kind not in MASONRY_SOURCE_KINDS or document.status != "processed":
        return 0

    if parsed is None:
        parsed = parse_pdf(resolve_key(document.storage_key))
    found_items = extract_items(parsed.pages, document.document_kind)

    existing = db.scalars(select(MasonryItem).where(MasonryItem.document_id == document.id)).all()
    kept_keys = set()
    for old in existing:
        if old.reviewed_at is None:
            db.delete(old)  # never reviewed - safe to replace with a fresh extraction
        else:
            kept_keys.add((old.page_number, (old.original or {}).get("description", old.description).lower()))
    db.flush()

    added = 0
    for found in found_items:
        if (found.page_number, found.description.lower()) in kept_keys:
            continue  # a reviewer already handled this line, keep their version
        db.add(_to_model(document, found))
        added += 1

    log_activity(
        db,
        document.project_id,
        "masonry.extracted",
        f"Found {added} masonry item(s) in {document.file_name} for review",
        metadata={"document_id": document.id, "kept_reviewed": len(kept_keys)},
    )
    return added


def extract_for_project(db: Session, project_id: str) -> dict:
    documents = db.scalars(
        select(Document).where(
            Document.project_id == project_id,
            Document.document_kind.in_(MASONRY_SOURCE_KINDS),
        )
    ).all()

    added = 0
    used, skipped = [], []
    for document in documents:
        if document.status != "processed":
            skipped.append({"document_id": document.id, "file_name": document.file_name, "reason": f"status is {document.status}"})
            continue
        try:
            added += extract_for_document(db, document)
            used.append(document.id)
        except Exception:  # noqa: BLE001 - one unreadable file shouldn't stop the others
            skipped.append({"document_id": document.id, "file_name": document.file_name, "reason": "file could not be read"})

    db.commit()
    return {"added": added, "documents_read": len(used), "skipped": skipped}


def get_project_item(db: Session, project_id: str, item_id: str) -> MasonryItem:
    item = db.get(MasonryItem, item_id)
    if item is None or item.project_id != project_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    return item


def _recheck_issues(item: MasonryItem) -> list[str]:
    """After a correction, keep only the issues that are still true."""
    if item.source_kind == "specification":
        return ["specification_only"]
    issues = []
    if item.quantity is None:
        issues.append("missing_quantity")
    if item.unit is None:
        issues.append("missing_unit")
    if item.rate is None:
        issues.append("missing_rate")
    if item.category in ("brickwork", "blockwork") and not (item.attributes or {}).get("thickness_mm"):
        issues.append("thickness_not_stated")
    return issues


def _bad_request(message: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=message)


def apply_review(db: Session, item: MasonryItem, user: User, review) -> VerificationDecision:
    """
    Apply one reviewer decision and record it.
      confirm      - values are right as they are -> verified
      correct      - change some values (with a reason) -> verified
      reject       - not a valid masonry line -> rejected (left out of the estimate)
      needs_review - send it back to the queue
    """
    previous = item_snapshot(item)

    if review.action == "correct":
        changes = {k: v for k, v in review.model_dump().items() if k in ("description", "quantity", "unit", "rate", "rate_source") and v is not None}
        if not changes:
            raise _bad_request("A correction needs at least one changed value.")
        if not (review.note or "").strip():
            raise _bad_request("Please add a note explaining the correction.")
        if item.source_kind == "specification" and ({"quantity", "rate"} & changes.keys()):
            raise _bad_request("Specification items don't carry quantities or rates.")

        if "unit" in changes:
            unit = normalize_unit(changes["unit"])
            if unit is None:
                raise _bad_request("Unit must be one of m2, m3, m or nr.")
            item.unit = unit
        if "quantity" in changes:
            if changes["quantity"] <= 0:
                raise _bad_request("Quantity must be greater than zero.")
            item.quantity = changes["quantity"]
        if "rate" in changes:
            if changes["rate"] <= 0:
                raise _bad_request("Rate must be greater than zero.")
            # a rate without a source is exactly the kind of made-up number we refuse to use
            if not (review.rate_source or "").strip():
                raise _bad_request("A rate needs its source (e.g. the rate book and item number).")
            item.rate = changes["rate"]
        if review.rate_source and review.rate_source.strip():
            item.rate_source = review.rate_source.strip()[:255]
        if "description" in changes and changes["description"].strip():
            item.description = changes["description"].strip()
        item.issues = _recheck_issues(item)
        item.status = "verified"
    elif review.action == "confirm":
        item.status = "verified"
    elif review.action == "reject":
        if not (review.note or "").strip():
            raise _bad_request("Please say why the item is rejected.")
        item.status = "rejected"
    else:
        item.status = "needs_review"

    item.reviewed_by_email = user.email
    item.reviewed_at = datetime.now(timezone.utc)
    item.review_note = (review.note or "").strip() or None

    decision = VerificationDecision(
        project_id=item.project_id,
        item_id=item.id,
        reviewer_id=user.id,
        reviewer_email=user.email,
        action=review.action,
        previous=previous,
        new=item_snapshot(item),
        note=item.review_note,
    )
    db.add(decision)
    log_activity(
        db,
        item.project_id,
        f"verification.{review.action}",
        f"{review.action.replace('_', ' ').capitalize()}: {item.description[:80]}",
        user.email,
        {"item_id": item.id, "previous": previous, "new": decision.new},
    )
    return decision
