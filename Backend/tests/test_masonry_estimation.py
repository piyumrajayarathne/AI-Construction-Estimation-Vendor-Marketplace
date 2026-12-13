"""Unit tests for the deterministic estimation engine."""

from decimal import Decimal
from types import SimpleNamespace

from app.modules.estimation.engine import build_estimate


def _item(**overrides):
    values = dict(
        id="i1",
        source_kind="existing_boq",
        status="verified",
        description="230mm brick wall",
        category="brickwork",
        quantity=Decimal("120"),
        unit="m2",
        rate=Decimal("2500.00"),
        rate_source="Existing BOQ: boq.pdf, page 1",
        page_number=1,
        document=SimpleNamespace(file_name="boq.pdf"),
    )
    values.update(overrides)
    return SimpleNamespace(**values)


def test_amount_is_quantity_times_rate_in_exact_decimals() -> None:
    result = build_estimate([_item(quantity=Decimal("85.5"), rate=Decimal("1234.56"))])
    assert result.status == "ready"
    assert result.lines[0]["amount"] == "105554.88"  # 85.5 x 1234.56, no float rounding
    assert result.total_amount == Decimal("105554.88")
    assert result.verification_status == "verified"


def test_missing_rate_is_unavailable_not_zero() -> None:
    result = build_estimate([_item(rate=None, rate_source=None)])
    line = result.lines[0]
    assert line["status"] == "unavailable" and line["amount"] is None
    assert "verified rate missing" in line["reason"]
    assert result.total_amount is None
    assert result.status == "unavailable"


def test_rate_without_source_is_not_used() -> None:
    result = build_estimate([_item(rate_source=None)])
    assert result.lines[0]["amount"] is None
    assert "rate has no source" in result.lines[0]["reason"]


def test_unsupported_unit_is_unavailable() -> None:
    result = build_estimate([_item(unit="bags")])
    assert result.lines[0]["status"] == "unavailable"


def test_items_waiting_for_review_are_left_out_and_reported() -> None:
    result = build_estimate([_item(), _item(id="i2", status="needs_review")])
    assert len(result.lines) == 1
    assert result.status == "partial"
    assert result.pending_review_count == 1
    assert any("still need review" in note for note in result.missing_data)


def test_rejected_items_and_spec_items_never_count() -> None:
    result = build_estimate([
        _item(),
        _item(id="i2", status="rejected"),
        _item(id="i3", source_kind="specification", quantity=None, rate=None),
    ])
    assert len(result.lines) == 1
    assert result.status == "ready"


def test_nothing_to_estimate_says_so() -> None:
    result = build_estimate([])
    assert result.status == "unavailable"
    assert result.lines == []
    assert result.verification_status == "unverified"


def test_same_input_gives_same_output() -> None:
    items = [_item(), _item(id="i2", quantity=Decimal("10"), rate=Decimal("99.99"))]
    assert build_estimate(items) == build_estimate(items)
