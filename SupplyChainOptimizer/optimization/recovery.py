"""
Stochastic supply-chain recovery model with:
- Regular suppliers and warehouses
- Emergency supplier
- Always-available optional backup warehouse (activated per scenario)

All backup-facility parameters are synthetic assumptions and are configurable below.
Run from the project root:
    python -m optimization.recovery
"""

from pathlib import Path

import pandas as pd
import pyomo.environ as pyo

from optimization.stochastic import load_data, prepare_data


PROJECT_ROOT = Path(__file__).resolve().parents[1]

# Existing emergency-supplier assumptions
EMERGENCY_CAPACITY = 1500
EMERGENCY_UNIT_COST = 150
EMERGENCY_ACTIVATION_COST = 10_000

# Backup warehouse assumptions (synthetic and configurable)
BACKUP_CAPACITY = 3000
BACKUP_ACTIVATION_COST = 15_000
BACKUP_INBOUND_COST = 10       # Per unit; assumed supplier-to-backup transport
BACKUP_HANDLING_COST = 20      # Per unit; includes backup outbound handling/delivery


def build_recovery_model(data):
    """Build the two-stage stochastic model with optional backup warehouse."""

    model = pyo.ConcreteModel()

    S = data["S"]
    W = data["W"]
    R = data["R"]
    OMEGA = data["OMEGA"]

    model.S = pyo.Set(initialize=S)
    model.W = pyo.Set(initialize=W)
    model.R = pyo.Set(initialize=R)
    model.O = pyo.Set(initialize=OMEGA)

    # First-stage decisions: regular warehouse openings
    model.z = pyo.Var(model.W, domain=pyo.Binary)

    # Scenario-specific regular supplier -> regular warehouse flows
    model.q = pyo.Var(model.S, model.W, model.O, domain=pyo.NonNegativeReals)

    # Scenario-specific regular supplier -> backup warehouse flows
    model.backup_q = pyo.Var(model.S, model.O, domain=pyo.NonNegativeReals)

    # Emergency supplier -> regular warehouse and backup warehouse
    model.emergency_q = pyo.Var(model.W, model.O, domain=pyo.NonNegativeReals)
    model.backup_emergency_q = pyo.Var(model.O, domain=pyo.NonNegativeReals)
    model.emergency_used = pyo.Var(model.O, domain=pyo.Binary)

    # Regular warehouse -> region and backup warehouse -> region
    model.x = pyo.Var(model.W, model.R, model.O, domain=pyo.NonNegativeReals)
    model.backup_x = pyo.Var(model.R, model.O, domain=pyo.NonNegativeReals)

    # Backup facility is available in every scenario, but activation is optional
    model.backup_used = pyo.Var(model.O, domain=pyo.Binary)

    # Unmet demand
    model.u = pyo.Var(model.R, model.O, domain=pyo.NonNegativeReals)

    n_scenarios = len(OMEGA)

    def scenario_operating_cost(m, o):
        regular_procurement = sum(
            (
                data["supplier_cost"][s] + data["inbound_cost"][(s, w)]
            )
            * data["scenario_multiplier"][o]
            * m.q[s, w, o]
            for s in S for w in W
        )

        backup_regular_procurement = sum(
            (
                data["supplier_cost"][s] + BACKUP_INBOUND_COST
            )
            * data["scenario_multiplier"][o]
            * m.backup_q[s, o]
            for s in S
        )

        emergency_procurement = EMERGENCY_UNIT_COST * data["scenario_multiplier"][o] * (
            sum(m.emergency_q[w, o] for w in W)
            + m.backup_emergency_q[o]
        )

        regular_distribution = sum(
            data["outbound_cost"][(w, r)]
            * data["scenario_multiplier"][o]
            * m.x[w, r, o]
            for w in W for r in R
        )

        backup_handling_distribution = (
            BACKUP_HANDLING_COST
            * data["scenario_multiplier"][o]
            * sum(m.backup_x[r, o] for r in R)
        )

        shortage_cost = sum(
            data["shortage_penalty"][r] * m.u[r, o]
            for r in R
        )

        emergency_activation = EMERGENCY_ACTIVATION_COST * m.emergency_used[o]
        backup_activation = BACKUP_ACTIVATION_COST * m.backup_used[o]

        return (
            regular_procurement
            + backup_regular_procurement
            + emergency_procurement
            + regular_distribution
            + backup_handling_distribution
            + shortage_cost
            + emergency_activation
            + backup_activation
        )

    def objective_rule(m):
        regular_fixed_cost = sum(
            data["warehouse_fixed_cost"][w] * m.z[w] for w in W
        )
        expected_operating_cost = sum(
            scenario_operating_cost(m, o) for o in OMEGA
        ) / n_scenarios
        return regular_fixed_cost + expected_operating_cost

    model.objective = pyo.Objective(rule=objective_rule, sense=pyo.minimize)

    # Regular supplier capacity is shared between regular and backup warehouses.
    def supplier_capacity_rule(m, s, o):
        return (
            sum(m.q[s, w, o] for w in W) + m.backup_q[s, o]
            <= data["supplier_capacity"][s] * data["supplier_available"][(s, o)]
        )

    model.supplier_capacity_constraint = pyo.Constraint(
        model.S, model.O, rule=supplier_capacity_rule
    )

    # Existing supplier-to-regular-warehouse route availability.
    def inbound_route_rule(m, s, w, o):
        if data["inbound_available"][(s, w, o)] == 0:
            return m.q[s, w, o] == 0
        return pyo.Constraint.Skip

    model.inbound_route_constraint = pyo.Constraint(
        model.S, model.W, model.O, rule=inbound_route_rule
    )

    # Emergency supplier has one shared capacity across all destinations.
    def emergency_capacity_rule(m, o):
        total_emergency = (
            sum(m.emergency_q[w, o] for w in W)
            + m.backup_emergency_q[o]
        )
        return total_emergency <= EMERGENCY_CAPACITY * m.emergency_used[o]

    model.emergency_capacity_constraint = pyo.Constraint(
        model.O, rule=emergency_capacity_rule
    )

    # Regular warehouse capacity includes regular and emergency inbound flow.
    def warehouse_capacity_rule(m, w, o):
        total_inbound = (
            sum(m.q[s, w, o] for s in S) + m.emergency_q[w, o]
        )
        return total_inbound <= (
            data["warehouse_capacity"][w]
            * m.z[w]
            * data["warehouse_available"][(w, o)]
        )

    model.warehouse_capacity_constraint = pyo.Constraint(
        model.W, model.O, rule=warehouse_capacity_rule
    )

    # Regular warehouse flow conservation.
    def regular_flow_rule(m, w, o):
        inbound_flow = (
            sum(m.q[s, w, o] for s in S) + m.emergency_q[w, o]
        )
        outbound_flow = sum(m.x[w, r, o] for r in R)
        return inbound_flow == outbound_flow

    model.regular_flow_constraint = pyo.Constraint(
        model.W, model.O, rule=regular_flow_rule
    )

    # Existing regular warehouse-to-region route availability.
    def outbound_route_rule(m, w, r, o):
        if data["outbound_available"][(w, r, o)] == 0:
            return m.x[w, r, o] == 0
        return pyo.Constraint.Skip

    model.outbound_route_constraint = pyo.Constraint(
        model.W, model.R, model.O, rule=outbound_route_rule
    )

    # Backup warehouse capacity and activation.
    def backup_capacity_rule(m, o):
        backup_inbound = (
            sum(m.backup_q[s, o] for s in S) + m.backup_emergency_q[o]
        )
        return backup_inbound <= BACKUP_CAPACITY * m.backup_used[o]

    model.backup_capacity_constraint = pyo.Constraint(
        model.O, rule=backup_capacity_rule
    )

    # Backup warehouse flow conservation.
    def backup_flow_rule(m, o):
        backup_inbound = (
            sum(m.backup_q[s, o] for s in S) + m.backup_emergency_q[o]
        )
        backup_outbound = sum(m.backup_x[r, o] for r in R)
        return backup_inbound == backup_outbound

    model.backup_flow_constraint = pyo.Constraint(
        model.O, rule=backup_flow_rule
    )

    # Backup supplier and regional connections are assumed always available.
    # This is an explicit simplifying assumption for this experiment.

    # Demand satisfaction includes deliveries from both regular and backup sites.
    def demand_rule(m, r, o):
        delivered = (
            sum(m.x[w, r, o] for w in W) + m.backup_x[r, o]
        )
        return delivered + m.u[r, o] == data["scenario_demand"][(r, o)]

    model.demand_constraint = pyo.Constraint(
        model.R, model.O, rule=demand_rule
    )

    return model


