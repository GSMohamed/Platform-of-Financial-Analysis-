"""Guided analysis paths: definitions + synchronous execution engine.

Paths (مسارات التحليل):
  1. data_lab            — Ingest -> Clean -> Profile -> Chart suggestions
  2. financial_statements— KPIs -> Income statement -> Balance sheet -> Cash flow
  3. budget_variance     — Validate -> Variance analysis (budget vs actual)
  4. forecast            — Validate -> Forecast (linear / moving average)
"""

import pandas as pd

from app.schemas.analysis import PathDefinition
from app.services import cleaning as cleaning_svc
from app.services import financial_metrics as kpi_svc
from app.services import forecasting as forecast_svc
from app.services import profiling as profile_svc
from app.services import scenarios as scenario_svc
from app.services import statements as stmt_svc
from app.services import variance as variance_svc

PATH_DEFINITIONS: list[PathDefinition] = [
    PathDefinition(
        key="data_lab",
        label="Data Lab — Ingest, Clean & Profile",
        description="Upload a dataset, run the automatic cleaning pipeline, get per-column statistics and suggested charts.",
        steps=["Ingest dataset", "Auto-clean (rules + decision log)", "Profile columns", "Suggest charts"],
    ),
    PathDefinition(
        key="financial_statements",
        label="Financial Statements & KPIs",
        description="Compute profitability KPIs plus the three statements: income statement, balance sheet, cash flow.",
        steps=["Validate financial columns", "Compute KPIs", "Build statements"],
    ),
    PathDefinition(
        key="budget_variance",
        label="Budget vs Actual — Variance Analysis",
        description="Compare budget to actual per line item, with favorable/unfavorable classification.",
        steps=["Validate budget & actual columns", "Compute variances", "Rank by impact"],
    ),
    PathDefinition(
    key="forecast",
    label="Financial Forecast",
    description="Project a monthly financial series forward using a linear trend, Holt smoothing or moving average.",
    steps=["Validate date & value columns", "Aggregate monthly", "Forecast forward"],
),
PathDefinition(
    key="what_if",
    label="What-if Scenario Analysis",
    description="Recompute the P&L and KPI chain under percentage or absolute changes to revenue, cogs, opex and taxes, with a per-lever bridge.",
    steps=["Validate financial columns", "Apply assumptions", "Recompute P&L chain"],
),
]


def _rows_df(rows: list[dict]) -> pd.DataFrame:
    return pd.DataFrame(rows)


