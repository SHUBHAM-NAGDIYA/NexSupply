
import sys
from pathlib import Path

import pandas as pd

# Allow importing the optimization module when running this file directly
PROJECT_ROOT = Path(__file__).resolve().parents[1]

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from optimization.stochastic import load_data, prepare_data, build_model, solve_model


def calculate_scenario_metrics(model, data):
    """
    Calculate cost, demand, shortage, service level,
    and disruption metrics for every scenario.
    """

    results = []

    OMEGA = data["OMEGA"]
    S = data["S"]
    W = data["W"]
    R = data["R"]

    # First-stage warehouse fixed cost is common to all scenarios
    fixed_cost = sum(
        data["warehouse_fixed_cost"][w] * model.z[w].value
        for w in W
    )

    for o in OMEGA:

        total_demand = sum(
            data["scenario_demand"][(r, o)]
            for r in R
        )

        total_shortage = sum(
            model.u[r, o].value
            for r in R
        )

        fulfilled_demand = total_demand - total_shortage

        service_level = (
            fulfilled_demand / total_demand * 100
            if total_demand > 0 else 0
        )

        # Procurement and inbound transportation cost
        procurement_cost = sum(
            (
                data["supplier_cost"][s]
                + data["inbound_cost"][(s, w)]
            )
            * data["scenario_multiplier"][o]
            * model.q[s, w, o].value
            for s in S
            for w in W
        )

        # Outbound transportation cost
        distribution_cost = sum(
            data["outbound_cost"][(w, r)]
            * data["scenario_multiplier"][o]
            * model.x[w, r, o].value
            for w in W
            for r in R
        )

        # Shortage penalty
        shortage_cost = sum(
            data["shortage_penalty"][r]
            * model.u[r, o].value
            for r in R
        )

        operating_cost = (
            procurement_cost
            + distribution_cost
            + shortage_cost
        )

        total_cost = fixed_cost + operating_cost

        # Count unavailable entities
        supplier_failures = sum(
            data["supplier_available"][(s, o)] == 0
            for s in S
        )

        warehouse_failures = sum(
            data["warehouse_available"][(w, o)] == 0
            for w in W
        )

        inbound_route_failures = sum(
            data["inbound_available"][(s, w, o)] == 0
            for s in S
            for w in W
        )

        outbound_route_failures = sum(
            data["outbound_available"][(w, r, o)] == 0
            for w in W
            for r in R
        )

        results.append({
            "scenario_id": o,
            "total_demand": total_demand,
            "fulfilled_demand": fulfilled_demand,
            "unmet_demand": total_shortage,
            "service_level_pct": service_level,
            "procurement_cost": procurement_cost,
            "distribution_cost": distribution_cost,
            "shortage_cost": shortage_cost,
            "operating_cost": operating_cost,
            "fixed_cost": fixed_cost,
            "total_cost": total_cost,
            "supplier_failures": supplier_failures,
            "warehouse_failures": warehouse_failures,
            "inbound_route_failures": inbound_route_failures,
            "outbound_route_failures": outbound_route_failures,
        })

    return pd.DataFrame(results)


def generate_risk_report(results, output_dir="evaluation"):
    """
    Generate scenario-level risk reports and save CSV files.
    """

    output_path = PROJECT_ROOT / output_dir
    output_path.mkdir(parents=True, exist_ok=True)

    results = results.sort_values("scenario_id")

    results.to_csv(
        output_path / "scenario_performance.csv",
        index=False
    )

    worst_cost = results.nlargest(10, "total_cost")
    worst_shortage = results.nlargest(10, "unmet_demand")

    worst_cost.to_csv(
        output_path / "worst_10_cost_scenarios.csv",
        index=False
    )

    worst_shortage.to_csv(
        output_path / "worst_10_shortage_scenarios.csv",
        index=False
    )

    print("\n========== SCENARIO RISK SUMMARY ==========")

    print("Total scenarios:", len(results))

    print(
        "Average scenario cost:",
        round(results["total_cost"].mean(), 2)
    )

    print(
        "Maximum scenario cost:",
        round(results["total_cost"].max(), 2)
    )

    print(
        "Average service level:",
        round(results["service_level_pct"].mean(), 2), "%"
    )

    print(
        "Worst service level:",
        round(results["service_level_pct"].min(), 2), "%"
    )

    print("\n========== TOP 10 BY COST ==========")

    print(
        worst_cost[
            ["scenario_id", "total_cost", "unmet_demand",
             "service_level_pct"]
        ].to_string(index=False)
    )

    print("\n========== TOP 10 BY SHORTAGE ==========")

    print(
        worst_shortage[
            ["scenario_id", "unmet_demand", "total_cost",
             "service_level_pct"]
        ].to_string(index=False)
    )

    print("\nReports saved in:", output_path)


def main():

    print("Loading supply-chain data...")

    raw_data = load_data()
    data = prepare_data(raw_data)

    print("Building stochastic optimization model...")

    model = build_model(data)

    print("Solving stochastic optimization model...")

    results = solve_model(model)

    # Verify the solver result before using variable values
    if not results.solver.termination_condition == "optimal":
        raise RuntimeError(
            f"Optimization did not reach optimality: "
            f"{results.solver.termination_condition}"
        )

    print("Calculating scenario-level risk metrics...")

    scenario_results = calculate_scenario_metrics(model, data)

    generate_risk_report(scenario_results)

    print("\nScenario risk analysis completed successfully.")


if __name__ == "__main__":
    main()
