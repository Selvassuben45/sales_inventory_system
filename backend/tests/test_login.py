from fastapi.testclient import TestClient
from app.main import app
import uuid


def test_login():
    c = TestClient(app)
    data = {
        "email": uuid.uuid4().hex + "@example.org",
        "password": "IntegrationTestsOnly!",
    }

    def post(path, **extra):
        return c.post("/api/v1/auth/" + path, json=data | extra)

    assert post("signup", full_name="Sales", roles=["ADMIN"]).status_code == 422
    assert post("signup", full_name="Sales").json()["roles"] == ["CUSTOMER"]
    assert post("customer/login").status_code == 200
    assert c.get("/api/v1/users").status_code == 403
    assert c.post("/api/v1/auth/refresh").status_code == 200
    assert c.post("/api/v1/auth/logout").status_code == 200
    assert c.get("/api/v1/auth/me").status_code == 401


def test_independent_logins_and_logout():
    first, second = TestClient(app), TestClient(app)
    credentials = dict(
        email=uuid.uuid4().hex + "@example.org", password="LongExampleOnly!"
    )
    route = "/api/v1/auth/"
    assert (
        first.post(
            route + "signup", json={**credentials, "full_name": "Two devices"}
        ).status_code
        == 201
    )
    assert first.post(route + "customer/login", json=credentials).status_code == 200
    assert second.post(route + "customer/login", json=credentials).status_code == 200
    assert first.post(route + "logout").status_code == 200
    assert first.post(route + "refresh").status_code == 401
    assert second.post(route + "refresh").status_code == 200
    assert second.get(route + "me").json()["email"] == credentials["email"]
    assert second.post(route + "logout").status_code == 200

