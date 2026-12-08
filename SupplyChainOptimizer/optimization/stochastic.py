
import pandas as pd
import pyomo.environ as pyo
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]

# =========================================================
# 1. LOAD DATA
# =========================================================

def load_data():

    suppliers = pd.read_csv(PROJECT_ROOT / "data/raw/suppliers.csv")
    warehouses = pd.read_csv(PROJECT_ROOT / "data/raw/warehouses.csv")
    regions = pd.read_csv(PROJECT_ROOT / "data/raw/regions.csv")
    inbound = pd.read_csv(PROJECT_ROOT / "data/raw/inbound_costs.csv")
    outbound = pd.read_csv(PROJECT_ROOT / "data/raw/outbound_costs.csv")
    scenarios = pd.read_csv(
        PROJECT_ROOT / "data/scenarios/monte_carlo_scenarios.csv"
    )

    return suppliers, warehouses, regions, inbound, outbound, scenarios


# =========================================================
# 2. PREPARE PARAMETERS
# =========================================================

def prepare_data(raw_data):

    suppliers, warehouses, regions, inbound, outbound, scenarios = raw_data

    S = suppliers["supplier_id"].tolist()
    W = warehouses["warehouse_id"].tolist()
    R = regions["region_id"].tolist()
    OMEGA = sorted(scenarios["scenario_id"].unique().tolist())

    supplier_capacity = dict(
        zip(suppliers["supplier_id"], suppliers["capacity"])
    )

    supplier_cost = dict(
        zip(suppliers["supplier_id"], suppliers["unit_cost"])
    )

    warehouse_capacity = dict(
        zip(warehouses["warehouse_id"], warehouses["capacity"])
    )

    warehouse_fixed_cost = dict(
        zip(warehouses["warehouse_id"], warehouses["fixed_cost"])
    )

    shortage_penalty = dict(
        zip(regions["region_id"], regions["shortage_penalty"])
    )

    inbound_cost = {
        (row.supplier_id, row.warehouse_id): row.transport_cost
        for row in inbound.itertuples()
    }

    outbound_cost = {
        (row.warehouse_id, row.region_id): row.transport_cost
        for row in outbound.itertuples()
    }

    # Scenario mappings
    scenario_demand = {}
    supplier_available = {}
    warehouse_available = {}
    inbound_available = {}
    outbound_available = {}
    scenario_multiplier = {}

    for row in scenarios.itertuples():

        o = row.scenario_id
        entity = row.entity_id

        if row.entity_type == "region":
            scenario_demand[(entity, o)] = row.demand

        elif row.entity_type == "supplier":
            supplier_available[(entity, o)] = row.available

        elif row.entity_type == "warehouse":
            warehouse_available[(entity, o)] = row.available

        elif row.entity_type == "inbound_route":
            s, w = entity.split("_")
            inbound_available[(s, w, o)] = row.available

        elif row.entity_type == "outbound_route":
            w, r = entity.split("_")
            outbound_available[(w, r, o)] = row.available

        if row.entity_type == "supplier":
            scenario_multiplier[o] = row.cost_multiplier

    data = {
        "S": S,
        "W": W,
        "R": R,
        "OMEGA": OMEGA,
        "supplier_capacity": supplier_capacity,
        "supplier_cost": supplier_cost,
        "warehouse_capacity": warehouse_capacity,
        "warehouse_fixed_cost": warehouse_fixed_cost,
        "shortage_penalty": shortage_penalty,
        "inbound_cost": inbound_cost,
        "outbound_cost": outbound_cost,
        "scenario_demand": scenario_demand,
        "supplier_available": supplier_available,
        "warehouse_available": warehouse_available,
        "inbound_available": inbound_available,
        "outbound_available": outbound_available,
        "scenario_multiplier": scenario_multiplier,
    }

    return data


# =========================================================
# 3. BUILD TWO-STAGE STOCHASTIC MODEL
# =========================================================

