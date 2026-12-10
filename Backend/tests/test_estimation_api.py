"""API test for the masonry estimation endpoint (Sprint 2)."""

from fastapi.testclient import TestClient

from tests import sample_documents as samples
from tests.test_verification_workflow import _by_code, _items, _setup, _upload


def test_estimation_uses_only_verified_values(client: TestClient) -> None:
    headers, project_id = _setup(client, "m4-estimate@example.com")
    _upload(client, headers, project_id, samples.masonry_boq_pdf(), "masonry_boq.pdf", "existing_boq")
    items = _by_code(_items(client, headers, project_id))
    review = f"/api/projects/{project_id}/masonry/items"

    # nothing reviewed yet -> no amounts at all
    first = client.post(f"/api/projects/{project_id}/estimation", headers=headers).json()
    assert first["status"] == "unavailable" and first["lines"] == [] and first["total_amount"] is None

    client.post(f"{review}/{items['1']['id']}/review", headers=headers, json={"action": "confirm"})
    client.post(f"{review}/{items['3']['id']}/review", headers=headers, json={"action": "confirm"})
    client.post(f"{review}/{items['5']['id']}/review", headers=headers, json={"action": "reject", "note": "unit is bags, not area"})

    result = client.post(f"/api/projects/{project_id}/estimation", headers=headers).json()
    assert result["engine"] == "masonry-deterministic-v1"
    assert result["status"] == "partial"  # item 2 still waits for review
    lines = {line["description"]: line for line in result["lines"]}
    brick = lines["230mm brick wall in cement mortar 1:5"]
    assert brick["amount"] == "300000.00"  # 120 m2 x 2500.00
    assert brick["source"] == "masonry_boq.pdf, page 1"
    plaster = lines["Cement plaster 16mm to walls"]
    assert plaster["amount"] is None and plaster["status"] == "unavailable"
    assert "quantity missing" in plaster["reason"]
    assert result["total_amount"] == "300000.00"
    assert any("still need review" in note for note in result["missing_data"])

    # GET returns the same saved result
    saved = client.get(f"/api/projects/{project_id}/estimation", headers=headers).json()
    assert saved["total_amount"] == "300000.00"
