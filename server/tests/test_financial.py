from tests.conftest import auth


def _datasets(client, token):
    return {d["name"]: d for d in client.get("/api/v1/datasets", headers=auth(token)).json()}


def test_kpis_from_seed_ledgers(client, tokens):
    ds = _datasets(client, tokens["analyst"])
    ledger_id = ds["Monthly Operating Ledger 2026"]["id"]
    position_id = ds["Financial Position Snapshot 2026"]["id"]

    resp = client.post(
        "/api/v1/financial/kpis",
        headers=auth(tokens["analyst"]),
        json={"dataset_ids": [ledger_id, position_id]},
    )
    assert resp.status_code == 200
    metrics = resp.json()["metrics"]
    assert resp.json()["source"] == "category"

    # Deterministic parts of the seed: opex per month = 18000 + marketing + 5000 + 1200
    assert metrics["cogs"] == 12 * (38000 + 1500 * 6.5)  # months 1..12 average 6.5
    assert metrics["gross_profit"] == round(metrics["revenue"] - metrics["cogs"], 2)
    assert metrics["net_profit"] == round(metrics["gross_profit"] - metrics["opex"] + metrics["other_income"] - metrics["taxes"], 2)
    assert metrics["gross_margin_pct"] == round(metrics["gross_profit"] / metrics["revenue"] * 100, 2)
    assert metrics["current_ratio"] is not None
    assert metrics["current_ratio"] == round((45000 + 12000 + 18000) / 11000, 2)
    assert metrics["quick_ratio"] == round((45000 + 12000 + 18000 - 12000) / 11000, 2)
    assert metrics["roi_pct"] is not None


def test_statements_balance(client, tokens):
    ds = _datasets(client, tokens["analyst"])
    position_id = ds["Financial Position Snapshot 2026"]["id"]
    resp = client.post("/api/v1/financial/statements", headers=auth(tokens["analyst"]), json={"dataset_id": position_id})
    assert resp.status_code == 200
    body = resp.json()
    assert body["balanced"] is True
    assert body["balance_sheet"]["totals"]["total_assets"] == 135000
    assert body["balance_sheet"]["totals"]["total_liabilities"] == 60000
    assert body["balance_sheet"]["totals"]["equity"] == 75000

    pl = body["income_statement"]["totals"]
    assert pl["revenue"] == 0  # snapshot dataset has no revenue flows
    ledger_id = ds["Monthly Operating Ledger 2026"]["id"]
    resp2 = client.post("/api/v1/financial/statements", headers=auth(tokens["analyst"]), json={"dataset_id": ledger_id})
    pl2 = resp2.json()["income_statement"]["totals"]
    assert pl2["revenue"] > 0
    assert pl2["gross_profit"] > 0
    assert resp2.json()["cash_flow"]["totals"]["operating"] != 0


def test_variance_classification(client, tokens):
    ds = _datasets(client, tokens["analyst"])
    ledger_id = ds["Monthly Operating Ledger 2026"]["id"]
    resp = client.post("/api/v1/financial/variance", headers=auth(tokens["analyst"]), json={"dataset_id": ledger_id})
    assert resp.status_code == 200
    body = resp.json()
    by_item = {r["key"]: r for r in body["rows"]}

    # Salaries: actual 18000*12 vs budget 17500*12 -> over budget on an expense => unfavorable
    salaries = by_item["Salaries"]
    assert salaries["actual"] == 216000
    assert salaries["budget"] == 210000
    assert salaries["variance"] == 6000
    assert salaries["status"] == "unfavorable"

    # Revenue over budget => favorable
    sales = by_item["Product Sales"]
    assert sales["status"] == "favorable"
    assert sales["variance"] > 0

    # Rent exactly on budget => neutral
    rent = by_item["Rent"]
    assert rent["status"] == "neutral"

    # Totals
    assert body["totals"]["favorable"] > 0
    assert body["totals"]["unfavorable"] > 0


