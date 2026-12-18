from typing import Literal

from pydantic import BaseModel, Field


class KpiRequest(BaseModel):
    dataset_ids: list[int] = Field(min_length=1)
    mapping: dict[str, str] = {}  # optional explicit mapping: {"revenue": "column_name", ...}


class KpiResponse(BaseModel):
    metrics: dict[str, float | None]
    source: str  # "category" | "mapping"


class StatementRequest(BaseModel):
    dataset_id: int


class StatementResponse(BaseModel):
    income_statement: dict
    balance_sheet: dict
    cash_flow: dict
    balanced: bool | None = None


class VarianceRequest(BaseModel):
    dataset_id: int
    item_column: str = "item"
    period_column: str | None = None
    category_column: str | None = None
    actual_column: str = "actual"
    budget_column: str = "budget"
    group_by: Literal["item", "period"] = "item"


class VarianceRowOut(BaseModel):
    key: str
    category: str | None = None
    budget: float
    actual: float
    variance: float
    variance_pct: float | None = None
    status: str  # favorable | unfavorable | neutral


class VarianceResponse(BaseModel):
    rows: list[VarianceRowOut]
    totals: dict


class ForecastRequest(BaseModel):
    dataset_id: int
    date_column: str
    value_column: str
    category: str | None = None  # optional category filter (e.g. "revenue")
    periods: int = Field(default=6, ge=1, le=24)
    method: Literal["linear", "holt", "moving_average"] = "linear"


class ForecastResponse(BaseModel):
    history: list[dict]
    forecast: list[dict]
    method: str
    next_periods: int


class ScenarioRequest(BaseModel):
    dataset_id: int
    # percentage changes per lever, e.g. {"revenue": 10, "opex": -5}
    pct: dict[str, float] = Field(default_factory=dict)
    # absolute changes per lever, e.g. {"revenue": 5000}
    abs_delta: dict[str, float] = Field(default_factory=dict)


class ScenarioResponse(BaseModel):
    baseline: dict
    scenario: dict
    impact: dict
    bridge: list[dict]
    assumptions: dict
