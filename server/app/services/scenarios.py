"""What-if scenario engine: recompute the full P&L + KPI chain under
percentage or absolute adjustments to revenue / cogs / opex / other income / taxes.

Built on the same canonical category sums as the KPI engine, so a scenario is
always derived from the real baseline of the selected datasets (no invented data)."""

from app.services import financial_metrics as kpi_svc

ADJUSTABLE = ("revenue", "cogs", "opex", "other_income", "tax")


def _apply(pct: dict[str, float], abs_delta: dict[str, float], base: dict[str, float]) -> dict[str, float]:
    """Apply percentage and absolute deltas to a baseline dict of category sums."""
    out: dict[str, float] = {}
    for key, value in base.items():
        if key in pct or key in abs_delta:
            # percentage applies to the baseline value, absolute delta is added on top
            out[key] = value * (1.0 + (pct.get(key, 0.0) or 0.0) / 100.0) + (abs_delta.get(key, 0.0) or 0.0)
        else:
            out[key] = value
    return out


def _scenario_metrics(sums: dict[str, float]) -> dict[str, float | None]:
    """Run the KPI derivation on (adjusted) category sums."""
    current_assets = sums.get("cash", 0.0) + sums.get("inventory", 0.0) + sums.get("current_asset", 0.0)
    return kpi_svc._derive_metrics(
        revenue=sums.get("revenue"),
        cogs=sums.get("cogs"),
        opex=sums.get("opex"),
        other_income=sums.get("other_income", 0.0),
        taxes=sums.get("tax", 0.0),
        cash=sums.get("cash"),
        current_assets=current_assets if current_assets else None,
        inventory=sums.get("inventory", 0.0),
        current_liabilities=sums.get("current_liability"),
    )


def run_scenario(rows: list[dict], pct: dict[str, float], abs_delta: dict[str, float] | None = None) -> dict:
    """Compute baseline vs scenario metrics and the impact deltas.

    pct: {"revenue": 10, "opex": -5}  -> +10% revenue, -5% opex
    abs_delta: {"revenue": 5000}      -> +5,000 absolute on top of the pct change.
    """
    abs_delta = abs_delta or {}
    base_sums = kpi_svc.category_sums(rows)
    if not base_sums:
        return {}

    baseline = _scenario_metrics(base_sums)
    adjusted_sums = _apply({k: v for k, v in pct.items() if k in ADJUSTABLE},
                           {k: v for k, v in abs_delta.items() if k in ADJUSTABLE},
                           base_sums)
    scenario = _scenario_metrics(adjusted_sums)

    impact = {
        key: (round(scenario[key] - baseline[key], 2)
              if baseline.get(key) is not None and scenario.get(key) is not None else None)
        for key in baseline
    }

    # Bridge: the waterfall from baseline net profit to scenario net profit
    # per adjusted lever (contribution of each change in isolation).
    bridge = []
    for lever in ADJUSTABLE:
        if lever in pct or lever in abs_delta:
            solo = _apply({lever: pct.get(lever, 0.0)}, {lever: abs_delta.get(lever, 0.0)}, base_sums)
            solo_metrics = _scenario_metrics(solo)
            if solo_metrics.get("net_profit") is not None and baseline.get("net_profit") is not None:
                bridge.append({
                    "lever": lever,
                    "change_pct": pct.get(lever, 0.0),
                    "change_abs": abs_delta.get(lever, 0.0),
                    "net_profit_effect": round(solo_metrics["net_profit"] - baseline["net_profit"], 2),
                })

    return {
        "baseline": baseline,
        "scenario": scenario,
        "impact": impact,
        "bridge": bridge,
        "assumptions": {"pct": {k: v for k, v in pct.items() if k in ADJUSTABLE},
                          "abs": {k: v for k, v in abs_delta.items() if k in ADJUSTABLE}},
    }
