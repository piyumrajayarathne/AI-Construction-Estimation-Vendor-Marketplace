"""
Masonry estimation - deterministic, no AI.

The only calculation rule:

    line amount = verified quantity x verified rate     (Decimal, rounded to 0.01)

What it will NOT do:
  - work out quantities from drawings (no takeoff)
  - add wastage, labour factors or any figure that isn't in the documents
  - use a rate that has no source
  - treat a missing value as zero - the line is "unavailable" instead

Items still waiting for review are left out and listed in missing_data,
so the result never looks more complete than it is.
"""

from dataclasses import dataclass, field
from decimal import ROUND_HALF_UP, Decimal

from app.modules.masonry.units import SUPPORTED_UNITS

ENGINE_NAME = "masonry-deterministic-v1"
CURRENCY = "LKR"
CENTS = Decimal("0.01")


@dataclass
class EstimateResult:
    status: str  # ready | partial | unavailable
    reason: str
    lines: list[dict] = field(default_factory=list)
    missing_data: list[str] = field(default_factory=list)
    total_amount: Decimal | None = None
    calculated_count: int = 0
    pending_review_count: int = 0
    verification_status: str = "unverified"


def _source(item) -> str:
    name = item.document.file_name if getattr(item, "document", None) else "document"
    return f"{name}, page {item.page_number}" if item.page_number else name


def _line_problems(item) -> list[str]:
    problems = []
    if item.quantity is None:
        problems.append("quantity missing")
    elif item.quantity <= 0:
        problems.append("quantity must be above zero")
    if item.unit is None:
        problems.append("unit missing")
    elif item.unit not in SUPPORTED_UNITS:
        problems.append(f"unit '{item.unit}' not supported")
    if item.rate is None:
        problems.append("verified rate missing")
    elif not item.rate_source:
        problems.append("rate has no source")
    return problems


def _as_str(value: Decimal | None) -> str | None:
    return None if value is None else str(value)


def build_estimate(items) -> EstimateResult:
    """`items` are MasonryItem rows (or anything with the same attributes)."""
    boq_items = [i for i in items if i.source_kind == "existing_boq" and i.status != "rejected"]
    pending = [i for i in boq_items if i.status == "needs_review"]
    verified = [i for i in boq_items if i.status == "verified"]

    lines: list[dict] = []
    total = Decimal("0")
    calculated = 0

    for item in verified:
        problems = _line_problems(item)
        amount = None
        if not problems:
            amount = (Decimal(item.quantity) * Decimal(item.rate)).quantize(CENTS, rounding=ROUND_HALF_UP)
            total += amount
            calculated += 1
        lines.append(
            {
                "item_id": item.id,
                "description": item.description,
                "category": item.category,
                "unit": item.unit,
                "quantity": _as_str(item.quantity),
                "rate": _as_str(item.rate),
                "amount": _as_str(amount),
                "rate_source": item.rate_source,
                "source": _source(item),
                "status": "calculated" if amount is not None else "unavailable",
                "reason": "; ".join(problems) or None,
            }
        )

    missing: list[str] = []
    if pending:
        missing.append(f"{len(pending)} masonry item(s) still need review and are not included")
    unavailable = len(verified) - calculated
    if unavailable:
        missing.append(f"{unavailable} verified item(s) can't be calculated - see each line's reason")
    if not boq_items:
        missing.append("No masonry lines found in an existing BOQ. Upload one, or add quantities through review.")

    if calculated and calculated == len(verified) and not pending:
        status, verification = "ready", "verified"
        reason = f"All {calculated} verified masonry line(s) calculated from verified quantities and sourced rates."
    elif calculated:
        status, verification = "partial", "needs_review"
        reason = f"{calculated} of {len(boq_items)} masonry line(s) calculated. The rest are listed under missing data."
    else:
        status = "unavailable"
        verification = "needs_review" if boq_items else "unverified"
        reason = "No line has both a verified quantity and a sourced rate yet, so no amount is shown."

    return EstimateResult(
        status=status,
        reason=reason,
        lines=lines,
        missing_data=missing,
        total_amount=total.quantize(CENTS) if calculated else None,
        calculated_count=calculated,
        pending_review_count=len(pending),
        verification_status=verification,
    )
