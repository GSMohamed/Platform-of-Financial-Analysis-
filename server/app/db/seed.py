"""Demo seed: three users (one per role) + realistic financial datasets + charts + a report.

Demo credentials:
  manager@demo.com  / Demo@1234  (Manager)
  analyst@demo.com  / Demo@1234  (Data Analyst)
  employee@demo.com / Demo@1234  (Employee)
"""

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models import Chart, Dataset, Report, Role, User


def _monthly_ledger_rows() -> list[dict]:
    """12 months of P&L + cash-flow flows (revenue, cogs, opex, taxes, cf categories)."""
    rows: list[dict] = []
    for m in range(1, 13):
        period = f"2026-{m:02d}"
        product_sales_actual = 90000 + 4000 * m + (700 if m % 3 == 0 else 0)
        product_sales_budget = 88000 + 3800 * m
        service_revenue_actual = 30000 + 1500 * m
        service_revenue_budget = 30000 + 1400 * m
        cogs_actual = 38000 + 1500 * m
        cogs_budget = 37000 + 1400 * m
        marketing_actual = 7500 + 250 * m + (2200 if m in (6, 11) else 0)
        marketing_budget = 7500 + 250 * m

        rows += [
            {"period": period, "item": "Product Sales", "category": "revenue", "actual": product_sales_actual, "budget": product_sales_budget},
            {"period": period, "item": "Service Revenue", "category": "revenue", "actual": service_revenue_actual, "budget": service_revenue_budget},
            {"period": period, "item": "COGS", "category": "cogs", "actual": cogs_actual, "budget": cogs_budget},
            {"period": period, "item": "Salaries", "category": "opex", "actual": 18000, "budget": 17500},
            {"period": period, "item": "Marketing", "category": "opex", "actual": marketing_actual, "budget": marketing_budget},
            {"period": period, "item": "Rent", "category": "opex", "actual": 5000, "budget": 5000},
            {"period": period, "item": "Software", "category": "opex", "actual": 1200, "budget": 1000},
            {"period": period, "item": "Interest Income", "category": "other_income", "actual": 420, "budget": 400},
            {"period": period, "item": "Income Tax", "category": "tax", "actual": 2600 + 90 * m, "budget": 2500 + 90 * m},
            # --- Cash flow (monthly flows) ---
            {"period": period, "item": "Customer Collections", "category": "cash_inflow_operating", "actual": int((product_sales_actual + service_revenue_actual) * 0.94), "budget": product_sales_budget + service_revenue_budget},
            {"period": period, "item": "Supplier & Payroll Payments", "category": "cash_outflow_operating", "actual": int((cogs_actual + 18000 + 5000 + 1200) * 1.01), "budget": cogs_budget + 18000 + 5000 + 1000},
            {"period": period, "item": "Capex", "category": "cash_outflow_investing", "actual": 2000, "budget": 2500},
            {"period": period, "item": "Loan Repayment", "category": "cash_outflow_financing", "actual": 810, "budget": 810},
            {"period": period, "item": "Owner Injection", "category": "cash_inflow_financing", "actual": 5000 if m in (1, 7) else 0, "budget": 5000 if m in (1, 7) else 0},
        ]
    return rows


def _financial_position_rows() -> list[dict]:
    """Annual snapshot (stock values) — balances by construction:
    assets 135,000 = liabilities 60,000 + equity 75,000."""
    return [
        {"period": "2026", "item": "Cash & Bank", "category": "cash", "actual": 45000, "budget": 50000},
        {"period": "2026", "item": "Inventory", "category": "inventory", "actual": 12000, "budget": 12000},
        {"period": "2026", "item": "Accounts Receivable", "category": "current_asset", "actual": 18000, "budget": 15000},
        {"period": "2026", "item": "Equipment & Fixtures", "category": "non_current_asset", "actual": 60000, "budget": 60000},
        {"period": "2026", "item": "Accounts Payable", "category": "current_liability", "actual": 11000, "budget": 12000},
        {"period": "2026", "item": "Long-Term Loan", "category": "non_current_liability", "actual": 49000, "budget": 50000},
        {"period": "2026", "item": "Shareholders Equity", "category": "equity", "actual": 75000, "budget": 75000},
    ]


