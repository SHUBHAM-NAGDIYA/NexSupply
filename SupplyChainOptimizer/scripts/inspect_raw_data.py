import pandas as pd

files = {
    "suppliers": "data/raw/suppliers.csv",
    "warehouses": "data/raw/warehouses.csv",
    "regions": "data/raw/regions.csv",
    "inbound_costs": "data/raw/inbound_costs.csv",
    "outbound_costs": "data/raw/outbound_costs.csv",
}

for name, path in files.items():

    df = pd.read_csv(path)

    print(f"\n========== {name.upper()} ==========")

    print("Columns:", df.columns.tolist())

    print("\nFirst 5 rows:")
    print(df.head().to_string(index=False))