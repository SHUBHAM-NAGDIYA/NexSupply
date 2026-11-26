
from pathlib import Path
import sys

import numpy as np
import pandas as pd
import pyomo.environ as pyo

PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))

from optimization import stochastic
from optimization import recovery


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

TEST_FILE = PROJECT_ROOT / "data/scenarios/out_of_sample_scenarios.csv"
OUTPUT_DIR = PROJECT_ROOT / "evaluation"
OUTPUT_DIR.mkdir(exist_ok=True)

SEED = 2028
WAREHOUSE_DECISIONS = {"W1": 1, "W2": 1}

BASE_EMERGENCY_CAPACITY = recovery.EMERGENCY_CAPACITY


# --------------------------------------------------
# LOAD ORIGINAL DATA
# --------------------------------------------------

def load_base_inputs():

    raw = stochastic.load_data()

    scenarios = pd.read_csv(TEST_FILE)
    regions = raw[2].copy()
    suppliers = raw[0].copy()

    if scenarios["scenario_id"].nunique() != 1000:
        raise ValueError("Expected exactly 1,000 test scenarios.")

    if len(scenarios) != 26000:
        raise ValueError(
            f"Expected 26,000 scenario records; found {len(scenarios)}"
        )

    return raw, scenarios, regions, suppliers


# --------------------------------------------------
# CONTROLLED FAILURE STRESS
# --------------------------------------------------

def add_failures(scenarios, suppliers, entity_type, delta):

    result = scenarios.copy()

    if entity_type == "supplier":
        base_probability = dict(
            zip(
                suppliers["supplier_id"],
                suppliers["failure_probability"]
            )
        )

        probabilities = result.loc[
            result["entity_type"] == "supplier", "entity_id"
        ].map(base_probability)

        if probabilities.isna().any():
            raise ValueError("Missing supplier failure probability.")

    elif entity_type == "warehouse":
        probabilities = pd.Series(
            0.03,
            index=result.index[
                result["entity_type"] == "warehouse"
            ]
        )

    elif entity_type in ("inbound_route", "outbound_route"):
        probabilities = pd.Series(
            0.05,
            index=result.index[
                result["entity_type"] == entity_type
            ]
        )

    else:
        raise ValueError(f"Unsupported entity type: {entity_type}")

    mask = result["entity_type"] == entity_type

    current_probability = probabilities.to_numpy()
    target_probability = np.minimum(
        current_probability + delta, 0.99
    )

    # Conditional probability of adding a failure to an
    # asset that was originally available.
    extra_probability = (
        target_probability - current_probability
    ) / (1 - current_probability)

    rng = np.random.default_rng(SEED)

    currently_available = (
        result.loc[mask, "available"].to_numpy() == 1
    )

    extra_failures = (
        rng.random(mask.sum()) < extra_probability
    )

    indices = result.index[mask]

    newly_failed = (
        currently_available & extra_failures
    )

    result.loc[indices[newly_failed], "available"] = 0

    return result


# --------------------------------------------------
# PREPARE EACH EXPERIMENT
# --------------------------------------------------

def prepare_experiment(
    base_raw,
    original_scenarios,
    original_regions,
    suppliers,
    experiment
):

    scenarios = original_scenarios.copy()
    regions = original_regions.copy()

    if experiment == "demand_plus_10pct":
        region_mask = scenarios["entity_type"] == "region"
        scenarios.loc[region_mask, "demand"] *= 1.10

    elif experiment == "supplier_failure_plus_5pp":
        scenarios = add_failures(
            scenarios, suppliers, "supplier", 0.05
        )

    elif experiment == "warehouse_failure_plus_5pp":
        scenarios = add_failures(
            scenarios, suppliers, "warehouse", 0.05
        )

    elif experiment == "shortage_penalty_plus_25pct":
        regions["shortage_penalty"] *= 1.25

    elif experiment == "baseline":
        pass

    else:
        raise ValueError(f"Unknown experiment: {experiment}")

    raw = list(base_raw)
    raw[2] = regions
    raw[5] = scenarios

    return stochastic.prepare_data(tuple(raw))


# --------------------------------------------------
# FIX FIRST-STAGE WAREHOUSE DECISIONS
# --------------------------------------------------

def fix_warehouses(model):

    for warehouse, decision in WAREHOUSE_DECISIONS.items():
        model.z[warehouse].fix(decision)


def get_fixed_cost(data):

    return sum(
        data["warehouse_fixed_cost"][w]
        * WAREHOUSE_DECISIONS[w]
        for w in data["W"]
    )


# --------------------------------------------------
# RUN REGULAR NETWORK
# --------------------------------------------------

