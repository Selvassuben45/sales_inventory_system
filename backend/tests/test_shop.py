from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app


def test_private_checkout():
    def session():
        return TestClient(app, base_url="http://testserver/api/v1/")

    admin = session()
    password = "IntegrationTestsOnly!"
    assert admin.post(
        "auth/login", json={"email": "admin@example.org", "password": password}
    ).is_success
    a, b = session(), session()
    for client in (a, b):
        credentials = {"email": uuid4().hex + "@example.org", "password": password}
        user = client.post(
            "auth/signup", json={**credentials, "full_name": "Shopper"}
        ).json()
        assert user["roles"] == ["CUSTOMER"]
        assert client.post("auth/login", json=credentials).status_code == 403
        assert client.post("auth/customer/login", json=credentials).is_success
        assert (
            admin.put(
                f"users/{user['id']}/roles", json={"roles": ["SALES"]}
            ).status_code
            == 403
        )
        for path in [
            "customers",
            "products",
            "inventory",
            "users",
            "orders",
            "dashboard/summary",
            "approvals/pending",
            "notifications",
            "outbox",
        ]:
            assert client.get(path).status_code == 403, path
    assert admin.get("shop/orders").status_code == 403
    category = admin.post("categories", json={"name": uuid4().hex}).json()
    product = admin.post(
        "products",
        json={
            "name": "Sample",
            "sku": uuid4().hex,
            "unit_price": "48000",
            "tax_rate": "18",
            "category_id": category["id"],
        },
    ).json()
    pid = product["id"]
    assert admin.post(
        "inventory/adjustments",
        json={"product_id": pid, "quantity": 1, "reason": "Test"},
    ).is_success
    assert any(p["id"] == pid and p["in_stock"] for p in a.get("shop/products").json())
    body = {
        "items": [{"product_id": pid, "quantity": 1}],
        "delivery": {
            "name": "Buyer",
            "phone": "9000000000",
            "address": "1 Example Road",
            "city": "Chennai",
            "state": "Tamil Nadu",
            "pin_code": "600001",
        },
    }
    headers = {"Idempotency-Key": uuid4().hex}
    assert (
        a.post(
            "shop/orders", json={**body, "customer_id": 1}, headers=headers
        ).status_code
        == 422
    )
    result = a.post("shop/orders", json=body, headers=headers)
    assert result.status_code == 201, result.text
    oid = result.json()["id"]
    assert a.post("shop/orders", json=body, headers=headers).json()["id"] == oid
    assert b.get("shop/orders").json() == []
    assert b.get(f"shop/orders/{oid}").status_code == 404
    assert a.get(f"orders/{oid}").status_code == 403
    assert a.get(f"shop/orders/{oid}").json()["total_amount"] == "56640.00"
    approval = next(
        row for row in admin.get("approvals/pending").json() if row["order_id"] == oid
    )
    assert admin.post(f"approvals/{approval['id']}/approve").is_success
    assert admin.post(
        f"orders/{oid}/dispatch",
        json={
            "courier": "Test",
            "tracking": "SHIP",
            "expected_at": "2099-01-01T10:00:00Z",
        },
    ).is_success
    detail = a.get(f"shop/orders/{oid}").json()
    assert detail["shipment"]["tracking"] == "SHIP"
    assert detail["history"][-1]["status"] == "DISPATCHED"
    assert "request_hash" not in detail
