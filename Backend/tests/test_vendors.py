from fastapi.testclient import TestClient

from tests.conftest import auth_header, register_user


def vendor_payload(client: TestClient, email: str) -> dict[str, str]:
    register_user(client, email, role="vendor", full_name="Masonry Vendor")
    return auth_header(client, email)


def test_vendor_profile_is_private_and_admin_fields_are_rejected(client: TestClient) -> None:
    headers = vendor_payload(client, "profile-vendor@example.com")
    assert client.get("/api/vendor/profile").status_code == 401
    profile = client.get("/api/vendor/profile", headers=headers)
    assert profile.status_code == 200
    assert profile.json()["approval_status"] == "pending"
    assert client.post("/api/vendor/profile", headers=headers, json={"approval_status": "approved"}).status_code == 405
    changed = client.patch("/api/vendor/profile", headers=headers, json={"business_name": "Brick House"})
    assert changed.status_code == 200, changed.text
    assert changed.json()["business_name"] == "Brick House"
    assert changed.json()["approval_status"] == "pending"

    for admin_field in (
        "approval_status", "verification_status", "suspension_status", "suspended",
        "is_suspended", "reviewed_by", "admin_notes", "user_id",
    ):
        attempted = client.patch(
            "/api/vendor/profile",
            headers=headers,
            json={admin_field: "approved" if admin_field.endswith("status") else True},
        )
        assert attempted.status_code == 422, (admin_field, attempted.text)

    after = client.get("/api/vendor/profile", headers=headers)
    assert after.json()["approval_status"] == "pending"
    assert after.json()["business_name"] == "Brick House"

    other_headers = vendor_payload(client, "private-profile-other@example.com")
    other_profile = client.get("/api/vendor/profile", headers=other_headers)
    assert other_profile.status_code == 200
    assert other_profile.json()["user_id"] != after.json()["user_id"]
    assert other_profile.json()["business_name"] != after.json()["business_name"]


def test_all_vendor_read_routes_require_authentication(client: TestClient) -> None:
    for path in ("/api/vendor/profile", "/api/vendor/dashboard", "/api/vendor/products", "/api/vendor/services"):
        assert client.get(path).status_code == 401, path


def test_non_vendor_cannot_access_vendor_apis(client: TestClient) -> None:
    register_user(client, "customer-vendor-api@example.com", role="customer")
    headers = auth_header(client, "customer-vendor-api@example.com")
    assert client.get("/api/vendor/dashboard", headers=headers).status_code == 403
    assert client.get("/api/vendor/profile", headers=headers).status_code == 403
    assert client.get("/api/vendor/products", headers=headers).status_code == 403
    assert client.get("/api/vendor/services", headers=headers).status_code == 403


def test_product_crud_is_scoped_to_owner_and_activation_requires_approval(client: TestClient) -> None:
    first = vendor_payload(client, "product-owner@example.com")
    second = vendor_payload(client, "other-owner@example.com")
    body = {
        "name": "Clay brick",
        "category": "bricks",
        "unit": "piece",
        "price": 42.5,
        "stock_quantity": 800,
        "is_active": False,
    }
    created = client.post("/api/vendor/products", headers=first, json=body)
    assert created.status_code == 201, created.text
    item_id = created.json()["id"]
    own_user_id = client.get("/api/auth/me", headers=first).json()["id"]
    assert created.json()["vendor_id"] == own_user_id
    assert created.json()["vendor_id"] != "untrusted-client-id"
    assert created.json()["vendor_id"] != "other-owner@example.com"
    spoofed = client.post(
        "/api/vendor/products",
        headers=first,
        json={**body, "vendor_id": "untrusted-client-id", "approval_status": "approved"},
    )
    assert spoofed.status_code == 422
    assert client.get("/api/vendor/products", headers=second).json() == []
    assert client.patch(f"/api/vendor/products/{item_id}", headers=second, json={"name": "Stolen"}).status_code == 404
    assert client.get("/api/vendor/products", headers=second).json() == []
    assert client.delete(f"/api/vendor/products/{item_id}", headers=second).status_code == 404
    assert client.patch(f"/api/vendor/products/{item_id}", headers=first, json={"is_active": True}).status_code == 403
    assert client.patch(
        f"/api/vendor/products/{item_id}",
        headers=first,
        json={"approval_status": "approved", "vendor_id": "another-vendor"},
    ).status_code == 422
    updated = client.patch(f"/api/vendor/products/{item_id}", headers=first, json={"price": 45})
    assert updated.status_code == 200
    assert updated.json()["price"] == 45
    assert client.delete(f"/api/vendor/products/{item_id}", headers=first).status_code == 204


def test_service_validation_and_ownership(client: TestClient) -> None:
    first = vendor_payload(client, "service-owner@example.com")
    second = vendor_payload(client, "service-other@example.com")
    response = client.post(
        "/api/vendor/services",
        headers=first,
        json={"title": "Brick laying", "category": "brick_laying", "pricing_model": "per_unit", "price": 1200, "unit": "m²"},
    )
    assert response.status_code == 201, response.text
    item_id = response.json()["id"]
    assert response.json()["vendor_id"] == client.get("/api/auth/me", headers=first).json()["id"]
    assert client.get("/api/vendor/services", headers=second).json() == []
    assert client.patch(f"/api/vendor/services/{item_id}", headers=second, json={"title": "Changed"}).status_code == 404
    assert client.patch(
        f"/api/vendor/services/{item_id}",
        headers=first,
        json={"approval_status": "approved", "is_suspended": False},
    ).status_code == 422
    assert client.post(
        "/api/vendor/services",
        headers=first,
        json={"title": "Invalid", "category": "other", "price": -1},
    ).status_code == 422


def test_dashboard_uses_vendor_owned_catalogue_and_marks_shared_counts_unavailable(client: TestClient) -> None:
    headers = vendor_payload(client, "dashboard-vendor@example.com")
    client.post(
        "/api/vendor/products",
        headers=headers,
        json={"name": "Draft block", "category": "concrete_blocks", "unit": "piece", "price": 90},
    )
    dashboard = client.get("/api/vendor/dashboard", headers=headers)
    assert dashboard.status_code == 200
    assert dashboard.json()["active_products"] == 0
    assert dashboard.json()["pending_rfqs"] is None
