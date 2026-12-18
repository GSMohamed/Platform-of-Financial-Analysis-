from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class ColumnMeta(BaseModel):
    name: str
    dtype: str


class DatasetOut(BaseModel):
    id: int
    name: str
    description: str
    filename: str
    columns_meta: list[ColumnMeta]
    row_count: int
    status: str
    owner_id: int
    created_at: datetime
    updated_at: datetime


class DatasetDetail(DatasetOut):
    rows: list[dict[str, Any]]


class RowsUpdate(BaseModel):
    rows: list[dict[str, Any]]


class CleaningAction(BaseModel):
    rule: str
    column: str | None = None
    affected: int
    detail: str


class CleaningReport(BaseModel):
    rows_before: int
    rows_after: int
    nulls_before: int
    nulls_after: int
    actions: list[CleaningAction]


class TopValue(BaseModel):
    value: Any
    count: int


class ColumnStat(BaseModel):
    name: str
    dtype: str
    nulls: int
    unique: int
    min: float | None = None
    max: float | None = None
    mean: float | None = None
    median: float | None = None
    std: float | None = None
    top_values: list[TopValue] = []


class ProfileReport(BaseModel):
    rows: int
    columns: int
    stats: list[ColumnStat]
