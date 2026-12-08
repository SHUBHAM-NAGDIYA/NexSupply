
from typing import Generator
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.connection import SessionLocal
from app.db.models import (
    OptimizationRun,
    OptimizationResult,
    ScenarioResult,
)
from app.api.schemas.schemas import (
    OptimizationCreateRequest,
    OptimizationDetailResponse,
    OptimizationRunResponse,
    OptimizationRunPageResponse,
    ScenarioPageResponse,
)
from app.workers.launcher import launch_optimization_worker


router = APIRouter(
    prefix="/api/v1/optimizations",
    tags=["Optimizations"],
)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post(
    "",
    response_model=OptimizationRunResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
def create_optimization(
    request: OptimizationCreateRequest,
    db: Session = Depends(get_db),
):
    run_name = request.run_name.strip()

    if not run_name:
        raise HTTPException(
            status_code=422,
            detail="run_name cannot be blank.",
        )

    run = OptimizationRun(
        run_name=run_name,
        optimization_type=request.optimization_type,
        status="PENDING",
    )

    db.add(run)
    db.commit()
    db.refresh(run)

    try:
        launch_optimization_worker(run.id)

    except Exception as exc:
        run.status = "FAILED"
        run.completed_at = datetime.now()
        run.error_message = f"Worker launch failed: {str(exc)}"[:2000]
        db.commit()

        raise HTTPException(
            status_code=500,
            detail="Failed to launch optimization worker.",
        )

    return run


@router.get("", response_model=OptimizationRunPageResponse)
def get_optimization_runs(
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    total = db.scalar(
        select(func.count(OptimizationRun.id))
    ) or 0

    runs = db.scalars(
        select(OptimizationRun)
        .order_by(
            OptimizationRun.created_at.desc(),
            OptimizationRun.id.desc(),
        )
        .offset(offset)
        .limit(limit)
    ).all()

    return {
        "total": total,
        "offset": offset,
        "limit": limit,
        "items": runs,
    }


@router.get("/{run_id}", response_model=OptimizationDetailResponse)
def get_optimization(
    run_id: int,
    db: Session = Depends(get_db),
):
    run = db.get(OptimizationRun, run_id)

    if run is None:
        raise HTTPException(
            status_code=404,
            detail="Optimization run not found.",
        )

    result = db.scalar(
        select(OptimizationResult)
        .where(OptimizationResult.run_id == run_id)
        .order_by(OptimizationResult.id.desc())
        .limit(1)
    )

    return {
        "id": run.id,
        "run_name": run.run_name,
        "optimization_type": run.optimization_type,
        "status": run.status,
        "created_at": run.created_at,
        "completed_at": run.completed_at,
        "error_message": run.error_message,
        "result": result,
    }


@router.get("/{run_id}/scenarios", response_model=ScenarioPageResponse)
def get_optimization_scenarios(
    run_id: int,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    run = db.get(OptimizationRun, run_id)

    if run is None:
        raise HTTPException(
            status_code=404,
            detail="Optimization run not found.",
        )

    total = db.scalar(
        select(func.count(ScenarioResult.id))
        .where(ScenarioResult.run_id == run_id)
    ) or 0

    scenarios = db.scalars(
        select(ScenarioResult)
        .where(ScenarioResult.run_id == run_id)
        .order_by(ScenarioResult.scenario_number)
        .offset(offset)
        .limit(limit)
    ).all()

    return {
        "total": total,
        "offset": offset,
        "limit": limit,
        "items": scenarios,
    }