def test_forecast_linear_trend(client, tokens):
    ds = _datasets(client, tokens["analyst"])
    ledger_id = ds["Monthly Operating Ledger 2026"]["id"]
    resp = client.post(
        "/api/v1/financial/forecast",
        headers=auth(tokens["analyst"]),
        json={
            "dataset_id": ledger_id,
            "date_column": "period",
            "value_column": "actual",
            "category": "revenue",
            "periods": 6,
            "method": "linear",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["history"]) == 12
    assert len(body["forecast"]) == 6
    assert body["method"] == "linear"
    assert body["forecast"][0]["period"] == "2027-01"
    # upward trend continues
    assert body["forecast"][5]["value"] > body["forecast"][0]["value"] > body["history"][-1]["value"]


def test_analysis_path_runs_and_steps_recorded(client, tokens):
    ds = _datasets(client, tokens["analyst"])
    ledger_id = ds["Monthly Operating Ledger 2026"]["id"]

    # data_lab path
    resp = client.post("/api/v1/analysis/runs", headers=auth(tokens["analyst"]), json={"path_type": "data_lab", "dataset_id": ledger_id})
    assert resp.status_code == 201
    run = resp.json()
    assert run["status"] == "done"
    assert [s["status"] for s in run["steps"]] == ["done"] * 4
    assert run["result"]["chart_suggestions"]

    # budget_variance path
    resp2 = client.post("/api/v1/analysis/runs", headers=auth(tokens["analyst"]), json={"path_type": "budget_variance", "dataset_id": ledger_id})
    assert resp2.status_code == 201
    assert resp2.json()["result"]["variance"]["rows"]

    # paths catalog
    paths = client.get("/api/v1/analysis/paths", headers=auth(tokens["analyst"]))
    assert paths.status_code == 200
    assert len(paths.json()) == 5


def test_employee_can_kpis_own_data_only(client, tokens):
    employee = _datasets(client, tokens["employee"])
    entries = employee["Store Daily Entries (Dec)"]
    analyst = _datasets(client, tokens["analyst"])
    ledger = analyst["Monthly Operating Ledger 2026"]

    # own dataset: allowed
    resp = client.post("/api/v1/financial/kpis", headers=auth(tokens["employee"]), json={"dataset_ids": [entries["id"]]})
    assert resp.status_code == 200
    assert resp.json()["metrics"]["revenue"] is not None

    # someone else's dataset: forbidden
    forbidden = client.post("/api/v1/financial/kpis", headers=auth(tokens["employee"]), json={"dataset_ids": [ledger["id"]]})
    assert forbidden.status_code == 403

    # statements remain analyst/manager-only
    st = client.post("/api/v1/financial/statements", headers=auth(tokens["employee"]), json={"dataset_id": entries["id"]})
    assert st.status_code == 403


def test_chart_preview_endpoint(client, tokens):
    ds = _datasets(client, tokens["analyst"])
    ledger_id = ds["Monthly Operating Ledger 2026"]["id"]
    resp = client.post(
        "/api/v1/charts/preview",
        headers=auth(tokens["analyst"]),
        json={"dataset_id": ledger_id, "x_column": "period", "y_columns": ["actual"], "agg": "sum", "type": "line", "category": "revenue"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["x"]) == 12
    assert body["series"][0]["data"][0] > 0  # revenue of month 1


def test_scenario_endpoint_math(client, tokens):
    """What-if: +10% revenue / -5% opex must move net profit exactly as the bridge says."""
    ds = _datasets(client, tokens["analyst"])
    ledger_id = ds["Monthly Operating Ledger 2026"]["id"]

    resp = client.post(
        "/api/v1/financial/scenarios",
        headers=auth(tokens["analyst"]),
        json={"dataset_id": ledger_id, "pct": {"revenue": 10, "opex": -5}},
    )
    assert resp.status_code == 200
    body = resp.json()
    base_net = body["baseline"]["net_profit"]
    scen_net = body["scenario"]["net_profit"]
    # net profit is revenue-driven: +10% revenue raises gross and net by 10% of revenue
    assert body["scenario"]["revenue"] == round(body["baseline"]["revenue"] * 1.10, 2)
    # bridge contributions must sum to the total impact
    bridge_sum = round(sum(b["net_profit_effect"] for b in body["bridge"]), 2)
    assert bridge_sum == round(scen_net - base_net, 2)
    # scenario opex reduced by 5%
    assert body["scenario"]["opex"] == round(body["baseline"]["opex"] * 0.95, 2)


def test_scenario_requires_financial_dataset(client, tokens):
    ds = _datasets(client, tokens["analyst"])
    ledger_id = ds["Monthly Operating Ledger 2026"]["id"]
    # abs-only lever also works
    resp = client.post(
        "/api/v1/financial/scenarios",
        headers=auth(tokens["analyst"]),
        json={"dataset_id": ledger_id, "abs_delta": {"revenue": 5000}},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["scenario"]["revenue"] == round(body["baseline"]["revenue"] + 5000, 2)


def test_forecast_holt_method(client, tokens):
    ds = _datasets(client, tokens["analyst"])
    ledger_id = ds["Monthly Operating Ledger 2026"]["id"]
    resp = client.post(
        "/api/v1/financial/forecast",
        headers=auth(tokens["analyst"]),
        json={
            "dataset_id": ledger_id,
            "date_column": "period",
            "value_column": "actual",
            "category": "revenue",
            "periods": 6,
            "method": "holt",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["method"] == "holt"
    assert len(body["forecast"]) == 6
    # Holt on a rising series should keep rising (seed revenue grows monthly)
    assert body["forecast"][-1]["value"] > body["forecast"][0]["value"]


def test_kpis_dupont_ratios(client, tokens):
    """Balance-sheet dataset: ROE / ROA / debt ratios derived from equity+assets."""
    ds = _datasets(client, tokens["analyst"])
    position_id = ds["Financial Position Snapshot 2026"]["id"]
    resp = client.post(
        "/api/v1/financial/kpis",
        headers=auth(tokens["analyst"]),
        json={"dataset_ids": [position_id]},
    )
    assert resp.status_code == 200
    m = resp.json()["metrics"]
    # seed: assets 135,000 = current 75,000 + non-current 60,000; equity 75,000
    # but position dataset has no revenue rows: ratios use net_profit from rows sum
    assert m.get("working_capital") is not None
    assert m.get("debt_to_assets") == round(60000 / 135000, 2)


def test_what_if_analysis_path(client, tokens):
    ds = _datasets(client, tokens["analyst"])
    ledger_id = ds["Monthly Operating Ledger 2026"]["id"]
    resp = client.post(
        "/api/v1/analysis/runs",
        headers=auth(tokens["analyst"]),
        json={"path_type": "what_if", "dataset_id": ledger_id, "params": {"pct": {"opex": -10}}},
    )
    assert resp.status_code == 201
    body = resp.json()
    statuses = [s["status"] for s in body["steps"]]
    assert statuses == ["done", "done", "done"]
    assert body["result"]["scenario"]["scenario"]["opex"] == round(
        body["result"]["scenario"]["baseline"]["opex"] * 0.9, 2
    )