def solve_recovery_model(model, tee=True):
    solver = pyo.SolverFactory("highs")
    results = solver.solve(model, tee=tee)
    return results


def calculate_recovery_metrics(model, data):
    """Return scenario-level service, recovery usage, and cost components."""

    records = []
    for o in data["OMEGA"]:
        total_demand = sum(data["scenario_demand"][(r, o)] for r in data["R"])
        unmet = sum(pyo.value(model.u[r, o]) for r in data["R"])
        fulfilled = total_demand - unmet

        regular_procurement_cost = sum(
            (data["supplier_cost"][s] + data["inbound_cost"][(s, w)])
            * data["scenario_multiplier"][o]
            * pyo.value(model.q[s, w, o])
            for s in data["S"] for w in data["W"]
        )

        backup_regular_procurement_cost = sum(
            (data["supplier_cost"][s] + BACKUP_INBOUND_COST)
            * data["scenario_multiplier"][o]
            * pyo.value(model.backup_q[s, o])
            for s in data["S"]
        )

        emergency_quantity = (
            sum(pyo.value(model.emergency_q[w, o]) for w in data["W"])
            + pyo.value(model.backup_emergency_q[o])
        )
        emergency_cost = (
            EMERGENCY_UNIT_COST
            * data["scenario_multiplier"][o]
            * emergency_quantity
        )

        regular_distribution_cost = sum(
            data["outbound_cost"][(w, r)]
            * data["scenario_multiplier"][o]
            * pyo.value(model.x[w, r, o])
            for w in data["W"] for r in data["R"]
        )

        backup_quantity = sum(
            pyo.value(model.backup_x[r, o]) for r in data["R"]
        )
        backup_handling_cost = (
            BACKUP_HANDLING_COST
            * data["scenario_multiplier"][o]
            * backup_quantity
        )

        shortage_cost = sum(
            data["shortage_penalty"][r] * pyo.value(model.u[r, o])
            for r in data["R"]
        )

        emergency_activated = int(round(pyo.value(model.emergency_used[o])))
        backup_activated = int(round(pyo.value(model.backup_used[o])))

        emergency_activation_cost = EMERGENCY_ACTIVATION_COST * emergency_activated
        backup_activation_cost = BACKUP_ACTIVATION_COST * backup_activated

        operating_cost = (
            regular_procurement_cost
            + backup_regular_procurement_cost
            + emergency_cost
            + regular_distribution_cost
            + backup_handling_cost
            + shortage_cost
            + emergency_activation_cost
            + backup_activation_cost
        )

        records.append({
            "scenario_id": o,
            "total_demand": total_demand,
            "fulfilled_demand": fulfilled,
            "unmet_demand": unmet,
            "service_level_pct": fulfilled / total_demand * 100 if total_demand else 100,
            "regular_procurement_cost": regular_procurement_cost,
            "backup_regular_procurement_cost": backup_regular_procurement_cost,
            "emergency_procurement_cost": emergency_cost,
            "regular_distribution_cost": regular_distribution_cost,
            "backup_handling_cost": backup_handling_cost,
            "shortage_cost": shortage_cost,
            "emergency_activation_cost": emergency_activation_cost,
            "backup_activation_cost": backup_activation_cost,
            "operating_cost": operating_cost,
            "emergency_quantity": emergency_quantity,
            "emergency_activated": emergency_activated,
            "backup_quantity": backup_quantity,
            "backup_activated": backup_activated,
        })

    return pd.DataFrame(records)


