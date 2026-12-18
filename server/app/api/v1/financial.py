from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import require_analyst, require_any_user
from app.core.errors import AppError
from app.db.session import get_db
from app.models import Dataset, Role, User
from app.schemas.financial import (
    ForecastRequest,
    ForecastResponse,
    KpiRequest,
    KpiResponse,
    ScenarioRequest,
    ScenarioResponse,
    StatementRequest,
    StatementResponse,
    VarianceRequest,
    VarianceResponse,
)
from app.services import forecasting as forecast_svc
from app.services import financial_metrics as kpi_svc
from app.services import scenarios as scenario_svc
from app.services import statements as stmt_svc
from app.services import variance as variance_svc

router = APIRouter(prefix="/financial", tags=["financial"])


def _dataset_rows(db: Session, dataset_id: int, user: User) -> list[dict]:
    ds = db.get(Dataset, dataset_id)
    if not ds:
        raise AppError(404, "dataset_not_found", "Dataset not found.")
    if user.role != Role.manager and ds.owner_id != user.id:
        raise AppError(403, "forbidden", "You can only use your own datasets.")
    if not ds.rows:
        raise AppError(400, "empty_dataset", "This dataset has no rows.")
    return ds.rows


@router.post("/kpis", response_model=KpiResponse)
def compute_kpis(body: KpiRequest, db: Session = Depends(get_db), user: User = Depends(require_any_user)):
    """Employees may compute KPIs on their OWN datasets (ownership enforced in _dataset_rows);
    analysts/managers on any dataset they can access."""
    all_rows: list[dict] = []
    for dataset_id in body.dataset_ids:
        all_rows.extend(_dataset_rows(db, dataset_id, user))
    metrics, source = kpi_svc.compute_kpis(all_rows, body.mapping or None)
    return KpiResponse(metrics=metrics, source=source)


@router.post("/statements", response_model=StatementResponse)
def build_statements(body: StatementRequest, db: Session = Depends(get_db), user: User = Depends(require_analyst)):
    rows = _dataset_rows(db, body.dataset_id, user)
    statements = stmt_svc.build_statements(rows)
    if not statements:
        raise AppError(
            400,
            "not_financial",
            "Dataset is not financial ledger format: it needs 'category' + 'actual/amount' columns, e.g. category values like revenue, cogs, opex, cash...",
        )
    return StatementResponse(
        income_statement=statements["income_statement"],
        balance_sheet=statements["balance_sheet"],
        cash_flow=statements["cash_flow"],
        balanced=statements.get("balanced"),
    )


@router.post("/variance", response_model=VarianceResponse)
def compute_variance(body: VarianceRequest, db: Session = Depends(get_db), user: User = Depends(require_analyst)):
    rows = _dataset_rows(db, body.dataset_id, user)
    keys = set(rows[0].keys())
    actual_column = next((c for c in (body.actual_column, "actual", "amount", "value") if c in keys), None)
    budget_column = next((c for c in (body.budget_column, "budget", "planned") if c in keys), None)
    category_column = body.category_column or next((c for c in ("category", "type") if c in keys), None)
    if not actual_column or not budget_column:
        raise AppError(400, "missing_columns", "Variance analysis needs both 'actual' and 'budget' columns.")

    out = variance_svc.compute_variance(
        rows,
        item_column=body.item_column,
        period_column=body.period_column,
        category_column=category_column,
        actual_column=actual_column,
        budget_column=budget_column,
        group_by=body.group_by,
    )
    return VarianceResponse(**out)


@router.post("/forecast", response_model=ForecastResponse)
def forecast(body: ForecastRequest, db: Session = Depends(get_db), user: User = Depends(require_analyst)):
    rows = _dataset_rows(db, body.dataset_id, user)
    out = forecast_svc.compute_forecast(
        rows,
        date_column=body.date_column,
        value_column=body.value_column,
        periods=body.periods,
        method=body.method,
        category=body.category,
    )
    if not out:
        raise AppError(400, "not_forecastable", f"Could not build a monthly series from '{body.date_column}' + '{body.value_column}'.")
    return ForecastResponse(**out)


@router.post("/scenarios", response_model=ScenarioResponse)
def run_whatif(body: ScenarioRequest, db: Session = Depends(get_db), user: User = Depends(require_analyst)):
    """What-if analysis: recompute KPIs under pct/abs changes to revenue, cogs,
    opex, other_income, tax. Returns baseline vs scenario + per-lever bridge."""
    rows = _dataset_rows(db, body.dataset_id, user)
    out = scenario_svc.run_scenario(rows, body.pct, body.abs_delta)
    if not out:
        raise AppError(
            400,
            "not_financial",
            "Dataset is not financial ledger format: it needs 'category' + 'actual/amount' columns.",
        )
    return ScenarioResponse(**out)
