
import numpy as np
import pandas as pd
from pathlib import Path


def generate_scenarios(
    suppliers,
    regions,
    inbound_costs,
    outbound_costs,
    n_scenarios=500,
    seed=42
):
    rng = np.random.default_rng(seed)
    scenarios = []

    for scenario_id in range(n_scenarios):

        # Demand uncertainty
        sigma = 0.15

        demand_multiplier = rng.lognormal(
            mean=-(sigma ** 2) / 2,
            sigma=sigma
        )

        cost_multiplier = rng.choice(
            [1.00, 1.05, 1.15],
            p=[0.70, 0.20, 0.10]
        )


        for _, region in regions.iterrows():
            demand = max(
                0,
                int(round(
                    region["expected_demand"]
                    * demand_multiplier
                ))
            )

            scenarios.append({
                "scenario_id": scenario_id,
                "entity_type": "region",
                "entity_id": region["region_id"],
                "demand": demand,
                "available": 1,
                "cost_multiplier": cost_multiplier
            })

        # Supplier disruption
        for _, supplier in suppliers.iterrows():
            failed = rng.random() < supplier["failure_probability"]

            scenarios.append({
                "scenario_id": scenario_id,
                "entity_type": "supplier",
                "entity_id": supplier["supplier_id"],
                "demand": np.nan,
                "available": int(not failed),
                "cost_multiplier": cost_multiplier
            })

        for warehouse_id in ["W1", "W2"]:
            failed = rng.random() < 0.03

            scenarios.append({
                "scenario_id": scenario_id,
                "entity_type": "warehouse",
                "entity_id": warehouse_id,
                "demand": np.nan,
                "available": int(not failed),
                "cost_multiplier": 1.0
            })

        # Transportation disruptions
        for _, route in inbound_costs.iterrows():
            failed = rng.random() < 0.05

            scenarios.append({
                "scenario_id": scenario_id,
                "entity_type": "inbound_route",
                "entity_id": (
                    f'{route["supplier_id"]}_'
                    f'{route["warehouse_id"]}'
                ),
                "demand": np.nan,
                "available": int(not failed),
                "cost_multiplier": cost_multiplier
            })

        for _, route in outbound_costs.iterrows():
            failed = rng.random() < 0.05

            scenarios.append({
                "scenario_id": scenario_id,
                "entity_type": "outbound_route",
                "entity_id": (
                    f'{route["warehouse_id"]}_'
                    f'{route["region_id"]}'
                ),
                "demand": np.nan,
                "available": int(not failed),
                "cost_multiplier": cost_multiplier
            })

    return pd.DataFrame(scenarios)


if __name__ == "__main__":
    suppliers = pd.read_csv("data/raw/suppliers.csv")
    regions = pd.read_csv("data/raw/regions.csv")
    inbound = pd.read_csv("data/raw/inbound_costs.csv")
    outbound = pd.read_csv("data/raw/outbound_costs.csv")

    scenarios = generate_scenarios(
        suppliers,
        regions,
        inbound,
        outbound,
        n_scenarios=500,
        seed=42
    )

    Path("data/scenarios").mkdir(exist_ok=True)

    scenarios.to_csv(
        "data/scenarios/monte_carlo_scenarios.csv",
        index=False
    )

    print("Total scenarios:", scenarios["scenario_id"].nunique())
    print(scenarios.head(15))