def build_model(data):

    model = pyo.ConcreteModel()

    S = data["S"]
    W = data["W"]
    R = data["R"]
    OMEGA = data["OMEGA"]

    # Sets
    model.S = pyo.Set(initialize=S)
    model.W = pyo.Set(initialize=W)
    model.R = pyo.Set(initialize=R)
    model.O = pyo.Set(initialize=OMEGA)

    # First-stage decision:
    # Open warehouse before uncertainty is observed.
    model.z = pyo.Var(model.W, domain=pyo.Binary)

    # Second-stage recourse decisions
    model.q = pyo.Var(model.S, model.W, model.O, domain=pyo.NonNegativeReals)

    model.x = pyo.Var(model.W, model.R, model.O, domain=pyo.NonNegativeReals)

    model.u = pyo.Var(model.R, model.O, domain=pyo.NonNegativeReals)

    # =====================================================
    # OBJECTIVE
    # =====================================================

    def objective_rule(m):

        fixed_cost = sum(
            data["warehouse_fixed_cost"][w] * m.z[w]
            for w in m.W
        )

        expected_operating_cost = sum(

            (
                sum(
                    (
                        data["supplier_cost"][s]
                        + data["inbound_cost"][(s, w)]
                    )
                    * data["scenario_multiplier"][o]
                    * m.q[s, w, o]
                    for s in m.S
                    for w in m.W
                )

                +

                sum(
                    data["outbound_cost"][(w, r)]
                    * data["scenario_multiplier"][o]
                    * m.x[w, r, o]
                    for w in m.W
                    for r in m.R
                )

                +

                sum(
                    data["shortage_penalty"][r] * m.u[r, o]
                    for r in m.R
                )

            ) / len(OMEGA)

            for o in m.O
        )

        return fixed_cost + expected_operating_cost

    model.objective = pyo.Objective(
        rule=objective_rule,
        sense=pyo.minimize
    )

    # =====================================================
    # SUPPLIER CAPACITY
    # =====================================================

    def supplier_capacity_rule(m, s, o):

        return sum(
            m.q[s, w, o] for w in m.W
        ) <= (
            data["supplier_capacity"][s]
            * data["supplier_available"][(s, o)]
        )

    model.supplier_capacity_constraint = pyo.Constraint(
        model.S,
        model.O,
        rule=supplier_capacity_rule
    )

    # =====================================================
    # INBOUND ROUTE AVAILABILITY
    # =====================================================

    def inbound_route_rule(m, s, w, o):

        if data["inbound_available"][(s, w, o)] == 0:
            return m.q[s, w, o] == 0

        return pyo.Constraint.Skip

    model.inbound_route_constraint = pyo.Constraint(
        model.S,
        model.W,
        model.O,
        rule=inbound_route_rule
    )

    # =====================================================
    # WAREHOUSE CAPACITY AND AVAILABILITY
    # =====================================================

    def warehouse_capacity_rule(m, w, o):

        return sum(
            m.q[s, w, o] for s in m.S
        ) <= (
            data["warehouse_capacity"][w]
            * m.z[w]
            * data["warehouse_available"][(w, o)]
        )

    model.warehouse_capacity_constraint = pyo.Constraint(
        model.W,
        model.O,
        rule=warehouse_capacity_rule
    )

    # =====================================================
    # FLOW CONSERVATION
    # =====================================================

    def flow_balance_rule(m, w, o):

        inbound_flow = sum(
            m.q[s, w, o] for s in m.S
        )

        outbound_flow = sum(
            m.x[w, r, o] for r in m.R
        )

        return inbound_flow == outbound_flow

    model.flow_balance_constraint = pyo.Constraint(
        model.W,
        model.O,
        rule=flow_balance_rule
    )

    # =====================================================
    # OUTBOUND ROUTE AVAILABILITY
    # =====================================================

    def outbound_route_rule(m, w, r, o):

        if data["outbound_available"][(w, r, o)] == 0:
            return m.x[w, r, o] == 0

        return pyo.Constraint.Skip

    model.outbound_route_constraint = pyo.Constraint(
        model.W,
        model.R,
        model.O,
        rule=outbound_route_rule
    )

    # =====================================================
    # DEMAND SATISFACTION
    # =====================================================

    def demand_rule(m, r, o):

        delivered = sum(
            m.x[w, r, o] for w in m.W
        )

        return (
            delivered + m.u[r, o]
            == data["scenario_demand"][(r, o)]
        )

    model.demand_constraint = pyo.Constraint(
        model.R,
        model.O,
        rule=demand_rule
    )

    return model


# =========================================================
# 4. SOLVE MODEL
# =========================================================

def solve_model(model):

    solver = pyo.SolverFactory("highs")

    results = solver.solve(
        model,
        tee=False
    )

    model.results = results

    return results

# =========================================================
# 5. VALIDATE SOLUTION
# =========================================================

