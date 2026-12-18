"""Chart aggregation: turns dataset rows + chart config into ECharts-ready data."""

AGGREGATIONS = {
    "sum": lambda v: sum(v) if v else 0.0,
    "avg": lambda v: round(sum(v) / len(v), 4) if v else 0.0,
    "count": lambda v: len(v),
    "min": lambda v: min(v) if v else 0.0,
    "max": lambda v: max(v) if v else 0.0,
}

CATEGORY_COLUMNS = ("category", "type")


def _to_float(v) -> float | None:
    try:
        f = float(v)
        return f if f == f else None
    except (TypeError, ValueError):
        return None


def filter_by_category(rows: list[dict], category: str | None) -> list[dict]:
    """Filter ledger rows to a single category value (e.g. 'revenue')."""
    if not category:
        return rows
    cat_cols = [c for c in (rows[0].keys() if rows else []) if str(c).lower() in CATEGORY_COLUMNS]
    if not cat_cols:
        return rows
    col = cat_cols[0]
    wanted = str(category).strip().lower()
    return [r for r in rows if str(r.get(col) or "").strip().lower() == wanted]


def build_chart_data(
    rows: list[dict],
    x_column: str,
    y_columns: list[str],
    agg: str = "sum",
    chart_type: str = "bar",
    category: str | None = None,
) -> dict:
    rows = filter_by_category(rows, category)
    if not rows or not x_column:
        return {"x": [], "series": [], "pie": []}

    agg_fn = AGGREGATIONS.get(agg, AGGREGATIONS["sum"])

    # Preserve first-seen order of x values
    x_labels: list[str] = []
    seen: set[str] = set()
    for row in rows:
        label = str(row.get(x_column) if row.get(x_column) is not None else "—")
        if label not in seen:
            seen.add(label)
            x_labels.append(label)

    if chart_type == "pie":
        y_col = y_columns[0] if y_columns else next(iter(rows[0].keys()))
        buckets: dict[str, list[float]] = {}
        for row in rows:
            label = str(row.get(x_column) or "—")
            v = _to_float(row.get(y_col))
            if v is not None:
                buckets.setdefault(label, []).append(v)
        pie = [{"name": k, "value": round(agg_fn(v), 4)} for k, v in buckets.items()]
        pie.sort(key=lambda p: p["value"], reverse=True)
        return {"x": [p["name"] for p in pie], "series": [], "pie": pie}

    if chart_type == "scatter":
        ys = y_columns[:2] or []
        if len(ys) < 2:
            return {"x": [], "series": [], "pie": []}
        data = []
        for row in rows:
            xv = _to_float(row.get(ys[0]))
            yv = _to_float(row.get(ys[1]))
            if xv is not None and yv is not None:
                data.append([xv, yv])
        return {"x": [], "series": [{"name": f"{ys[1]} vs {ys[0]}", "type": "scatter", "data": data}], "pie": []}

    series: list[dict] = []
    for y_col in y_columns:
        grouped: dict[str, list[float]] = {label: [] for label in x_labels}
        for row in rows:
            label = str(row.get(x_column) if row.get(x_column) is not None else "—")
            v = _to_float(row.get(y_col))
            if v is not None:
                grouped.setdefault(label, []).append(v)
        series.append({"name": y_col, "type": chart_type, "data": [round(agg_fn(grouped[label]), 4) for label in x_labels]})

    return {"x": x_labels, "series": series, "pie": []}