def _employee_dataset_rows() -> list[dict]:
    """A small daily-entry dataset owned by the demo employee."""
    rows = []
    for d in range(1, 11):
        date = f"2026-12-{d:02d}"
        rows.append({"period": date, "item": "Counter Sales", "category": "revenue", "actual": 1200 + 35 * d, "budget": 1300})
        if d % 2 == 0:
            rows.append({"period": date, "item": "Supplier Purchase", "category": "cogs", "actual": 610, "budget": 600})
    return rows


LEDGER_COLUMNS = [
    {"name": "period", "dtype": "object"},
    {"name": "item", "dtype": "object"},
    {"name": "category", "dtype": "object"},
    {"name": "actual", "dtype": "int64"},
    {"name": "budget", "dtype": "int64"},
]


def seed_if_empty(db: Session) -> bool:
    if db.query(User).count() > 0:
        return False

    manager = User(email="manager@demo.com", full_name="Mahmoud Ali (Manager)", hashed_password=hash_password("Demo@1234"), role=Role.manager)
    analyst = User(email="analyst@demo.com", full_name="Sara Hassan (Data Analyst)", hashed_password=hash_password("Demo@1234"), role=Role.analyst)
    employee = User(email="employee@demo.com", full_name="Omar Khaled (Employee)", hashed_password=hash_password("Demo@1234"), role=Role.employee)
    db.add_all([manager, analyst, employee])
    db.commit()

    ledger = Dataset(
        name="Monthly Operating Ledger 2026",
        description="P&L and cash-flow lines per month (revenue, cogs, opex, taxes, collections, payments, capex).",
        filename="monthly_ledger_2026.csv",
        columns_meta=LEDGER_COLUMNS,
        rows=_monthly_ledger_rows(),
        owner_id=analyst.id,
        status="cleaned",
    )
    position = Dataset(
        name="Financial Position Snapshot 2026",
        description="Balance-sheet snapshot: assets vs liabilities + equity (balances by construction).",
        filename="position_2026.csv",
        columns_meta=LEDGER_COLUMNS,
        rows=_financial_position_rows(),
        owner_id=analyst.id,
        status="cleaned",
    )
    store = Dataset(
        name="Store Daily Entries (Dec)",
        description="Daily entries captured by the front-desk employee.",
        filename="store_entries.csv",
        columns_meta=LEDGER_COLUMNS,
        rows=_employee_dataset_rows(),
        owner_id=employee.id,
        status="raw",
    )
    db.add_all([ledger, position, store])
    db.commit()

    charts = [
        Chart(title="Monthly Revenue Trend", type="line", dataset_id=ledger.id, x_column="period", y_columns=["actual"], agg="sum", category="revenue", owner_id=analyst.id, options={"legend": True, "smooth": True}),
        Chart(title="Opex Breakdown by Item", type="pie", dataset_id=ledger.id, x_column="item", y_columns=["actual"], agg="sum", category="opex", owner_id=analyst.id, options={"legend": True}),
        Chart(title="Budget vs Actual — Revenue", type="bar", dataset_id=ledger.id, x_column="period", y_columns=["actual", "budget"], agg="sum", category="revenue", owner_id=analyst.id, options={"legend": True}),
    ]
    db.add_all(charts)
    db.commit()

    report = Report(
        title="Financial Summary — FY2026",
        owner_id=analyst.id,
        sections=[
            {
                "heading": "Overview",
                "body": "Twelve months of operations. Revenue shows a steady upward trend; watch the Marketing overruns in June and November.",
                "kpis": {},
                "chart_ids": [charts[0].id],
                "table": [],
            },
            {
                "heading": "Position",
                "body": "The balance sheet balances: assets 135,000 vs liabilities + equity 135,000. Liquidity is strong (current ratio above 3).",
                "kpis": {},
                "chart_ids": [],
                "table": [],
            },
        ],
    )
    db.add(report)
    db.commit()
    return True