def validate_solution(model, data, metrics, tolerance=1e-4):
    """Independently check capacities, flows, route restrictions, and objective."""

    errors = {
        "Demand balance": 0.0,
        "Regular supplier capacity": 0.0,
        "Regular warehouse capacity": 0.0,
        "Backup warehouse capacity": 0.0,
        "Emergency supplier capacity": 0.0,
        "Regular warehouse flow balance": 0.0,
        "Backup warehouse flow balance": 0.0,
        "Unavailable regular inbound routes": 0.0,
        "Unavailable regular outbound routes": 0.0,
    }

    for o in data["OMEGA"]:
        for r in data["R"]:
            delivered = (
                sum(pyo.value(model.x[w, r, o]) for w in data["W"])
                + pyo.value(model.backup_x[r, o])
            )
            shortage = pyo.value(model.u[r, o])
            demand = data["scenario_demand"][(r, o)]
            errors["Demand balance"] = max(
                errors["Demand balance"], abs(delivered + shortage - demand)
            )

        for s in data["S"]:
            procured = (
                sum(pyo.value(model.q[s, w, o]) for w in data["W"])
                + pyo.value(model.backup_q[s, o])
            )
            capacity = (
                data["supplier_capacity"][s]
                * data["supplier_available"][(s, o)]
            )
            errors["Regular supplier capacity"] = max(
                errors["Regular supplier capacity"], max(0.0, procured - capacity)
            )

        emergency_total = (
            sum(pyo.value(model.emergency_q[w, o]) for w in data["W"])
            + pyo.value(model.backup_emergency_q[o])
        )
        emergency_limit = EMERGENCY_CAPACITY * pyo.value(model.emergency_used[o])
        errors["Emergency supplier capacity"] = max(
            errors["Emergency supplier capacity"],
            max(0.0, emergency_total - emergency_limit),
        )

        for w in data["W"]:
            inbound = (
                sum(pyo.value(model.q[s, w, o]) for s in data["S"])
                + pyo.value(model.emergency_q[w, o])
            )
            outbound = sum(pyo.value(model.x[w, r, o]) for r in data["R"])
            capacity = (
                data["warehouse_capacity"][w]
                * pyo.value(model.z[w])
                * data["warehouse_available"][(w, o)]
            )
            errors["Regular warehouse capacity"] = max(
                errors["Regular warehouse capacity"], max(0.0, inbound - capacity)
            )
            errors["Regular warehouse flow balance"] = max(
                errors["Regular warehouse flow balance"], abs(inbound - outbound)
            )

            for s in data["S"]:
                if data["inbound_available"][(s, w, o)] == 0:
                    errors["Unavailable regular inbound routes"] = max(
                        errors["Unavailable regular inbound routes"],
                        abs(pyo.value(model.q[s, w, o])),
                    )

            for r in data["R"]:
                if data["outbound_available"][(w, r, o)] == 0:
                    errors["Unavailable regular outbound routes"] = max(
                        errors["Unavailable regular outbound routes"],
                        abs(pyo.value(model.x[w, r, o])),
                    )

        backup_inbound = (
            sum(pyo.value(model.backup_q[s, o]) for s in data["S"])
            + pyo.value(model.backup_emergency_q[o])
        )
        backup_outbound = sum(
            pyo.value(model.backup_x[r, o]) for r in data["R"]
        )
        backup_limit = BACKUP_CAPACITY * pyo.value(model.backup_used[o])

        errors["Backup warehouse capacity"] = max(
            errors["Backup warehouse capacity"],
            max(0.0, backup_inbound - backup_limit),
        )
        errors["Backup warehouse flow balance"] = max(
            errors["Backup warehouse flow balance"],
            abs(backup_inbound - backup_outbound),
        )

    # Reconstruct objective from first-stage fixed costs and scenario operating costs.
    fixed_cost = sum(
        data["warehouse_fixed_cost"][w] * pyo.value(model.z[w])
        for w in data["W"]
    )
    reconstructed = fixed_cost + metrics["operating_cost"].mean()
    solver_objective = pyo.value(model.objective)
    errors["Objective reconstruction"] = abs(reconstructed - solver_objective)

    print("\n========== INDEPENDENT RECOVERY VALIDATION ==========")
    for name, error in errors.items():
        print(f"{name}: {'PASS' if error <= tolerance else 'FAIL'} | max error: {error:.8f}")

    print(f"Solver objective:        INR{solver_objective:,.2f}")
    print(f"Reconstructed objective: INR{reconstructed:,.2f}")

    passed = all(error <= tolerance for error in errors.values())
    print("OVERALL VALIDATION:", "PASSED" if passed else "FAILED")
    return passed


