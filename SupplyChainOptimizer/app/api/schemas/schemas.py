
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class OptimizationCreateRequest(BaseModel):
    run_name: str = Field(min_length=1, max_length=100)

    optimization_type: Literal[
        "deterministic",
        "stochastic",
        "recovery"
    ]


class OptimizationRunResponse(BaseModel):
    id: int
    run_name: str
    optimization_type: str
    status: str
    created_at: datetime
    completed_at: datetime | None
    error_message: str | None

    model_config = ConfigDict(from_attributes=True)


class OptimizationResultResponse(BaseModel):
    objective_value: float
    average_service_level: float | None
    average_shortage: float | None
    var_95: float | None
    cvar_95: float | None

    model_config = ConfigDict(from_attributes=True)


class OptimizationDetailResponse(OptimizationRunResponse):
    result: OptimizationResultResponse | None = None


class ScenarioResponse(BaseModel):
    scenario_number: int
    total_cost: float
    service_level: float
    shortage_quantity: float

    model_config = ConfigDict(from_attributes=True)


class ScenarioPageResponse(BaseModel):
    total: int
    offset: int
    limit: int
    items: list[ScenarioResponse]


class OptimizationRunPageResponse(BaseModel):
    total: int
    offset: int
    limit: int
    items: list[OptimizationRunResponse]