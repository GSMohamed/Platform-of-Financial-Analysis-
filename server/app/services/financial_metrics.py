"""Financial KPI engine: computes income, profitability, liquidity and runway metrics
from ledger-style rows (period/item/category/actual) or from explicit column mappings."""

# Canonical category vocabulary (normalized: lowercase, spaces -> underscore)
CATEGORY_MAP: dict[str, str] = {
    "revenue": "revenue", "sales": "revenue", "revenues": "revenue",
    "cogs": "cogs", "cost_of_sales": "cogs", "cost_of_goods_sold": "cogs",
    "opex": "opex", "operating_expense": "opex", "operating_expenses": "opex",
    "sga": "opex", "salaries": "opex", "rent": "opex", "marketing": "opex",
    "software": "opex", "utilities": "opex", "admin": "opex",
    "other_income": "other_income", "interest_income": "other_income",
    "tax": "tax", "taxes": "tax", "income_tax": "tax",
    "cash": "cash", "cash_and_equivalents": "cash", "cash_equivalents": "cash",
    "inventory": "inventory",
    "receivables": "current_asset", "current_asset": "current_asset", "current_assets": "current_asset",
    "asset": "non_current_asset", "assets": "non_current_asset",
    "non_current_asset": "non_current_asset", "fixed_asset": "non_current_asset", "ppe": "non_current_asset",
    "payables": "current_liability", "current_liability": "current_liability", "current_liabilities": "current_liability",
    "liability": "non_current_liability", "liabilities": "non_current_liability",
    "non_current_liability": "non_current_liability", "long_term_debt": "non_current_liability", "loan": "non_current_liability",
    "equity": "equity", "shareholders_equity": "equity", "owner_equity": "equity", "retained_earnings": "equity",
    "cash_inflow_operating": "cf_operating_in", "cash_outflow_operating": "cf_operating_out",
    "cash_inflow_investing": "cf_investing_in", "cash_outflow_investing": "cf_outflow_investing_out",
    "cash_inflow_financing": "cf_financing_in", "cash_outflow_financing": "cf_financing_out",
}

# Fix the investing-outflow key (kept explicit for clarity):
CATEGORY_MAP["cash_outflow_investing"] = "cf_investing_out"

EXPENSE_CATEGORIES = {"cogs", "opex", "tax", "cf_operating_out", "cf_investing_out", "cf_financing_out"}
REVENUE_CATEGORIES = {"revenue", "other_income", "cf_operating_in", "cf_investing_in", "cf_financing_in"}

AMOUNT_CANDIDATES = ("actual", "amount", "value")
CATEGORY_CANDIDATES = ("category", "type")


def normalize_category(value: str) -> str:
    key = str(value).strip().lower().replace(" ", "_").replace("-", "_")
    return CATEGORY_MAP.get(key, key)


def _to_float(v) -> float | None:
    try:
        f = float(v)
        return f if f == f else None  # NaN check
    except (TypeError, ValueError):
        return None


def _find_column(rows: list[dict], candidates: tuple[str, ...]) -> str | None:
    if not rows:
        return None
    keys = set(rows[0].keys())
    for c in candidates:
        if c in keys:
            return c
    return None


def category_sums(rows: list[dict]) -> dict[str, float]:
    """Sum amounts per canonical category. Returns {} when rows are not ledger-style."""
    amount_col = _find_column(rows, AMOUNT_CANDIDATES)
    category_col = _find_column(rows, CATEGORY_CANDIDATES)
    if not amount_col or not category_col:
        return {}
    sums: dict[str, float] = {}
    for row in rows:
        cat = normalize_category(row.get(category_col) or "")
        amount = _to_float(row.get(amount_col))
        if cat and amount is not None:
            sums[cat] = sums.get(cat, 0.0) + amount
    return sums


