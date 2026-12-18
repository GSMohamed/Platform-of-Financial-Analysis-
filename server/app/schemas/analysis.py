from datetime import datetime
from typing import Literal

from pydantic import BaseModel

PathType = Literal["data_lab", "financial_statements", "budget_variance", "forecast", "what_if"]


class RunAnalysisRequest(BaseModel):
    path_type: PathType
    dataset_id: int
    params: dict = {}


class StepOut(BaseModel):
    step: str
    status: str  # done | error
    summary: str
    output: dict | None = None


class AnalysisRunOut(BaseModel):
    id: int
    path_type: str
    dataset_id: int
    params: dict
    steps: list[StepOut]
    result: dict
    status: str
    created_at: datetime


class PathDefinition(BaseModel):
    key: str
    label: str
    description: str
    steps: list[str]