if __name__ == "__main__":
    data = prepare_data(load_data())

    print("Building recovery model with emergency supplier + backup warehouse...")
    print("Scenarios:", len(data["OMEGA"]))
    model = build_recovery_model(data)
    for w in data["W"]:
        model.z[w].fix(1)

    results = solve_recovery_model(model, tee=True)
    print("\nSolver status:", results.solver.status)
    print("Termination:", results.solver.termination_condition)

    if results.solver.termination_condition == pyo.TerminationCondition.optimal:
        metrics = calculate_recovery_metrics(model, data)

        print("\n========== FIRST-STAGE DECISIONS ==========")

        for w in data["W"]:
            print(f"{w}:", round(pyo.value(model.z[w])))

        print("\n========== AVERAGE COST BREAKDOWN ==========")

        cost_columns = [
            "regular_procurement_cost",
            "backup_regular_procurement_cost",
            "emergency_procurement_cost",
            "regular_distribution_cost",
            "backup_handling_cost",
            "shortage_cost",
            "emergency_activation_cost",
            "backup_activation_cost",
        ]

        for column in cost_columns:
            print(f"{column}: ₹{metrics[column].mean():,.2f}")

        print("\n========== SERVICE RELIABILITY ==========")

        print(
            "Zero-shortage scenarios:",
            int((metrics["unmet_demand"] <= 1e-5).sum())
        )

        print(
            "Zero-service scenarios:",
            int((metrics["service_level_pct"] <= 1e-5).sum())
        )

        print(
            "Backup capacity utilization:",
            round(
                metrics["backup_quantity"].sum()
                / (BACKUP_CAPACITY * len(data["OMEGA"])) * 100,
                2
            ),
            "%"
        )

        output_path = PROJECT_ROOT / "evaluation" / "backup_recovery_scenario_performance.csv"
        output_path.parent.mkdir(parents=True, exist_ok=True)
        metrics.to_csv(output_path, index=False)

        print("\n========== BACKUP RECOVERY RESULTS ==========")
        print("Objective:", round(pyo.value(model.objective), 2))
        print("Average service level:", round(metrics["service_level_pct"].mean(), 2), "%")
        print("Average shortage:", round(metrics["unmet_demand"].mean(), 2))
        print("Maximum shortage:", round(metrics["unmet_demand"].max(), 2))
        print("Emergency supplier activations:", int(metrics["emergency_activated"].sum()))
        print("Emergency supplier units:", round(metrics["emergency_quantity"].sum(), 2))
        print("Backup warehouse activations:", int(metrics["backup_activated"].sum()))
        print("Backup warehouse units:", round(metrics["backup_quantity"].sum(), 2))
        print("Saved:", output_path.relative_to(PROJECT_ROOT))

        validate_solution(model, data, metrics)
    else:
        print("Model did not reach an optimal solution. Do not interpret its metrics.")
