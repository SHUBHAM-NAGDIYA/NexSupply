
from pathlib import Path
import sys

import numpy as np
import pandas as pd
import pyomo.environ as pyo

# --------------------------------------------------
# 1. PROJECT PATHS
# --------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))

from optimization.stochastic import (
    load_data,
    prepare_data,
    build_model,
    validate_solution as validate_stochastic,
)

from optimization.recovery import (
    build_recovery_model,
    calculate_recovery_metrics,
    validate_solution as validate_recovery,
)

TEST_SCENARIO_FILE = (
    PROJECT_ROOT / "data/scenarios/out_of_sample_scenarios.csv"
)

DECISION_FILE = (
    PROJECT_ROOT / "results/deterministic_warehouses.csv"
)

EVALUATION_DIR = PROJECT_ROOT / "evaluation"
EVALUATION_DIR.mkdir(exist_ok=True)


# --------------------------------------------------
# 2. LOAD TRAINING DECISIONS AND TEST SCENARIOS
# --------------------------------------------------

def load_test_data():

    base_data = load_data()

    test_scenarios = pd.read_csv(TEST_SCENARIO_FILE)
    training_decisions = pd.read_csv(DECISION_FILE)

    # Verify the holdout dataset
    scenario_count = test_scenarios["scenario_id"].nunique()

    if scenario_count != 1000:
        raise ValueError(
            f"Expected 1000 test scenarios, found {scenario_count}"
        )

    if test_scenarios["scenario_id"].duplicated().all():
        raise ValueError("Invalid scenario IDs.")

    # Replace training scenarios with unseen test scenarios
    test_raw_data = (
        *base_data[:5],
        test_scenarios
    )

    data = prepare_data(test_raw_data)

    # Read warehouse decisions learned from training
    warehouse_decisions = dict(
        zip(
            training_decisions["warehouse_id"],
            training_decisions["is_open"]
        )
    )

    if set(warehouse_decisions) != set(data["W"]):
        raise ValueError(
            "Warehouse decisions do not match model warehouses."
        )

    print("\n========== TEST DATA ==========")
    print("Test scenarios:", len(data["OMEGA"]))
    print("Scenario IDs:", min(data["OMEGA"]), "to", max(data["OMEGA"]))
    print("Training warehouse decisions:", warehouse_decisions)

    return data, warehouse_decisions


# --------------------------------------------------
# 3. FIX FIRST-STAGE DECISIONS
# --------------------------------------------------

def fix_warehouse_decisions(model, decisions):

    for w, value in decisions.items():
        model.z[w].fix(int(value))


def get_fixed_warehouse_cost(data, decisions):

    return sum(
        data["warehouse_fixed_cost"][w] * decisions[w]
        for w in data["W"]
    )


# --------------------------------------------------
# 4. SOLVE AND VALIDATE REGULAR STOCHASTIC MODEL
# --------------------------------------------------

def evaluate_regular_network(data, decisions):

    print("\n========== REGULAR NETWORK ==========")

    model = build_model(data)

    # Prevent test-data leakage:
    # warehouse decisions remain fixed at training values.
    fix_warehouse_decisions(model, decisions)

    solver = pyo.SolverFactory("highs")
    results = solver.solve(model, tee=False)

    if results.solver.termination_condition != (
        pyo.TerminationCondition.optimal
    ):
        raise RuntimeError(
            "Regular model did not reach optimality: "
            f"{results.solver.termination_condition}"
        )

    print("Solver status:", results.solver.status)
    print("Termination:", results.solver.termination_condition)

    # Independent model validation
    validation_passed = validate_stochastic(model, data)

    if not validation_passed:
        raise RuntimeError("Regular model validation failed.")

    fixed_cost = get_fixed_warehouse_cost(data, decisions)

    records = []

    for o in data["OMEGA"]:

        total_demand = sum(
            data["scenario_demand"][(r, o)]
            for r in data["R"]
        )

        unmet = sum(
            pyo.value(model.u[r, o])
            for r in data["R"]
        )

        fulfilled = total_demand - unmet

        procurement_cost = sum(
            (
                data["supplier_cost"][s]
                + data["inbound_cost"][(s, w)]
            )
            * data["scenario_multiplier"][o]
            * pyo.value(model.q[s, w, o])
            for s in data["S"]
            for w in data["W"]
        )

        distribution_cost = sum(
            data["outbound_cost"][(w, r)]
            * data["scenario_multiplier"][o]
            * pyo.value(model.x[w, r, o])
            for w in data["W"]
            for r in data["R"]
        )

        shortage_cost = sum(
            data["shortage_penalty"][r]
            * pyo.value(model.u[r, o])
            for r in data["R"]
        )

        operating_cost = (
            procurement_cost
            + distribution_cost
            + shortage_cost
        )

        records.append({
            "scenario_id": o,
            "total_demand": total_demand,
            "fulfilled_demand": fulfilled,
            "unmet_demand": unmet,
            "service_level_pct": (
                fulfilled / total_demand * 100
                if total_demand else 100
            ),
            "procurement_cost": procurement_cost,
            "distribution_cost": distribution_cost,
            "shortage_cost": shortage_cost,
            "operating_cost": operating_cost,
            "fixed_cost": fixed_cost,
            "total_cost": operating_cost + fixed_cost,
        })

    return pd.DataFrame(records), pyo.value(model.objective)


