"""Budget-vs-Actual variance analysis with category-aware favorability."""

from app.services.financial_metrics import EXPENSE_CATEGORIES, REVENUE_CATEGORIES, normalize_category


def _to_float(v) -> float | None:
    try:
        f = float(v)
        return f if f == f else None
    except (TypeError, ValueError):
        return None


def compute_variance(
    rows: list[dict],
    item_column: str = "item",
    period_column: str | None = None,
    category_column: str | None = None,
    actual_column: str = "actual",
    budget_column: str = "budget",
    group_by: str = "item",
) -> dict:
    groups: dict[str, dict] = {}

    for row in rows:
        key_value = str(row.get(item_column if group_by == "item" else period_column) or "—")
        actual = _to_float(row.get(actual_column))
        budget = _to_float(row.get(budget_column))
        category = str(row.get(category_column) or "") if category_column else ""

        g = groups.setdefault(key_value, {"budget": 0.0, "actual": 0.0, "category": category, "n": 0})
        if actual is not None:
            g["actual"] += actual
        if budget is not None:
            g["budget"] += budget
        g["n"] += 1

    out_rows: list[dict] = []
    favorable = unfavorable = 0
    total_budget = total_actual = 0.0

    for key, g in groups.items():
        variance = g["actual"] - g["budget"]
        variance_pct = round(variance / g["budget"] * 100, 2) if g["budget"] else None
        canonical = normalize_category(g["category"])
        if canonical in EXPENSE_CATEGORIES:
            status = "favorable" if variance < 0 else ("unfavorable" if variance > 0 else "neutral")
        elif canonical in REVENUE_CATEGORIES:
            status = "favorable" if variance > 0 else ("unfavorable" if variance < 0 else "neutral")
        else:
            # Uncategorised line: assume budget control (spending) semantics by default.
            status = "neutral" if abs(variance) < 0.5 else ("unfavorable" if variance > 0 else "favorable")
        if status == "favorable":
            favorable += 1
        elif status == "unfavorable":
            unfavorable += 1
        total_budget += g["budget"]
        total_actual += g["actual"]
        out_rows.append(
            {
                "key": key,
                "category": g["category"] or None,
                "budget": round(g["budget"], 2),
                "actual": round(g["actual"], 2),
                "variance": round(variance, 2),
                "variance_pct": variance_pct,
                "status": status,
            }
        )

    out_rows.sort(key=lambda r: abs(r["variance"]), reverse=True)
    total_variance = total_actual - total_budget

    return {
        "rows": out_rows,
        "totals": {
            "budget": round(total_budget, 2),
            "actual": round(total_actual, 2),
            "variance": round(total_variance, 2),
            "variance_pct": round(total_variance / total_budget * 100, 2) if total_budget else None,
            "favorable": favorable,
            "unfavorable": unfavorable,
        },
    }
