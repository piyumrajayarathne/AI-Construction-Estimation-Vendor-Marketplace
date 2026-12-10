"""Unit tests for masonry extraction. Plain text in, items out - no database."""

from decimal import Decimal
from pathlib import Path

from app.modules.documents.parser import parse_pdf
from app.modules.masonry.extractor import (
    categorize,
    extract_from_boq_page,
    extract_from_spec_page,
    extract_items,
    read_attributes,
)
from app.modules.masonry.units import normalize_unit, parse_decimal
from tests import sample_documents as samples


def test_units_are_normalized_and_unknown_ones_rejected() -> None:
    assert normalize_unit("Sq.m") == "m2"
    assert normalize_unit("m²") == "m2"
    assert normalize_unit("Cu.m") == "m3"
    assert normalize_unit("Nos") == "nr"
    assert normalize_unit("rm") == "m"
    assert normalize_unit("bags") is None
    assert normalize_unit("") is None


def test_numbers_parse_exactly_or_not_at_all() -> None:
    assert parse_decimal("1,250.50") == Decimal("1250.50")
    assert parse_decimal("85.5") == Decimal("85.5")
    assert parse_decimal("approx 120") is None
    assert parse_decimal("-") is None
    assert parse_decimal(None) is None


def test_only_masonry_lines_are_categorised() -> None:
    assert categorize("230mm brick wall") == "brickwork"
    assert categorize("Cement block wall 150mm") == "blockwork"
    assert categorize("Cement plaster 16mm") == "plaster"
    assert categorize("Reinforced concrete slab") is None
    assert categorize("Emulsion paint to walls") is None


def test_attributes_do_not_confuse_brick_size_with_thickness() -> None:
    attrs = read_attributes("Bricks of size 215 x 105 x 65 mm laid in mortar 1:5")
    assert attrs["unit_size_mm"] == "215x105x65"
    assert attrs["mortar_mix"] == "1:5"
    assert "thickness_mm" not in attrs  # 65 mm belongs to the brick size


def test_boq_table_uses_header_and_keeps_blank_cells_in_place() -> None:
    text = (
        "[Table 1]\n"
        "Item | Description | Unit | Qty | Rate (LKR)\n"
        "1 | 230mm brick wall | m2 | 120 | 2500.00\n"
        "3 | Cement plaster 16mm | m2 |  | 450\n"
        "4 | Reinforced concrete slab | m3 | 12 | 38000\n"
    )
    items = extract_from_boq_page(text, page_number=3)

    assert [i.description for i in items] == ["230mm brick wall", "Cement plaster 16mm"]
    brick, plaster = items
    assert brick.quantity == Decimal("120") and brick.unit == "m2" and brick.rate == Decimal("2500.00")
    assert brick.page_number == 3 and brick.item_code == "1"
    assert brick.attributes["thickness_mm"] == 230
    assert brick.issues == []
    # blank quantity stays blank - the rate must not slide into the Qty column
    assert plaster.quantity is None and plaster.rate == Decimal("450")
    assert "missing_quantity" in plaster.issues


def test_boq_problems_are_flagged_not_fixed() -> None:
    text = "Item | Description | Unit | Qty\n5 | Cement block wall | bags | about 40\n"
    (item,) = extract_from_boq_page(text, page_number=1)
    assert item.unit is None and item.unit_raw == "bags"
    assert item.quantity is None and item.quantity_raw == "about 40"
    assert {"unknown_unit", "invalid_quantity", "missing_rate", "thickness_not_stated"} <= set(item.issues)


def test_plain_boq_line_needs_a_known_unit() -> None:
    items = extract_from_boq_page("230mm brick wall 120 m2\nBrickwork section\n", page_number=1)
    assert len(items) == 1
    assert items[0].quantity == Decimal("120")


def test_spec_clauses_keep_details_but_no_quantities() -> None:
    text = "1.1 Bricks shall be of size 215 x 105 x 65 mm.\n1.2 Cement sand mortar 1:5 for all brick work.\n1.3 Walls shall be cured for 7 days."
    items = extract_from_spec_page(text, page_number=1)
    assert [i.item_code for i in items] == ["1.1", "1.2"]
    assert items[1].attributes["mortar_mix"] == "1:5"
    assert all(i.quantity is None and i.issues == ["specification_only"] for i in items)


def test_sample_masonry_boq_end_to_end(tmp_path: Path) -> None:
    path = tmp_path / "boq.pdf"
    path.write_bytes(samples.masonry_boq_pdf())
    items = extract_items(parse_pdf(path).pages, "existing_boq")

    descriptions = [i.description for i in items]
    assert "Reinforced concrete slab" not in descriptions  # not masonry
    assert len(items) == 4
    assert all(i.page_number == 1 for i in items)
    by_code = {i.item_code: i for i in items}
    assert by_code["2"].unit == "m2" and by_code["2"].quantity == Decimal("85.5")
    assert "missing_rate" in by_code["2"].issues
    assert "missing_quantity" in by_code["3"].issues
    assert "unknown_unit" in by_code["5"].issues


def test_repeated_lines_on_a_page_are_kept_once(tmp_path: Path) -> None:
    path = tmp_path / "spec.pdf"
    path.write_bytes(samples.specification_pdf())
    items = extract_items(parse_pdf(path).pages, "specification")
    keys = [(i.page_number, i.description.lower()) for i in items]
    assert len(keys) == len(set(keys))
