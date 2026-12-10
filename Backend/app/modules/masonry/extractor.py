"""
Finds masonry lines in the text the PDF parser already extracted.

  - Existing BOQ  -> one item per masonry row, with quantity, unit and rate
                     exactly as written (tables are read using their header row).
  - Specification -> one item per masonry clause, with brick size, mortar mix
                     and thickness pulled out as attributes. No quantities.

Nothing is calculated or guessed here. When a value is missing or can't be
read, the item gets an issue code so a reviewer sees it in the queue.
Drawings are not read: that would need a quantity takeoff, which we don't do.
"""

import re
from dataclasses import dataclass, field
from decimal import Decimal

from app.modules.documents.parser import ParsedPage
from app.modules.masonry.units import normalize_unit, parse_decimal

# first match wins, so the more specific words come first
# ("cement sand mortar for brick work" is brickwork, "concrete block" is blockwork)
CATEGORY_KEYWORDS: list[tuple[str, tuple[str, ...]]] = [
    ("damp_proof_course", ("dpc", "damp proof", "damp-proof")),
    ("blockwork", ("blockwork", "block work", "cement block", "concrete block", "hollow block", "block wall")),
    ("brickwork", ("brick",)),
    ("plaster", ("plaster", "render")),
    ("pointing", ("pointing",)),
    ("mortar", ("mortar",)),
]

# words in a table header row -> which field that column holds
HEADER_WORDS = {
    "item_code": ("item", "no", "no.", "ref", "item no", "item no."),
    "description": ("description", "desc", "particulars", "work description"),
    "unit": ("unit", "units"),
    "quantity": ("qty", "quantity", "qty."),
    "rate": ("rate",),
    "amount": ("amount", "total"),
}

BRICK_SIZE_RE = re.compile(r"(\d{2,3})\s*[x×]\s*(\d{2,3})\s*[x×]\s*(\d{2,3})\s*mm", re.IGNORECASE)
THICKNESS_RE = re.compile(r"(\d{2,3})\s*mm\b", re.IGNORECASE)
MIX_RE = re.compile(r"\b1\s*:\s*\d+(?:\s*:\s*\d+)?\b")
CLAUSE_RE = re.compile(r"^(\d+(?:\.\d+)*)\s+(.*)$")
# a plain (non-table) BOQ line ending in "<qty> <unit>", e.g. "230mm brick wall 120 m2"
PLAIN_LINE_RE = re.compile(r"^(?P<desc>.+?)\s+(?P<qty>\d[\d,]*(?:\.\d+)?)\s*(?P<unit>[A-Za-z][A-Za-z0-9²³.]{0,11})$")


@dataclass
class ExtractedItem:
    source_kind: str
    page_number: int
    source_text: str
    description: str
    category: str
    item_code: str | None = None
    attributes: dict = field(default_factory=dict)
    quantity_raw: str | None = None
    unit_raw: str | None = None
    quantity: Decimal | None = None
    unit: str | None = None
    rate: Decimal | None = None
    issues: list[str] = field(default_factory=list)


def categorize(text: str) -> str | None:
    """Return the masonry category for a line, or None if it isn't masonry."""
    lowered = text.lower()
    for category, words in CATEGORY_KEYWORDS:
        if any(word in lowered for word in words):
            return category
    return None


def read_attributes(text: str) -> dict:
    """Pull out the masonry details a spec or BOQ line usually states."""
    attrs: dict = {}
    size = BRICK_SIZE_RE.search(text)
    if size:
        attrs["unit_size_mm"] = "x".join(size.groups())
        # remove it so "65 mm" from the brick size isn't read as a wall thickness
        text = text[: size.start()] + text[size.end():]

    thickness = THICKNESS_RE.search(text)
    if thickness:
        attrs["thickness_mm"] = int(thickness.group(1))

    mix = MIX_RE.search(text)
    if mix:
        attrs["mortar_mix"] = mix.group(0).replace(" ", "")
    return attrs


def _header_map(cells: list[str]) -> dict[str, int] | None:
    """If this table row is a header, return {field: column index}."""
    mapping: dict[str, int] = {}
    for index, cell in enumerate(cells):
        # "Rate (LKR)" -> "rate"
        word = re.sub(r"\(.*?\)", "", cell).strip().lower()
        for field_name, words in HEADER_WORDS.items():
            if field_name not in mapping and word in words:
                mapping[field_name] = index
                break
    looks_like_header = len(mapping) >= 2 and ("description" in mapping or "unit" in mapping)
    return mapping if looks_like_header else None


def _cell(cells: list[str], mapping: dict[str, int], name: str) -> str | None:
    index = mapping.get(name)
    if index is None or index >= len(cells):
        return None
    value = cells[index].strip()
    return value or None


