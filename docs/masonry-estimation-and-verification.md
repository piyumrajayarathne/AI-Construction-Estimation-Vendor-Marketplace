# Masonry extraction, verification and estimation (Sprint 2)

This page says exactly what the system does with masonry information today, and what it does not do. If something is not listed under "Supported", it is not supported.

## The flow

1. The customer uploads an **existing BOQ** or a **specification** PDF (drawings are stored but not read for quantities).
2. After processing, masonry lines are extracted automatically into the **Verification** tab. Each one keeps its document, page, item number and the original line of text.
3. A reviewer checks each item against its source and **confirms**, **corrects** (with a note) or **rejects** it. Every decision is saved with the before/after values, the reviewer and the time, and it appears in the project's Activity log.
4. **Run estimation** calculates the Masonry Estimation Results from verified items only.

Existing BOQs are inputs. The system never generates a BOQ.

## Supported

| Area | What works |
| --- | --- |
| Masonry categories | Brickwork, blockwork, plaster/render, pointing, mortar, damp proof course (keyword based) |
| Existing BOQ tables | Ruled tables read by their header row (Item, Description, Unit, Qty, Rate). Blank cells stay blank. Tables without a header are read only when a real unit cell is found |
| Plain BOQ lines | Lines ending in `<quantity> <unit>`, e.g. `230mm brick wall 120 m2` |
| Specifications | Masonry clauses with brick size (`215x105x65`), mortar mix (`1:5`) and thickness (`230 mm`) as attributes. No quantities |
| Units | `m2`, `m3`, `m`, `nr` and common spellings (`Sq.m`, `m²`, `cum`, `rm`, `Nos`, `each` …). Anything else is flagged `unknown_unit` |
| Numbers | Plain numbers with optional thousands commas (`1,250.50`). Anything else (`approx 120`, `TBC`) is flagged |
| Rates | A rate printed in the customer's BOQ (source recorded automatically), or a rate a reviewer enters **with its source** |
| Calculation | `amount = verified quantity × verified rate`, Decimal arithmetic, rounded to 0.01, LKR |
| Safeguards | Missing/invalid values are flagged, never guessed. A line without a quantity, a supported unit or a sourced rate is `unavailable`, not zero. Unreviewed items are left out and listed under missing data |
| Audit | `verification_decisions` table + activity events `masonry.extracted`, `verification.<action>`, `estimation.calculated` |
| Access | Only the project owner can see or review items (others get 404) |

## Not supported (on purpose, or not yet)

- Quantity takeoff from drawings, and any calculation of quantities from dimensions.
- Wastage factors, labour/material breakdowns, preliminaries, overheads or profit.
- A built-in CIDA/BSR rate library. No official rates are stored or invented; rates come only from the customer's BOQ or a reviewer who states the source.
- Vendor catalogue prices as estimation rates (needs agreement with the vendor workstream; catalogue prices are not verified construction rates).
- Scanned/image-only pages (no OCR). They are reported as missing data on the document page.
- Excel/CSV BOQs (PDF only).
- Borderless tables and multi-line descriptions split across table rows.
- AI agent, RAG, embeddings and pgvector (postponed for this phase).
