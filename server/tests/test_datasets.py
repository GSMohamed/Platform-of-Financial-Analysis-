import io

from tests.conftest import auth

CSV = """period,item,category,actual,budget
2026-01,Widget Sales, revenue ,1000,900
2026-01,Widget Sales, revenue ,1000,900
2026-01,COGS,cogs,400,380
2026-02,Widget Sales,revenue,1100,1000
"""


def test_employee_cannot_upload(client, tokens):
    resp = client.post(
        "/api/v1/datasets/upload",
        headers=auth(tokens["employee"]),
        files={"file": ("x.csv", io.BytesIO(CSV.encode()), "text/csv")},
        data={"name": "Nope"},
    )
    assert resp.status_code == 403


def test_upload_parse_and_dedup_clean(client, tokens):
    resp = client.post(
        "/api/v1/datasets/upload",
        headers=auth(tokens["analyst"]),
        files={"file": ("mini.csv", io.BytesIO(CSV.encode()), "text/csv")},
        data={"name": "Mini Ledger", "description": "test data"},
    )
    assert resp.status_code == 201
    body = resp.json()
    ds_id = body["id"]
    assert body["row_count"] == 4  # includes duplicate
    assert {c["name"] for c in body["columns_meta"]} >= {"period", "item", "category", "actual", "budget"}

    # clean drops the duplicate row
    clean = client.post(f"/api/v1/datasets/{ds_id}/clean", headers=auth(tokens["analyst"]))
    assert clean.status_code == 200
    report = clean.json()
    assert report["rows_after"] == 3
    assert any(a["rule"] == "drop_duplicates" for a in report["actions"])
    assert any(a["rule"] == "trim_whitespace" for a in report["actions"])

    # profile reflects cleaned state
    prof = client.get(f"/api/v1/datasets/{ds_id}/profile", headers=auth(tokens["analyst"]))
    assert prof.status_code == 200
    stats = {s["name"]: s for s in prof.json()["stats"]}
    assert stats["actual"]["mean"] is not None

    # detail rows are editable and saveable
    detail = client.get(f"/api/v1/datasets/{ds_id}", headers=auth(tokens["analyst"]))
    rows = detail.json()["rows"]
    rows[0]["actual"] = 2222
    upd = client.put(f"/api/v1/datasets/{ds_id}/rows", headers=auth(tokens["analyst"]), json={"rows": rows})
    assert upd.status_code == 200
    assert upd.json()["row_count"] == 3
    again = client.get(f"/api/v1/datasets/{ds_id}", headers=auth(tokens["analyst"]))
    assert again.json()["rows"][0]["actual"] == 2222

    # delete
    assert client.delete(f"/api/v1/datasets/{ds_id}", headers=auth(tokens["analyst"])).status_code == 200


def test_employee_cannot_touch_analyst_dataset(client, tokens):
    datasets = client.get("/api/v1/datasets", headers=auth(tokens["analyst"])).json()
    target = next(d for d in datasets if d["name"] == "Monthly Operating Ledger 2026")
    resp = client.get(f"/api/v1/datasets/{target['id']}", headers=auth(tokens["employee"]))
    assert resp.status_code == 403


def test_employee_sees_only_own_datasets(client, tokens):
    datasets = client.get("/api/v1/datasets", headers=auth(tokens["employee"])).json()
    assert len(datasets) == 1
    assert datasets[0]["name"] == "Store Daily Entries (Dec)"


def test_unsupported_file_rejected_cleanly(client, tokens):
    resp = client.post(
        "/api/v1/datasets/upload",
        headers=auth(tokens["analyst"]),
        files={"file": ("x.txt", io.BytesIO(b"hello"), "text/plain")},
        data={"name": "Bad"},
    )
    assert resp.status_code == 400
    assert resp.json()["error"]["code"] == "unsupported_format"