def _guess_columns(cells: list[str]) -> dict[str, str | None]:
    """
    For a table without a header row. Only used when we can find a real unit
    cell, otherwise the row is too ambiguous and gets skipped.
    """
    unit_index = next(
        (i for i, c in enumerate(cells) if normalize_unit(c) and parse_decimal(c) is None),
        None,
    )
    if unit_index is None:
        return {}
    numbers = [i for i, c in enumerate(cells) if parse_decimal(c) is not None]
    after = [i for i in numbers if i > unit_index]
    qty_index = after[0] if after else (numbers[-1] if numbers else None)
    text_cells = [i for i, c in enumerate(cells) if parse_decimal(c) is None and i != unit_index]
    desc_index = max(text_cells, key=lambda i: len(cells[i]), default=None)
    code = cells[0] if cells and len(cells[0]) <= 8 and desc_index != 0 else None
    return {
        "item_code": code,
        "description": cells[desc_index] if desc_index is not None else None,
        "unit": cells[unit_index],
        "quantity": cells[qty_index] if qty_index is not None else None,
        "rate": None,  # without a header we can't tell a rate from an amount
    }


def _boq_item(values: dict[str, str | None], source_text: str, page_number: int) -> ExtractedItem | None:
    description = (values.get("description") or "").strip()
    category = categorize(description)
    if not description or category is None:
        return None

    item = ExtractedItem(
        source_kind="existing_boq",
        page_number=page_number,
        source_text=source_text,
        description=description,
        category=category,
        item_code=values.get("item_code"),
        attributes=read_attributes(description),
        quantity_raw=values.get("quantity"),
        unit_raw=values.get("unit"),
    )

    if item.quantity_raw is None:
        item.issues.append("missing_quantity")
    else:
        item.quantity = parse_decimal(item.quantity_raw)
        if item.quantity is None or item.quantity <= 0:
            item.quantity = None
            item.issues.append("invalid_quantity")

    if item.unit_raw is None:
        item.issues.append("missing_unit")
    else:
        item.unit = normalize_unit(item.unit_raw)
        if item.unit is None:
            item.issues.append("unknown_unit")

    rate_raw = values.get("rate")
    if rate_raw is None:
        item.issues.append("missing_rate")
    else:
        item.rate = parse_decimal(rate_raw)
        if item.rate is None or item.rate <= 0:
            item.rate = None
            item.issues.append("invalid_rate")

    if category in ("brickwork", "blockwork") and "thickness_mm" not in item.attributes:
        item.issues.append("thickness_not_stated")
    return item


def extract_from_boq_page(text: str, page_number: int) -> list[ExtractedItem]:
    items: list[ExtractedItem] = []
    header: dict[str, int] | None = None

    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if line.startswith("[Table"):
            header = None  # a new table starts, its header comes next
            continue

        if " | " in line:
            cells = [c.strip() for c in line.split("|")]
            found_header = _header_map(cells)
            if found_header:
                header = found_header
                continue
            if header:
                values = {name: _cell(cells, header, name) for name in HEADER_WORDS}
            else:
                values = _guess_columns(cells)
            item = _boq_item(values, line, page_number)
        else:
            # plain text line: only taken when it clearly ends in "<qty> <unit>"
            match = PLAIN_LINE_RE.match(line)
            if not match or normalize_unit(match.group("unit")) is None:
                continue
            values = {
                "description": match.group("desc"),
                "quantity": match.group("qty"),
                "unit": match.group("unit"),
            }
            item = _boq_item(values, line, page_number)

        if item:
            items.append(item)
    return items


def extract_from_spec_page(text: str, page_number: int) -> list[ExtractedItem]:
    items: list[ExtractedItem] = []
    for raw_line in text.splitlines():
        line = raw_line.strip()
        category = categorize(line)
        if not line or category is None:
            continue

        code = None
        description = line
        clause = CLAUSE_RE.match(line)
        if clause:
            code, description = clause.group(1), clause.group(2)

        items.append(
            ExtractedItem(
                source_kind="specification",
                page_number=page_number,
                source_text=line,
                description=description,
                category=category,
                item_code=code,
                attributes=read_attributes(description),
                # a spec says how to build, not how much - it never feeds the estimate
                issues=["specification_only"],
            )
        )
    return items


def extract_items(pages: list[ParsedPage], source_kind: str) -> list[ExtractedItem]:
    """All masonry items in a document, without repeats on the same page."""
    reader = extract_from_boq_page if source_kind == "existing_boq" else extract_from_spec_page
    seen: set[tuple] = set()
    result: list[ExtractedItem] = []

    for page in pages:
        if page.is_empty:
            continue
        for item in reader(page.text, page.page_number):
            key = (item.page_number, item.description.lower(), item.quantity_raw)
            if key in seen:
                continue
            seen.add(key)
            result.append(item)
    return result