def run_regular(data):

    model = stochastic.build_model(data)
    fix_warehouses(model)

    solver = pyo.SolverFactory("highs")
    result = solver.solve(model, tee=False)

    if result.solver.termination_condition != (
        pyo.TerminationCondition.optimal
    ):
        raise RuntimeError(
            "Regular network did not reach optimality."
        )

    if not stochastic.validate_solution(model, data):
        raise RuntimeError("Regular model validation failed.")

    fixed_cost = get_fixed_cost(data)
    records = []

    for o in data["OMEGA"]:

        demand = sum(
            data["scenario_demand"][(r, o)]
            for r in data["R"]
        )

        unmet = sum(
            pyo.value(model.u[r, o])
            for r in data["R"]
        )

        fulfilled = demand - unmet

        procurement = sum(
            (
                data["supplier_cost"][s]
                + data["inbound_cost"][(s, w)]
            )
            * data["scenario_multiplier"][o]
            * pyo.value(model.q[s, w, o])
            for s in data["S"]
            for w in data["W"]
        )

        distribution = sum(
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

        operating = procurement + distribution + shortage_cost

        records.append({
            "scenario_id": o,
            "total_demand": demand,
            "fulfilled_demand": fulfilled,
            "unmet_demand": unmet,
            "service_level_pct": (
                fulfilled / demand * 100 if demand else 100
            ),
            "total_cost": operating + fixed_cost,
        })

    return pd.DataFrame(records)


# --------------------------------------------------
# RUN RECOVERY NETWORK
# --------------------------------------------------

def run_recovery(data, emergency_capacity):

    recovery.EMERGENCY_CAPACITY = emergency_capacity

    try:
        model = recovery.build_recovery_model(data)
        fix_warehouses(model)

        solver = pyo.SolverFactory("highs")
        result = solver.solve(model, tee=False)

        if result.solver.termination_condition != (
            pyo.TerminationCondition.optimal
        ):
            raise RuntimeError(
                "Recovery network did not reach optimality."
            )

        metrics = recovery.calculate_recovery_metrics(model, data)

        if not recovery.validate_solution(model, data, metrics):
            raise RuntimeError("Recovery model validation failed.")

        metrics = metrics.copy()
        metrics["total_cost"] = (
            metrics["operating_cost"] + get_fixed_cost(data)
        )

        return metrics

    finally:
        recovery.EMERGENCY_CAPACITY = BASE_EMERGENCY_CAPACITY


# --------------------------------------------------
# SUMMARIZE SCENARIO PERFORMANCE
# --------------------------------------------------

def summarize(df, experiment, strategy, emergency_capacity):

    costs = df["total_cost"].to_numpy()

    tail_count = max(1, int(round(0.05 * len(costs))))
    worst_tail = np.sort(costs)[-tail_count:]

    total_demand = df["total_demand"].sum()
    fulfilled = df["fulfilled_demand"].sum()

    return {
        "experiment": experiment,
        "strategy": strategy,
        "emergency_capacity": emergency_capacity,
        "scenario_count": len(df),
        "expected_cost": costs.mean(),
        "average_scenario_service_pct": (
            df["service_level_pct"].mean()
        ),
        "aggregate_service_pct": (
            fulfilled / total_demand * 100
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
    }


# --------------------------------------------------
# MAIN EXPERIMENTS
# --------------------------------------------------

def main():

    base_raw, scenarios, regions, suppliers = load_base_inputs()

    results = []

    # Four stress tests plus the original baseline.
    paired_experiments = [
        "baseline",
        "demand_plus_10pct",
        "supplier_failure_plus_5pp",
        "warehouse_failure_plus_5pp",
        "shortage_penalty_plus_25pct",
    ]

    for experiment in paired_experiments:

        print(f"\n========== {experiment} ==========")

        data = prepare_experiment(
            base_raw,
            scenarios,
            regions,
            suppliers,
            experiment
        )

        regular_df = run_regular(data)

        results.append(
            summarize(
                regular_df,
                experiment,
                "Regular network",
                np.nan
            )
        )

        recovery_df = run_recovery(
            data,
            BASE_EMERGENCY_CAPACITY
        )

        results.append(
            summarize(
                recovery_df,
                experiment,
                "Recovery network",
                BASE_EMERGENCY_CAPACITY
            )
        )

        print(
            "Regular expected cost:",
            round(regular_df["total_cost"].mean(), 2)
        )

        print(
            "Recovery expected cost:",
            round(recovery_df["total_cost"].mean(), 2)
        )

    # Emergency capacity sensitivity.
    print("\n========== EMERGENCY CAPACITY TESTS ==========")

    capacity_data = prepare_experiment(
        base_raw,
        scenarios,
        regions,
        suppliers,
        "baseline"
    )

    for capacity in [1000, 1500, 2000]:

        print(f"\nEmergency capacity: {capacity}")

        recovery_df = run_recovery(
            capacity_data,
            capacity
        )

        results.append(
            summarize(
                recovery_df,
                "emergency_capacity_sensitivity",
                "Recovery network",
                capacity
            )
        )

    # Save all sensitivity results.
    result_df = pd.DataFrame(results)

    result_df.to_csv(
        OUTPUT_DIR / "sensitivity_results.csv",
        index=False
    )

    summary = result_df[
        [
            "experiment",
            "strategy",
            "emergency_capacity",
            "expected_cost",
            "aggregate_service_pct",
            "average_shortage",
            "maximum_shortage",
            "zero_shortage_scenarios",
            "var_95",
            "cvar_95",
        ]
    ]

    summary.to_csv(
        OUTPUT_DIR / "sensitivity_summary.csv",
        index=False
    )

    print("\n========== SENSITIVITY SUMMARY ==========")

    print(
        summary.to_string(
            index=False,
            float_format=lambda x: f"{x:,.2f}"
        )
    )

    print("\nSaved:")
    print("evaluation/sensitivity_results.csv")
    print("evaluation/sensitivity_summary.csv")


if __name__ == "__main__":
    main()
