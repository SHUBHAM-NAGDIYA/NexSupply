
from pathlib import Path
import pandas as pd

DATA_DIR = Path("data/raw")
DATA_DIR.mkdir(parents=True, exist_ok=True)


def create_base_data():

    suppliers = pd.DataFrame({
        "supplier_id": ["S1", "S2", "S3"],
        "capacity": [1200, 1000, 1500],
        "unit_cost": [100, 105, 98],
        "failure_probability": [0.05, 0.08, 0.12]
    })

    warehouses = pd.DataFrame({
        "warehouse_id": ["W1", "W2"],
        "capacity": [1800, 2200],
        "fixed_cost": [50000, 60000]
    })

    regions = pd.DataFrame({
        "region_id": ["R1", "R2", "R3", "R4", "R5"],
        "expected_demand": [500, 700, 400, 600, 800],
        "shortage_penalty": [250, 250, 300, 250, 300]
    })

    inbound_costs = pd.DataFrame([
        ("S1", "W1", 8), ("S1", "W2", 12),
        ("S2", "W1", 10), ("S2", "W2", 7),
        ("S3", "W1", 6), ("S3", "W2", 9)
    ], columns=["supplier_id", "warehouse_id", "transport_cost"])

    outbound_costs = pd.DataFrame([
        ("W1", "R1", 5), ("W1", "R2", 8),
        ("W1", "R3", 6), ("W1", "R4", 12),
        ("W1", "R5", 15),
        ("W2", "R1", 12), ("W2", "R2", 7),
        ("W2", "R3", 10), ("W2", "R4", 6),
        ("W2", "R5", 5)
    ], columns=["warehouse_id", "region_id", "transport_cost"])

    datasets = {
        "suppliers": suppliers,
        "warehouses": warehouses,
        "regions": regions,
        "inbound_costs": inbound_costs,
        "outbound_costs": outbound_costs
    }

    for name, df in datasets.items():
        df.to_csv(DATA_DIR / f"{name}.csv", index=False)

    return datasets


if __name__ == "__main__":
    datasets = create_base_data()

    for name, df in datasets.items():
        print(f"\n{name.upper()}")
        print(df)
