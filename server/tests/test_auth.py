from tests.conftest import auth


def test_health(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_login_success_returns_token_and_user(client):
    resp = client.post("/api/v1/auth/login", json={"email": "manager@demo.com", "password": "Demo@1234"})
    body = resp.json()
    assert resp.status_code == 200
    assert body["token_type"] == "bearer"
    assert body["user"]["role"] == "manager"
    assert body["user"]["email"] == "manager@demo.com"


def test_login_wrong_password_shape(client):
    resp = client.post("/api/v1/auth/login", json={"email": "manager@demo.com", "password": "Wrong@9999"})
    assert resp.status_code == 401
    body = resp.json()
    assert body["error"]["code"] == "invalid_credentials"


def test_me_requires_token(client):
    assert client.get("/api/v1/auth/me").status_code == 401


def test_me_returns_user(client, tokens):
    resp = client.get("/api/v1/auth/me", headers=auth(tokens["analyst"]))
    assert resp.status_code == 200
    assert resp.json()["role"] == "analyst"


def test_employee_cannot_list_users(client, tokens):
    resp = client.get("/api/v1/users", headers=auth(tokens["employee"]))
    assert resp.status_code == 403


def test_analyst_cannot_create_users(client, tokens):
    resp = client.post(
        "/api/v1/users",
        headers=auth(tokens["analyst"]),
        json={"email": "hacker@demo.com", "full_name": "Nope", "password": "Hack@12345", "role": "manager"},
    )
    assert resp.status_code == 403


def test_manager_creates_and_login_new_user(client, tokens):
    resp = client.post(
        "/api/v1/users",
        headers=auth(tokens["manager"]),
        json={"email": "new analyst@demo.com".replace(" ", "_"), "full_name": "New Analyst", "password": "Welcome@123", "role": "analyst"},
    )
    assert resp.status_code == 201
    login = client.post("/api/v1/auth/login", json={"email": "new_analyst@demo.com", "password": "Welcome@123"})
    assert login.status_code == 200
    assert login.json()["user"]["full_name"] == "New Analyst"


def test_password_change(client, tokens):
    resp = client.put(
        "/api/v1/auth/password",
        headers=auth(tokens["employee"]),
        json={"old_password": "Demo@1234", "new_password": "NewPass@123"},
    )
    assert resp.status_code == 200
    # old password no longer works, new one does
    assert client.post("/api/v1/auth/login", json={"email": "employee@demo.com", "password": "Demo@1234"}).status_code == 401
    assert client.post("/api/v1/auth/login", json={"email": "employee@demo.com", "password": "NewPass@123"}).status_code == 200
    # change back for other tests
    back = client.post("/api/v1/auth/login", json={"email": "employee@demo.com", "password": "NewPass@123"})
    token = back.json()["access_token"]
    client.put("/api/v1/auth/password", headers={"Authorization": f"Bearer {token}"}, json={"old_password": "NewPass@123", "new_password": "Demo@1234"})


def test_audit_is_manager_only_and_populated(client, tokens):
    assert client.get("/api/v1/audit", headers=auth(tokens["employee"])).status_code == 403
    resp = client.get("/api/v1/audit", headers=auth(tokens["manager"]))
    assert resp.status_code == 200
    entries = resp.json()
    assert len(entries) > 0
    assert any(e["action"] == "login" for e in entries)
