
from pathlib import Path

import pandas as pd
import pyomo.environ as pyo


# --------------------------------------------------
# 1. PROJECT PATHS
# --------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data" / "raw"
RESULTS_DIR = PROJECT_ROOT / "results"


# --------------------------------------------------
# 2. LOAD DATA
# --------------------------------------------------

def load_data():
    return {
        "suppliers": pd.read_csv(DATA_DIR / "suppliers.csv"),
        "warehouses": pd.read_csv(DATA_DIR / "warehouses.csv"),
        "regions": pd.read_csv(DATA_DIR / "regions.csv"),
        "inbound_costs": pd.read_csv(DATA_DIR / "inbound_costs.csv"),
        "outbound_costs": pd.read_csv(DATA_DIR / "outbound_costs.csv"),
    }


# --------------------------------------------------
# 3. BUILD OPTIMIZATION MODEL
# --------------------------------------------------

def build_model(data):

    suppliers = data["suppliers"]
    warehouses = data["warehouses"]
    regions = data["regions"]
    inbound = data["inbound_costs"]
    outbound = data["outbound_costs"]

    # Sets
    S = suppliers["supplier_id"].tolist()
    W = warehouses["warehouse_id"].tolist()
    R = regions["region_id"].tolist()

    # Parameters
    supplier_capacity = suppliers.set_index(
        "supplier_id"
    )["capacity"].to_dict()

    supplier_cost = suppliers.set_index(
        "supplier_id"
    )["unit_cost"].to_dict()

    warehouse_capacity = warehouses.set_index(
        "warehouse_id"
    )["capacity"].to_dict()

    warehouse_fixed_cost = warehouses.set_index(
        "warehouse_id"
    )["fixed_cost"].to_dict()

    demand = regions.set_index(
        "region_id"
    )["expected_demand"].to_dict()

    inbound_cost = {
        (row.supplier_id, row.warehouse_id): row.transport_cost
        for row in inbound.itertuples()
    }

    outbound_cost = {
        (row.warehouse_id, row.region_id): row.transport_cost
        for row in outbound.itertuples()
    }

    # Create model
    model = pyo.ConcreteModel(name="NexSupply_Deterministic_MILP")

    # Sets
    model.S = pyo.Set(initialize=S)
    model.W = pyo.Set(initialize=W)
    model.R = pyo.Set(initialize=R)

    # Parameters
    model.supplier_capacity = pyo.Param(
        model.S, initialize=supplier_capacity
    )

    model.supplier_cost = pyo.Param(
        model.S, initialize=supplier_cost
    )

    model.warehouse_capacity = pyo.Param(
        model.W, initialize=warehouse_capacity
    )

    model.warehouse_fixed_cost = pyo.Param(
        model.W, initialize=warehouse_fixed_cost
    )

    model.demand = pyo.Param(
        model.R, initialize=demand
    )

    model.inbound_cost = pyo.Param(
        model.S, model.W, initialize=inbound_cost
    )

    model.outbound_cost = pyo.Param(
        model.W, model.R, initialize=outbound_cost
    )

    # Decision variables
    model.procurement = pyo.Var(
        model.S, model.W, domain=pyo.NonNegativeReals
    )

    model.distribution = pyo.Var(
        model.W, model.R, domain=pyo.NonNegativeReals
    )

    model.warehouse_open = pyo.Var(
        model.W, domain=pyo.Binary
    )

    # Objective function
    def total_cost_rule(m):
        procurement_cost = sum(
            (m.supplier_cost[s] + m.inbound_cost[s, w])
            * m.procurement[s, w]
            for s in m.S for w in m.W
        )

        distribution_cost = sum(
            m.outbound_cost[w, r] * m.distribution[w, r]
            for w in m.W for r in m.R
        )

        warehouse_cost = sum(
            m.warehouse_fixed_cost[w] * m.warehouse_open[w]
            for w in m.W
        )

        return (
            procurement_cost
            + distribution_cost
            + warehouse_cost
        )

    model.total_cost = pyo.Objective(
        rule=total_cost_rule,
        sense=pyo.minimize
    )

    # Constraint 1: Supplier capacity
    def supplier_capacity_rule(m, s):
        return sum(
            m.procurement[s, w] for w in m.W
        ) <= m.supplier_capacity[s]

    model.supplier_constraint = pyo.Constraint(
        model.S, rule=supplier_capacity_rule
    )

    # Constraint 2: Warehouse capacity
    def warehouse_capacity_rule(m, w):
        return sum(
            m.procurement[s, w] for s in m.S
        ) <= m.warehouse_capacity[w] * m.warehouse_open[w]

    model.warehouse_constraint = pyo.Constraint(
        model.W, rule=warehouse_capacity_rule
    )

    # Constraint 3: Flow conservation
    def flow_conservation_rule(m, w):
        incoming = sum(
            m.procurement[s, w] for s in m.S
        )

        outgoing = sum(
            m.distribution[w, r] for r in m.R
        )

        return incoming == outgoing

    model.flow_constraint = pyo.Constraint(
        model.W, rule=flow_conservation_rule
    )

    # Constraint 4: Customer demand
    def demand_rule(m, r):
        return sum(
            m.distribution[w, r] for w in m.W
        ) == m.demand[r]

    model.demand_constraint = pyo.Constraint(
        model.R, rule=demand_rule
    )

    return model