def validate_solution(model, data, tolerance=1e-5):

    OMEGA = data["OMEGA"]
    S = data["S"]
    W = data["W"]
    R = data["R"]

    max_demand_error = 0.0
    max_supplier_violation = 0.0
    max_warehouse_violation = 0.0
    max_flow_error = 0.0
    max_inbound_route_flow = 0.0
    max_outbound_route_flow = 0.0

    scenario_shortages = []
    scenario_costs = []

    # Validate every scenario
    for o in OMEGA:

        total_shortage = 0.0

        # Demand satisfaction
        for r in R:

            delivered = sum(
                pyo.value(model.x[w, r, o]) for w in W
            )

            shortage = pyo.value(model.u[r, o])

            demand = data["scenario_demand"][(r, o)]

            error = abs(delivered + shortage - demand)

            max_demand_error = max(max_demand_error, error)

            total_shortage += shortage

        scenario_shortages.append(total_shortage)

        # Supplier capacity
        for s in S:

            procured = sum(
                pyo.value(model.q[s, w, o]) for w in W
            )

            capacity = (
                data["supplier_capacity"][s]
                * data["supplier_available"][(s, o)]
            )

            violation = max(0.0, procured - capacity)

            max_supplier_violation = max(
                max_supplier_violation, violation
            )

        # Warehouse capacity and flow conservation
        for w in W:

            inbound_flow = sum(
                pyo.value(model.q[s, w, o]) for s in S
            )

            outbound_flow = sum(
                pyo.value(model.x[w, r, o]) for r in R
            )

            capacity = (
                data["warehouse_capacity"][w]
                * pyo.value(model.z[w])
                * data["warehouse_available"][(w, o)]
            )

            violation = max(0.0, inbound_flow - capacity)

            max_warehouse_violation = max(
                max_warehouse_violation, violation
            )

            flow_error = abs(inbound_flow - outbound_flow)

            max_flow_error = max(max_flow_error, flow_error)

        # Inbound route availability
        for s in S:
            for w in W:

                if data["inbound_available"][(s, w, o)] == 0:

                    flow = pyo.value(model.q[s, w, o])

                    max_inbound_route_flow = max(
                        max_inbound_route_flow, abs(flow)
                    )

        # Outbound route availability
        for w in W:
            for r in R:

                if data["outbound_available"][(w, r, o)] == 0:

                    flow = pyo.value(model.x[w, r, o])

                    max_outbound_route_flow = max(
                        max_outbound_route_flow, abs(flow)
                    )

        # Independently calculate scenario operating cost
        procurement_cost = sum(
            (
                data["supplier_cost"][s]
                + data["inbound_cost"][(s, w)]
            )
            * data["scenario_multiplier"][o]
            * pyo.value(model.q[s, w, o])
            for s in S
            for w in W
        )

        distribution_cost = sum(
            data["outbound_cost"][(w, r)]
            * data["scenario_multiplier"][o]
            * pyo.value(model.x[w, r, o])
            for w in W
            for r in R
        )

        shortage_cost = sum(
            data["shortage_penalty"][r]
            * pyo.value(model.u[r, o])
            for r in R
        )

        scenario_costs.append(
            procurement_cost + distribution_cost + shortage_cost
        )

    # Independently reconstruct the objective
    fixed_cost = sum(
        data["warehouse_fixed_cost"][w]
        * pyo.value(model.z[w])
        for w in W
    )

    independently_calculated_cost = (
        fixed_cost + sum(scenario_costs) / len(OMEGA)
    )

    solver_objective = pyo.value(model.objective)

    objective_error = abs(
        independently_calculated_cost - solver_objective
    )

    print("\n========== INDEPENDENT VALIDATION ==========")

    checks = {
        "Demand satisfaction": max_demand_error,
        "Supplier capacity": max_supplier_violation,
        "Warehouse capacity": max_warehouse_violation,
        "Flow conservation": max_flow_error,
        "Unavailable inbound routes": max_inbound_route_flow,
        "Unavailable outbound routes": max_outbound_route_flow,
        "Objective reconstruction": objective_error,
    }

    for name, error in checks.items():

        status = "PASS" if error <= tolerance else "FAIL"

        print(
            f"{name}: {status} | Maximum error: {error:.8f}"
        )

    # Risk and service-level statistics
    total_demand = sum(data["scenario_demand"].values())

    total_shortage = sum(scenario_shortages)

    total_unmet_percentage = (
        total_shortage / total_demand * 100
        if total_demand else 0
    )

    zero_shortage_scenarios = sum(
        shortage <= tolerance
        for shortage in scenario_shortages
    )

    print("\n========== SERVICE LEVEL ==========")

    print(
        "Average shortage per scenario:",
        round(total_shortage / len(OMEGA), 2)
    )

    print(
        "Maximum scenario shortage:",
        round(max(scenario_shortages), 2)
    )

    print(
        "Unmet demand percentage:",
        round(total_unmet_percentage, 4), "%"
    )

    print(
        "Scenarios with zero shortage:",
        zero_shortage_scenarios,
        "/",
        len(OMEGA)
    )

    print("\n========== COST VALIDATION ==========")

    print(
        "Solver objective:",
        round(solver_objective, 2)
    )

    print(
        "Independently calculated objective:",
        round(independently_calculated_cost, 2)
    )

    all_passed = all(
        error <= tolerance for error in checks.values()
    )

    print(
        "\nOVERALL VALIDATION:",
        "PASSED" if all_passed else "FAILED"
    )

    return all_passed

# =========================================================
# 6. MAIN
# =========================================================

if __name__ == "__main__":

    raw_data = load_data()
    data = prepare_data(raw_data)
    print("Suppliers:", data["S"])
    print("Warehouses:", data["W"])
    print("Regions:", data["R"])
    print("Scenarios:", len(data["OMEGA"]))

    model = build_model(data)

    print("\nModel constructed successfully.")

    results = solve_model(model)

    print("\n========== SOLVER STATUS ==========")
    print("Status:", results.solver.status)
    print("Termination:", results.solver.termination_condition)

    if results.solver.termination_condition == pyo.TerminationCondition.optimal:

        print("\n========== STOCHASTIC RESULTS ==========")

        print(
            "Expected total cost:",
            round(pyo.value(model.objective), 2)
        )

        print("\nWarehouse opening decisions:")

        for w in model.W:
            print(w, round(pyo.value(model.z[w])))

        validate_solution(model, data)

    else:
        print("Model did not reach an optimal solution.")