# --------------------------------------------------
# 5. SOLVE AND VALIDATE RECOVERY MODEL
# --------------------------------------------------

def evaluate_recovery_network(data, decisions):

    print("\n========== RECOVERY NETWORK ==========")

    model = build_recovery_model(data)

    # Freeze the same regular warehouse decisions
    fix_warehouse_decisions(model, decisions)

    results = pyo.SolverFactory("highs").solve(
        model,
        tee=False
    )

    if results.solver.termination_condition != (
        pyo.TerminationCondition.optimal
    ):
        raise RuntimeError(
            "Recovery model did not reach optimality: "
            f"{results.solver.termination_condition}"
        )

    print("Solver status:", results.solver.status)
    print("Termination:", results.solver.termination_condition)

    metrics = calculate_recovery_metrics(model, data)

    validation_passed = validate_recovery(
        model,
        data,
        metrics
    )

    if not validation_passed:
        raise RuntimeError("Recovery model validation failed.")

    fixed_cost = get_fixed_warehouse_cost(data, decisions)

    metrics["fixed_cost"] = fixed_cost

    # Add regular warehouse fixed cost to every scenario
    metrics["total_cost"] = (
        metrics["operating_cost"] + fixed_cost
    )

    return metrics, pyo.value(model.objective)


# --------------------------------------------------
# 6. CALCULATE OUT-OF-SAMPLE PERFORMANCE
# --------------------------------------------------

def calculate_summary(df, strategy_name):

    costs = df["total_cost"].to_numpy()

    tail_count = max(
        1,
        int(round(0.05 * len(costs)))
    )

    worst_tail = np.sort(costs)[-tail_count:]

    total_demand = df["total_demand"].sum()
    total_fulfilled = df["fulfilled_demand"].sum()

    return {
        "strategy": strategy_name,
        "scenario_count": len(df),
        "expected_total_cost": costs.mean(),
        "average_scenario_service_pct": (
            df["service_level_pct"].mean()
        ),
        "aggregate_service_pct": (
            total_fulfilled / total_demand * 100
            if total_demand else 100
        ),
        "average_shortage": df["unmet_demand"].mean(),
        "maximum_shortage": df["unmet_demand"].max(),
        "zero_shortage_scenarios": (
            df["unmet_demand"] <= 1e-5
        ).sum(),
        "var_95": np.quantile(costs, 0.95),
        "cvar_95": worst_tail.mean(),
        "worst_scenario_cost": costs.max(),
        "cvar_tail_scenario_count": tail_count,
    }


# --------------------------------------------------
# 7. MAIN EXECUTION
# --------------------------------------------------

def main():

    data, decisions = load_test_data()

    # Regular network: common evaluation of the
    # deterministic and stochastic training decisions.
    regular_df, regular_objective = evaluate_regular_network(
        data,
        decisions
    )

    recovery_df, recovery_objective = evaluate_recovery_network(
        data,
        decisions
    )

    # Save scenario-level outputs
    regular_df.to_csv(
        EVALUATION_DIR / "oos_regular_network_scenarios.csv",
        index=False
    )

    recovery_df.to_csv(
        EVALUATION_DIR / "oos_recovery_scenarios.csv",
        index=False
    )

    # Compare the two evaluated network configurations
    summaries = [
        calculate_summary(
            regular_df,
            "Regular network (deterministic/stochastic decisions)"
        ),
        calculate_summary(
            recovery_df,
            "Recovery network"
        ),
    ]

    comparison = pd.DataFrame(summaries)

    comparison.to_csv(
        EVALUATION_DIR / "oos_strategy_comparison.csv",
        index=False
    )

    print("\n========== OBJECTIVE CHECK ==========")
    print("Regular model objective:", round(regular_objective, 2))
    print("Recovery model objective:", round(recovery_objective, 2))

    print("\n========== OUT-OF-SAMPLE COMPARISON ==========")

    print(
        comparison.to_string(
            index=False,
            float_format=lambda x: f"{x:,.2f}"
        )
    )

    print("\n========== SAVED FILES ==========")
    print("evaluation/oos_regular_network_scenarios.csv")
    print("evaluation/oos_recovery_scenarios.csv")
    print("evaluation/oos_strategy_comparison.csv")


if __name__ == "__main__":
    main()
