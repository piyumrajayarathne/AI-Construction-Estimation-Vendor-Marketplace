"""
API tests for the Sprint 2 flow:
upload existing BOQ -> masonry items extracted -> reviewer decides -> estimation.
"""

from io import BytesIO

from fastapi.testclient import TestClient

from tests import sample_documents as samples
from tests.conftest import auth_header, register_user


def _setup(client: TestClient, email: str) -> tuple[dict[str, str], str]:
    register_user(client, email)
    headers = auth_header(client, email)
    project = client.post("/api/projects", headers=headers, json={"name": "Masonry job"})
    assert project.status_code == 201
    return headers, project.json()["id"]


def _upload(client, headers, project_id, data: bytes, name: str, kind: str) -> str:
    response = client.post(
        f"/api/projects/{project_id}/documents",
        headers=headers,
        files={"file": (name, BytesIO(data), "application/pdf")},
        data={"document_kind": kind},
    )
    assert response.status_code == 202, response.text
    return response.json()["id"]


def _items(client, headers, project_id, status: str | None = None) -> list[dict]:
    url = f"/api/projects/{project_id}/masonry/items"
    response = client.get(url, headers=headers, params={"status": status} if status else None)
    assert response.status_code == 200, response.text
    return response.json()


def _by_code(items: list[dict]) -> dict[str, dict]:
    return {item["item_code"]: item for item in items}


def test_boq_upload_fills_the_verification_queue_with_sources(client: TestClient) -> None:
    headers, project_id = _setup(client, "m4-queue@example.com")
    _upload(client, headers, project_id, samples.masonry_boq_pdf(), "masonry_boq.pdf", "existing_boq")

    queue = _items(client, headers, project_id, "needs_review")
    assert len(queue) == 4  # the concrete slab is not masonry
    brick = _by_code(queue)["1"]
    assert brick["document_name"] == "masonry_boq.pdf"
    assert brick["page_number"] == 1
    assert brick["quantity"] == "120.000" and brick["unit"] == "m2"
    assert brick["rate_source"] == "Existing BOQ: masonry_boq.pdf, page 1"
    assert "unknown_unit" in _by_code(queue)["5"]["issues"]


def test_drawings_are_not_turned_into_quantities(client: TestClient) -> None:
    headers, project_id = _setup(client, "m4-drawing@example.com")
    _upload(client, headers, project_id, samples.drawing_pdf(), "plan.pdf", "drawing")
    assert _items(client, headers, project_id) == []


def test_review_decisions_are_saved_with_history_and_activity(client: TestClient) -> None:
    headers, project_id = _setup(client, "m4-review@example.com")
    _upload(client, headers, project_id, samples.masonry_boq_pdf(), "masonry_boq.pdf", "existing_boq")
    item = _by_code(_items(client, headers, project_id))["2"]
    base = f"/api/projects/{project_id}/masonry/items/{item['id']}"

    corrected = client.post(
        f"{base}/review",
        headers=headers,
        json={
            "action": "correct",
            "rate": "1800.00",
            "rate_source": "Supplier quotation Q-17, 2026-11-20",
            "note": "Rate taken from the signed supplier quotation",
        },
    )
    assert corrected.status_code == 200, corrected.text
    body = corrected.json()
    assert body["status"] == "verified"
    assert body["rate"] == "1800.00"
    assert body["original"]["rate"] is None  # what the document said is kept
    assert body["reviewed_by_email"] == "m4-review@example.com"
    decision = body["decisions"][-1]
    assert decision["action"] == "correct"
    assert decision["previous"]["rate"] is None and decision["new"]["rate"] == "1800.00"

    activity = client.get(f"/api/projects/{project_id}/activity", headers=headers).json()
    assert any(event["event_type"] == "verification.correct" for event in activity)


def test_bad_corrections_are_refused(client: TestClient) -> None:
    headers, project_id = _setup(client, "m4-bad@example.com")
    _upload(client, headers, project_id, samples.masonry_boq_pdf(), "masonry_boq.pdf", "existing_boq")
    item = _by_code(_items(client, headers, project_id))["2"]
    url = f"/api/projects/{project_id}/masonry/items/{item['id']}/review"

    no_source = {"action": "correct", "rate": "1800", "note": "guess"}
    assert client.post(url, headers=headers, json=no_source).status_code == 400
    bad_unit = {"action": "correct", "unit": "bags", "note": "x"}
    assert client.post(url, headers=headers, json=bad_unit).status_code == 400
    no_note = {"action": "correct", "quantity": "90"}
    assert client.post(url, headers=headers, json=no_note).status_code == 400
    reject_without_reason = {"action": "reject"}
    assert client.post(url, headers=headers, json=reject_without_reason).status_code == 400
    unknown_action = {"action": "approve_everything"}
    assert client.post(url, headers=headers, json=unknown_action).status_code == 422


def test_reextract_keeps_reviewed_items(client: TestClient) -> None:
    headers, project_id = _setup(client, "m4-reextract@example.com")
    _upload(client, headers, project_id, samples.masonry_boq_pdf(), "masonry_boq.pdf", "existing_boq")
    item = _by_code(_items(client, headers, project_id))["1"]
    client.post(
        f"/api/projects/{project_id}/masonry/items/{item['id']}/review",
        headers=headers,
        json={"action": "correct", "quantity": "118.5", "note": "Re-measured opening deduction"},
    )

    again = client.post(f"/api/projects/{project_id}/masonry/extract", headers=headers)
    assert again.status_code == 200
    items = _items(client, headers, project_id)
    assert len(items) == 4  # no duplicates
    kept = _by_code(items)["1"]
    assert kept["id"] == item["id"] and kept["quantity"] == "118.500"


def test_other_users_cannot_see_or_review_items(client: TestClient) -> None:
    headers, project_id = _setup(client, "m4-owner@example.com")
    _upload(client, headers, project_id, samples.masonry_boq_pdf(), "masonry_boq.pdf", "existing_boq")
    item = _items(client, headers, project_id)[0]

    register_user(client, "m4-intruder@example.com")
    intruder = auth_header(client, "m4-intruder@example.com")
    assert client.get(f"/api/projects/{project_id}/masonry/items", headers=intruder).status_code == 404
    review = client.post(
        f"/api/projects/{project_id}/masonry/items/{item['id']}/review",
        headers=intruder,
        json={"action": "confirm"},
    )
    assert review.status_code == 404

    # and an item id from one project can't be reached through another project
    _, other_project = _setup(client, "m4-other@example.com")
    other_headers = auth_header(client, "m4-other@example.com")
    cross = client.get(f"/api/projects/{other_project}/masonry/items/{item['id']}", headers=other_headers)
    assert cross.status_code == 404
