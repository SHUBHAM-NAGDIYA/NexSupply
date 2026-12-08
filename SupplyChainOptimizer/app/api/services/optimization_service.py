
from datetime import datetime
from threading import Lock

import numpy as np
import pyomo.environ as pyo

from app.db.connection import SessionLocal
from app.db.models import (
    OptimizationRun,
    OptimizationResult,
    ScenarioResult,
)

from optimization import deterministic, stochastic, recovery


SOLVER_LOCK = Lock()

def calculate_var_cvar(costs, confidence=0.95):
    """Calculate VaR and CVaR using the empirical scenario cost distribution."""

    costs = np.asarray(costs, dtype=float)

    if costs.size == 0:
        return None, None

    var = float(np.quantile(costs, confidence))

    # Empirical upper-tail CVaR.
    tail_count = max(
    1,
    int(np.ceil((1 - confidence) * len(costs) - 1e-12))
    )
    cvar = float(np.sort(costs)[-tail_count:].mean())

    return var, cvar


def execute_optimization(run_id: int):
    """Execute an optimization job and persist results in Oracle."""

    db = SessionLocal()

    try:
        run = db.get(OptimizationRun, run_id)

        if run is None:
            raise ValueError(f"Optimization run {run_id} not found.")

        if run.status == "RUNNING":
            raise RuntimeError(f"Optimization run {run_id} is already running.")

        run.status = "RUNNING"
        run.completed_at = None
        run.error_message = None
        db.commit()

        optimization_type = run.optimization_type

        objective = None
        average_service = None
        average_shortage = None
        var_95 = None
        cvar_95 = None
        scenario_records = []

        # -----------------------------------------
        # DETERMINISTIC OPTIMIZATION
        # -----------------------------------------
        if optimization_type == "deterministic":

            data = deterministic.load_data()
            model = deterministic.build_model(data)

            with SOLVER_LOCK:
                results = deterministic.solve_model(model)

            if results.solver.termination_condition != pyo.TerminationCondition.optimal:
                raise RuntimeError("Deterministic optimization did not reach optimality.")

            objective = float(pyo.value(model.total_cost))

            # Exact demand satisfaction is enforced by the model.
            total_demand = sum(float(pyo.value(model.demand[r])) for r in model.R)

            average_service = 100.0
            average_shortage = 0.0

            scenario_records.append({
                "scenario_number": 0,
                "total_cost": objective,
                "service_level": average_service,
                "shortage_quantity": average_shortage,
            })

        # -----------------------------------------
        # STOCHASTIC OPTIMIZATION
        # -----------------------------------------
        elif optimization_type == "stochastic":

            raw_data = stochastic.load_data()
            data = stochastic.prepare_data(raw_data)

            model = stochastic.build_model(data)
            with SOLVER_LOCK:
                    results = stochastic.solve_model(model)

            if results.solver.termination_condition != pyo.TerminationCondition.optimal:
                raise RuntimeError(
                    f"Stochastic optimization failed: "
                    f"{results.solver.termination_condition}"
                )

            if not stochastic.validate_solution(model, data):
                raise RuntimeError("Stochastic solution validation failed.")

            objective = float(pyo.value(model.objective))

            fixed_cost = sum(
                data["warehouse_fixed_cost"][w] * pyo.value(model.z[w])
                for w in data["W"]
            )

            total_demand = 0.0
            total_shortage = 0.0
            scenario_costs = []

            for scenario in data["OMEGA"]:

                demand = sum(
                    data["scenario_demand"][(r, scenario)]
                    for r in data["R"]
                )

                shortage = sum(
                    pyo.value(model.u[r, scenario])
                    for r in data["R"]
                )

                procurement_cost = sum(
                    (
                        data["supplier_cost"][s]
                        + data["inbound_cost"][(s, w)]
                    )
                    * data["scenario_multiplier"][scenario]
                    * pyo.value(model.q[s, w, scenario])
                    for s in data["S"]
                    for w in data["W"]
                )

                distribution_cost = sum(
                    data["outbound_cost"][(w, r)]
                    * data["scenario_multiplier"][scenario]
                    * pyo.value(model.x[w, r, scenario])
                    for w in data["W"]
                    for r in data["R"]
                )

                shortage_cost = sum(
                    data["shortage_penalty"][r]
                    * pyo.value(model.u[r, scenario])
                    for r in data["R"]
                )

                scenario_cost = (
                    fixed_cost
                    + procurement_cost
                    + distribution_cost
                    + shortage_cost
                )

                total_demand += demand
                total_shortage += shortage
                scenario_costs.append(scenario_cost)

                scenario_records.append({
                    "scenario_number": int(scenario),
                    "total_cost": float(scenario_cost),
                    "service_level": (
                        (demand - shortage) / demand * 100
                        if demand else 100.0
                    ),
                    "shortage_quantity": float(shortage),
                })

            average_shortage = total_shortage / len(data["OMEGA"])

            average_service = (
                (total_demand - total_shortage) / total_demand * 100
                if total_demand else 100.0
            )

            var_95, cvar_95 = calculate_var_cvar(scenario_costs)

        # -----------------------------------------
        # RECOVERY OPTIMIZATION
        # -----------------------------------------
        elif optimization_type == "recovery":

            data = recovery.prepare_data(recovery.load_data())
            model = recovery.build_recovery_model(data)

            # Preserve the established project assumption.
            for warehouse in data["W"]:
                model.z[warehouse].fix(1)

            with SOLVER_LOCK:
                results = recovery.solve_recovery_model(model, tee=False)

            if results.solver.termination_condition != pyo.TerminationCondition.optimal:
                raise RuntimeError(
                    f"Recovery optimization failed: "
                    f"{results.solver.termination_condition}"
                )

            metrics = recovery.calculate_recovery_metrics(model, data)

            if not recovery.validate_solution(model, data, metrics):
                raise RuntimeError("Recovery solution validation failed.")

            objective = float(pyo.value(model.objective))

            fixed_cost = sum(
                data["warehouse_fixed_cost"][w] * pyo.value(model.z[w])
                for w in data["W"]
            )

            average_service = float(metrics["service_level_pct"].mean())
            average_shortage = float(metrics["unmet_demand"].mean())

            scenario_costs = []

            for _, row in metrics.iterrows():

                scenario_cost = (
                    float(row["operating_cost"]) + fixed_cost
                )

                scenario_costs.append(scenario_cost)

                scenario_records.append({
                    "scenario_number": int(row["scenario_id"]),
                    "total_cost": scenario_cost,
                    "service_level": float(row["service_level_pct"]),
                    "shortage_quantity": float(row["unmet_demand"]),
                })

            var_95, cvar_95 = calculate_var_cvar(scenario_costs)

        else:
            raise ValueError(
                f"Unsupported optimization type: {optimization_type}"
            )

        # -----------------------------------------
        # SAVE RESULTS IN ORACLE
        # -----------------------------------------

        # Clear old records if this run is being retried.
        db.query(ScenarioResult).filter(
            ScenarioResult.run_id == run_id
        ).delete(synchronize_session=False)

        db.query(OptimizationResult).filter(
            OptimizationResult.run_id == run_id
        ).delete(synchronize_session=False)

        result = OptimizationResult(
            run_id=run_id,
            objective_value=objective,
            average_service_level=average_service,
            average_shortage=average_shortage,
            var_95=var_95,
            cvar_95=cvar_95,
        )

        db.add(result)

        for record in scenario_records:
            db.add(
                ScenarioResult(
                    run_id=run_id,
                    scenario_number=record["scenario_number"],
                    total_cost=record["total_cost"],
                    service_level=record["service_level"],
                    shortage_quantity=record["shortage_quantity"],
                )
            )

        run.status = "COMPLETED"
        run.completed_at = datetime.now()
        run.error_message = None

        db.commit()

    except Exception as exc:

        db.rollback()

        run = db.get(OptimizationRun, run_id)

        if run is not None:
            run.status = "FAILED"
            run.completed_at = datetime.now()
            run.error_message = str(exc)[:2000]
            db.commit()

        raise

    finally:
        db.close()