# --------------------------------------------------
# 4. SOLVE MODEL
# --------------------------------------------------

def solve_model(model):

    solver = pyo.SolverFactory("highs")

    if not solver.available():
        raise RuntimeError("HiGHS solver is not available.")

    results = solver.solve(model, tee=False)

    if results.solver.termination_condition != pyo.TerminationCondition.optimal:
        raise RuntimeError(
            f"Optimization failed: "
            f"{results.solver.termination_condition}"
        )

    model.results = results
    return results


# --------------------------------------------------
# 5. EXTRACT RESULTS
# --------------------------------------------------

def save_results(model):

    RESULTS_DIR.mkdir(parents=True, exist_ok=True)

    procurement_rows = []

    for s, w in model.procurement:
        quantity = pyo.value(model.procurement[s, w])

        if quantity > 1e-6:
            procurement_rows.append({
                "supplier_id": s,
                "warehouse_id": w,
                "quantity": quantity
            })

    distribution_rows = []

    for w, r in model.distribution:
        quantity = pyo.value(model.distribution[w, r])

        if quantity > 1e-6:
            distribution_rows.append({
                "warehouse_id": w,
                "region_id": r,
                "quantity": quantity
            })

    warehouse_rows = []

    for w in model.W:
        warehouse_rows.append({
            "warehouse_id": w,
            "is_open": int(round(
                pyo.value(model.warehouse_open[w])
            ))
        })

    pd.DataFrame(procurement_rows).to_csv(
        RESULTS_DIR / "deterministic_procurement.csv",
        index=False
    )

    pd.DataFrame(distribution_rows).to_csv(
        RESULTS_DIR / "deterministic_distribution.csv",
        index=False
    )

    pd.DataFrame(warehouse_rows).to_csv(
        RESULTS_DIR / "deterministic_warehouses.csv",
        index=False
    )

    total_cost = pyo.value(model.total_cost)

    print("\n========== OPTIMIZATION RESULTS ==========")
    print(f"Minimum total cost: Rs. {total_cost:,.2f}")

    print("\nProcurement decisions:")
    print(pd.DataFrame(procurement_rows))

    print("\nDistribution decisions:")
    print(pd.DataFrame(distribution_rows))

    print("\nWarehouse decisions:")
    print(pd.DataFrame(warehouse_rows))

    print("\nResults saved in:", RESULTS_DIR)


# --------------------------------------------------
# 6. MAIN EXECUTION
# --------------------------------------------------

if __name__ == "__main__":

    data = load_data()

    model = build_model(data)

    solve_model(model)

    save_results(model)
