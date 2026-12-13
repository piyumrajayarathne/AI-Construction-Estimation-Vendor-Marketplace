"""
Units and numbers as they appear in Sri Lankan BOQs, cleaned into one form.

We only accept units that make sense for masonry work. Anything else is
kept as written and flagged for a reviewer - never guessed.
"""

import re
from decimal import Decimal, InvalidOperation

# canonical unit -> spellings we've seen in BOQs (compared in lower case, spaces/dots removed)
_UNIT_ALIASES = {
    "m2": {"m2", "m²", "sqm", "sq.m", "sqmeter", "sqmetre", "squaremeter", "squaremetre", "squaremeters", "squaremetres"},
    "m3": {"m3", "m³", "cum", "cu.m", "cubicmeter", "cubicmetre", "cubicmeters", "cubicmetres"},
    "m": {"m", "rm", "lm", "r.m", "l.m", "linm", "runningmeter", "runningmetre", "linearmeter", "linearmetre"},
    "nr": {"nr", "no", "nos", "no.", "nos.", "each", "ea", "pcs", "number"},
}

SUPPORTED_UNITS = set(_UNIT_ALIASES)


def normalize_unit(raw: str | None) -> str | None:
    """'Sq.m' -> 'm2', 'Nos' -> 'nr'. Returns None when we don't recognise it."""
    if not raw:
        return None
    key = raw.strip().lower().replace(" ", "")
    for canonical, aliases in _UNIT_ALIASES.items():
        # also try without dots, so "sq.m." and "sqm" both match
        if key in aliases or key.replace(".", "") in {a.replace(".", "") for a in aliases}:
            return canonical
    return None


_NUMBER_RE = re.compile(r"^-?\d[\d,]*(\.\d+)?$")


def parse_decimal(raw: str | None) -> Decimal | None:
    """
    '1,250.50' -> Decimal('1250.50'). Returns None for anything that isn't a
    plain number ('approx 120', '-', 'TBC'), so the caller can flag it.
    """
    if raw is None:
        return None
    text = raw.strip()
    if not _NUMBER_RE.match(text):
        return None
    try:
        return Decimal(text.replace(",", ""))
    except InvalidOperation:
        return None


def looks_like_number(raw: str | None) -> bool:
    return parse_decimal(raw) is not None
