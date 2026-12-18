from datetime import datetime
from typing import Literal

from pydantic import BaseModel


ChartType = Literal["line", "bar", "area", "pie", "scatter"]
AggFn = Literal["sum", "avg", "count", "min", "max"]


class ChartConfigIn(BaseModel):
    title: str
    type: ChartType = "bar"
    dataset_id: int | None = None
    x_column: str = ""
    y_columns: list[str] = []
    agg: AggFn = "sum"
    category: str = ""  # optional category filter (e.g. "revenue")
    colors: list[str] = []
    options: dict = {}


class ChartOut(BaseModel):
    id: int
    title: str
    type: str
    dataset_id: int | None
    x_column: str
    y_columns: list[str]
    agg: str
    category: str
    colors: list[str]
    options: dict
    owner_id: int
    created_at: datetime
    updated_at: datetime


class ChartPreviewIn(BaseModel):
    """Live-preview aggregation payload (no persistence)."""

    dataset_id: int
    x_column: str
    y_columns: list[str] = []
    agg: AggFn = "sum"
    type: ChartType = "bar"
    category: str = ""


class ChartDataOut(BaseModel):
    """Aggregated, ECharts-ready data for a saved chart."""

    x: list
    series: list[dict]  # [{name, type, data}]
    pie: list[dict]  # [{name, value}]