def compute_kpis(rows: list[dict], mapping: dict[str, str] | None = None) -> tuple[dict, str]:
    """Return (metrics, source). source is 'mapping' when an explicit column mapping is used.

    When non_current_asset / equity sums are present (balance-sheet dataset), the
    DuPont block (ROA, ROE, equity multiplier) and working capital / debt ratios
    are derived in addition to the standard P&L metrics."""
    def r2(x) -> float | None:
        return round(x, 2) if x is not None else None

    if mapping:
        keys = set(rows[0].keys()) if rows else set()
        mapped: dict[str, float] = {}
        for metric, column in mapping.items():
            if column in keys:
                total = 0.0
                for row in rows:
                    v = _to_float(row.get(column))
                    if v is not None:
                        total += v
                mapped[metric] = total
        revenue = mapped.get("revenue")
        cogs = mapped.get("cogs")
        opex = mapped.get("opex") or mapped.get("expenses")
        other_income = mapped.get("other_income", 0.0)
        taxes = mapped.get("tax", 0.0)
        return _derive_metrics(
            revenue=revenue, cogs=cogs, opex=opex, other_income=other_income, taxes=taxes,
            cash=mapped.get("cash"), current_assets=mapped.get("current_assets"),
            inventory=mapped.get("inventory", 0.0), current_liabilities=mapped.get("current_liabilities"),
            investment=mapped.get("investment"),
        ), "mapping"

    sums = category_sums(rows)
    if not sums:
        return {m: None for m in _METRIC_KEYS}, "category"

    current_assets = sums.get("cash", 0.0) + sums.get("inventory", 0.0) + sums.get("current_asset", 0.0)
    metrics = _derive_metrics(
        revenue=sums.get("revenue"), cogs=sums.get("cogs"), opex=sums.get("opex"),
        other_income=sums.get("other_income", 0.0), taxes=sums.get("tax", 0.0),
        cash=sums.get("cash"), current_assets=current_assets if current_assets else None,
        inventory=sums.get("inventory", 0.0),
        current_liabilities=sums.get("current_liability"),
        investment=sums.get("cash", 0.0) + sums.get("inventory", 0.0) + sums.get("current_asset", 0.0) + sums.get("non_current_asset", 0.0),
    )

    # --- Balance-sheet aware ratios (DuPont + working capital + debt) ---
    assets = current_assets + sums.get("non_current_asset", 0.0)
    equity = sums.get("equity", 0.0)
    non_current_liability = sums.get("non_current_liability", 0.0)
    if metrics.get("revenue") and assets:
        metrics["asset_turnover"] = round(metrics["revenue"] / assets, 2)
    if metrics.get("net_profit") is not None and assets:
        metrics["roa_pct"] = round(metrics["net_profit"] / assets * 100, 2)
    if metrics.get("net_profit") is not None and equity:
        metrics["roe_pct"] = round(metrics["net_profit"] / equity * 100, 2)
        if metrics.get("net_margin_pct") is not None and metrics.get("asset_turnover"):
            # DuPont: ROE = net margin * asset turnover * equity multiplier
            equity_multiplier = assets / equity if equity else None
            if equity_multiplier:
                metrics["equity_multiplier"] = round(equity_multiplier, 2)
    total_liabilities = sums.get("current_liability", 0.0) + non_current_liability
    if total_liabilities and (total_liabilities + equity):
        metrics["debt_to_assets"] = round(total_liabilities / (total_liabilities + equity), 2)
    if current_assets and sums.get("current_liability"):
        working_capital = current_assets - sums.get("current_liability", 0.0)
        metrics["working_capital"] = round(working_capital, 2)
    return metrics, "category"


_METRIC_KEYS = (
    "revenue", "cogs", "opex", "other_income", "taxes", "total_expenses",
    "gross_profit", "operating_profit", "net_profit",
    "gross_margin_pct", "operating_margin_pct", "net_margin_pct", "roi_pct",
    "current_ratio", "quick_ratio", "cash_runway_months",
    "asset_turnover", "roa_pct", "roe_pct", "equity_multiplier",
    "debt_to_assets", "working_capital",
)


def _derive_metrics(*, revenue, cogs, opex, other_income, taxes, cash, current_assets,
                   inventory, current_liabilities, investment=None) -> dict:
    def r2(x):
        return round(x, 2) if x is not None else None

    revenue = revenue if revenue is not None else 0.0
    cogs = cogs if cogs is not None else 0.0
    opex = opex if opex is not None else 0.0
    other_income = other_income or 0.0
    taxes = taxes or 0.0

    gross_profit = revenue - cogs
    operating_profit = gross_profit - opex
    net_profit = operating_profit + other_income - taxes
    total_expenses = cogs + opex + taxes

    def pct(numerator, denominator) -> float | None:
        if denominator:
            return round(numerator / denominator * 100, 2)
        return None

    investment_base = investment if investment else total_expenses
    roi_pct = pct(net_profit, investment_base)

    current_ratio = quick_ratio = None
    if current_assets and current_liabilities:
        current_ratio = round(current_assets / current_liabilities, 2)
        quick_assets = current_assets - (inventory or 0.0)
        quick_ratio = round(quick_assets / current_liabilities, 2) if current_liabilities else None

    cash_runway = None
    if cash is not None and opex:
        monthly_burn = opex / 12.0
        if monthly_burn > 0:
            cash_runway = round(cash / monthly_burn, 1)

    return {
        "revenue": r2(revenue),
        "cogs": r2(cogs),
        "opex": r2(opex),
        "other_income": r2(other_income),
        "taxes": r2(taxes),
        "total_expenses": r2(total_expenses),
        "gross_profit": r2(gross_profit),
        "operating_profit": r2(operating_profit),
        "net_profit": r2(net_profit),
        "gross_margin_pct": pct(gross_profit, revenue),
        "operating_margin_pct": pct(operating_profit, revenue),
        "net_margin_pct": pct(net_profit, revenue),
        "roi_pct": roi_pct,
        "current_ratio": current_ratio,
        "quick_ratio": quick_ratio,
        "cash_runway_months": cash_runway,
    }
