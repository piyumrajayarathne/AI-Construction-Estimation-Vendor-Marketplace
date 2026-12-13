from uuid import uuid4

from fastapi.testclient import TestClient

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.user import User
from tests.conftest import auth_header, register_user


def create_admin() -> tuple[str, str]:
    email = f"admin-{uuid4()}@example.com"
    password = "a-long-admin-password-123"
    with SessionLocal() as db:
        db.add(User(email=email, full_name="Portal Admin", role="admin", is_active=True,
                    hashed_password=hash_password(password)))
        db.commit()
    return email, password


def test_admin_login_is_separate_and_admin_can_read_summary(client: TestClient) -> None:
    email, password = create_admin()
    assert client.post("/api/auth/login", json={"email": email, "password": password}).status_code == 403
    login = client.post("/api/admin/login", json={"email": email, "password": password})
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    summary = client.get("/api/admin/summary", headers=headers)
    assert summary.status_code == 200
    assert summary.json()["marketplace"]["available"] is False


def test_customers_and_vendors_cannot_access_admin_apis(client: TestClient) -> None:
    register_user(client, "admin-denial-customer@example.com", role="customer")
    register_user(client, "admin-denial-vendor@example.com", role="vendor")
    assert client.get("/api/admin/summary", headers=auth_header(client, "admin-denial-customer@example.com")).status_code == 403
    assert client.get("/api/admin/summary", headers=auth_header(client, "admin-denial-vendor@example.com")).status_code == 403
    assert client.get("/api/admin/summary").status_code == 401


def test_admin_can_approve_vendor_and_audit_action(client: TestClient) -> None:
    email, password = create_admin()
    register_user(client, "vendor-for-review@example.com", role="vendor", full_name="Review Vendor")
    token = client.post("/api/admin/login", json={"email": email, "password": password}).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    vendor = client.get("/api/admin/vendors?search=vendor-for-review", headers=headers)
    assert vendor.status_code == 200
    vendor_record = vendor.json()[0]
    assert vendor_record["vendor_status"] == "pending"
    changed = client.patch(f"/api/admin/vendors/{vendor_record['id']}/status",
                           json={"status": "approved"}, headers=headers)
    assert changed.status_code == 200
    assert changed.json()["vendor_status"] == "approved"
    assert client.get("/api/admin/activity", headers=headers).json()[0]["action"] == "vendor_approved"
