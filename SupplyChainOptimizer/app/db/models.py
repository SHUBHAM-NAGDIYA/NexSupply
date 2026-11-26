
from datetime import datetime

from sqlalchemy import (
    DateTime,
    Float,
    ForeignKey,
    Integer,
    Sequence,
    String,
    Text,
    func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class OptimizationRun(Base):
    __tablename__ = "optimization_runs"

    id: Mapped[int] = mapped_column(
    Integer,
    Sequence("optimization_runs_seq"),
    primary_key=True
    )
    run_name: Mapped[str] = mapped_column(String(100), nullable=False)
    optimization_type: Mapped[str] = mapped_column(String(30), nullable=False)

    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="PENDING"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.current_timestamp()
    )

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime, nullable=True
    )

    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    results: Mapped[list["OptimizationResult"]] = relationship(
        back_populates="run", cascade="all, delete-orphan"
    )


class OptimizationResult(Base):
    __tablename__ = "optimization_results"

    id: Mapped[int] = mapped_column(
        Integer,
        Sequence("optimization_results_seq"),
        primary_key=True
    )
    run_id: Mapped[int] = mapped_column(
        ForeignKey("optimization_runs.id"), nullable=False
    )

    objective_value: Mapped[float] = mapped_column(Float, nullable=False)
    average_service_level: Mapped[float] = mapped_column(Float, nullable=True)
    average_shortage: Mapped[float] = mapped_column(Float, nullable=True)
    var_95: Mapped[float] = mapped_column(Float, nullable=True)
    cvar_95: Mapped[float] = mapped_column(Float, nullable=True)

    run: Mapped["OptimizationRun"] = relationship(
        back_populates="results"
    )


class ScenarioResult(Base):
    __tablename__ = "scenario_results"

    id: Mapped[int] = mapped_column(
        Integer,
        Sequence("scenario_results_seq"),
        primary_key=True
    )

    run_id: Mapped[int] = mapped_column(
        ForeignKey("optimization_runs.id"), nullable=False
    )

    scenario_number: Mapped[int] = mapped_column(Integer, nullable=False)
    total_cost: Mapped[float] = mapped_column(Float, nullable=False)
    service_level: Mapped[float] = mapped_column(Float, nullable=False)
    shortage_quantity: Mapped[float] = mapped_column(Float, nullable=False)
