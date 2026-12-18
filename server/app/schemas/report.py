from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class Section(BaseModel):
    heading: str
    body: str = ""
    kpis: dict[str, Any] = {}
    chart_ids: list[int] = []
    table: list[dict[str, Any]] = []


class ReportIn(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    sections: list[Section] = Field(min_length=1)


class ReportOut(BaseModel):
    id: int
    title: str
    sections: list[Section]
    owner_id: int
    created_at: datetime
    updated_at: datetime