def run_path(path_type: str, rows: list[dict], params: dict) -> tuple[list[dict], dict]:
    """Execute a path on dataset rows. Returns (steps, result)."""
    steps: list[dict] = []

    def done(step: str, summary: str, output: dict | None = None) -> None:
        steps.append({"step": step, "status": "done", "summary": summary, "output": output or {}})

    if path_type == "data_lab":
        done("Ingest dataset", f"Loaded {len(rows)} rows")
        df, report = cleaning_svc.clean_dataframe(_rows_df(rows))
        done("Auto-clean", f"Applied {len(report['actions'])} rule(s); rows {report['rows_before']} -> {report['rows_after']}", report)
        profile = profile_svc.profile_dataframe(df)
        done("Profile columns", f"{profile['columns']} columns profiled", profile)
        numeric_cols = [s["name"] for s in profile["stats"] if s.get("mean") is not None]
        time_cols = [s["name"] for s in profile["stats"] if str(s["dtype"]).startswith("datetime") or str(s["name"]).lower() in ("period", "date", "month")]
        suggestions = []
        if time_cols and numeric_cols:
            suggestions.append({"type": "line", "x": time_cols[0], "y": numeric_cols[:3], "reason": "Trend over time"})
        if len(numeric_cols) >= 2:
            suggestions.append({"type": "scatter", "x": numeric_cols[0], "y": numeric_cols[1], "reason": "Relationship between two measures"})
        if numeric_cols:
            suggestions.append({"type": "bar", "x": time_cols[0] if time_cols else "index", "y": [numeric_cols[0]], "reason": "Compare a measure by category"})
        done("Suggest charts", f"{len(suggestions)} chart suggestion(s)", {"suggestions": suggestions})
        return steps, {"cleaning": report, "profile": profile, "chart_suggestions": suggestions}

    if path_type == "financial_statements":
        sums = kpi_svc.category_sums(rows)
        if not sums:
            step_err = {"step": "Validate financial columns", "status": "error",
                        "summary": "Dataset needs 'category' + 'actual/amount' columns (ledger format) or pass explicit mappings.",
                        "output": {}}
            return steps + [step_err], {}
        done("Validate financial columns", f"Detected {len(sums)} financial categories")
        metrics, source = kpi_svc.compute_kpis(rows, params.get("mapping") or None)
        done("Compute KPIs", f"{sum(1 for v in metrics.values() if v is not None)} metrics computed (source: {source})", metrics)
        statements = stmt_svc.build_statements(rows)
        done("Build statements", "Income statement, balance sheet, cash flow built", statements)
        return steps, {"kpis": metrics, "statements": statements}

    if path_type == "budget_variance":
        keys = set(rows[0].keys()) if rows else set()
        actual_col = next((c for c in ("actual", "amount", "value") if c in keys), None)
        budget_col = next((c for c in ("budget", "planned") if c in keys), None)
        if not actual_col or not budget_col:
            step_err = {"step": "Validate budget & actual columns", "status": "error",
                        "summary": "Dataset needs both 'actual' and 'budget' columns.", "output": {}}
            return steps + [step_err], {}
        done("Validate budget & actual columns", f"Using columns '{actual_col}' vs '{budget_col}'")
        keys = set(rows[0].keys())
        cat_col = params.get("category_column") or next((c for c in ("category", "type") if c in keys), None)
        variance = variance_svc.compute_variance(
            rows,
            item_column=params.get("item_column", "item"),
            period_column=params.get("period_column"),
            category_column=cat_col,
            actual_column=actual_col,
            budget_column=budget_col,
            group_by=params.get("group_by", "item"),
        )
        done("Compute variances", f"{variance['totals']['favorable']} favorable / {variance['totals']['unfavorable']} unfavorable", variance)
        done("Rank by impact", "Lines sorted by absolute variance", {"top": variance["rows"][:5]})
        return steps, {"variance": variance}

    if path_type == "forecast":
        date_column = params.get("date_column") or "period"
        value_column = params.get("value_column") or "actual"
        keys = set(rows[0].keys()) if rows else set()
        if date_column not in keys or value_column not in keys:
            step_err = {"step": "Validate date & value columns", "status": "error",
                        "summary": f"Columns '{date_column}' and '{value_column}' are required for forecasting.", "output": {}}
            return steps + [step_err], {}
        done("Validate date & value columns", f"Forecasting '{value_column}' by '{date_column}'")
        forecast = forecast_svc.compute_forecast(
            rows, date_column=date_column, value_column=value_column,
            periods=int(params.get("periods", 6)), method=params.get("method", "linear"),
            category=params.get("category"),
        )
        if not forecast:
            step_err = {"step": "Aggregate monthly", "status": "error",
                        "summary": "No parsable date/value pairs found for forecasting.", "output": {}}
            return steps + [step_err], {}
        done("Aggregate monthly", f"{len(forecast['history'])} monthly points", {"history": forecast["history"]})
        done("Forecast forward", f"Projected {forecast['next_periods']} periods ({forecast['method']})", forecast)
        return steps, {"forecast": forecast}

    if path_type == "what_if":
        pct = {k: float(v) for k, v in (params.get("pct") or {}).items()}
        abs_delta = {k: float(v) for k, v in (params.get("abs_delta") or {}).items()}
        sums = kpi_svc.category_sums(rows)
        if not sums:
            step_err = {"step": "Validate financial columns", "status": "error",
                        "summary": "Scenario analysis needs a ledger dataset ('category' + 'actual/amount').", "output": {}}
            return steps + [step_err], {}
        done("Validate financial columns", f"Baseline from {len(sums)} categories")
        scenario = scenario_svc.run_scenario(rows, pct, abs_delta)
        done("Apply assumptions", "Levers: " + (", ".join(scenario["assumptions"]["pct"].keys()) or "none"), scenario["assumptions"])
        done("Recompute P&L chain", f"Net profit {scenario['baseline']['net_profit']} -> {scenario['scenario']['net_profit']}",
             {"impact": scenario["impact"], "bridge": scenario["bridge"]})
        return steps, {"scenario": scenario}

    return [], {}
