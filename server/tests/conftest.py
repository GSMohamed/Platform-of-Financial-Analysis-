import os
import tempfile

# Environment must be configured BEFORE importing the app.
_TMP = tempfile.mkdtemp(prefix="fa_test_")
os.environ.update(
    {
        "DATABASE_URL": f"sqlite:///{_TMP}/test.db",
        "AUTO_SEED": "true",
        "RATE_LIMIT_PER_MINUTE": "1000",
        "SECRET_KEY": "test-secret-key-for-pytest-only",
        "CORS_ORIGINS": "http://localhost:5173",
    }
)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:  # context manager runs the lifespan (create_all + seed)
        yield c


@pytest.fixture(scope="session")
def tokens(client):
    """Login once per role; returns {role: token}."""
    out = {}
    creds = {
        "manager": ("manager@demo.com", "Demo@1234"),
        "analyst": ("analyst@demo.com", "Demo@1234"),
        "employee": ("employee@demo.com", "Demo@1234"),
    }
    for role, (email, password) in creds.items():
        resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
        assert resp.status_code == 200, f"login failed for {role}: {resp.text}"
        out[role] = resp.json()["access_token"]
    return out


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}
