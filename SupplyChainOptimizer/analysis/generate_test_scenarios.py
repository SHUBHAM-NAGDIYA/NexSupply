from pathlib import Path
import sys
import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parents[1]

# Add project root to Python import path
sys.path.insert(0, str(PROJECT_ROOT))

from simulation.scenario_generator import generate_scenarios

RAW_DIR = PROJECT_ROOT / "data" / "raw"
OUTPUT_DIR = PROJECT_ROOT / "data" / "scenarios"


def main():
    suppliers = pd.read_csv(RAW_DIR / "suppliers.csv")
    regions = pd.read_csv(RAW_DIR / "regions.csv")
    inbound = pd.read_csv(RAW_DIR / "inbound_costs.csv")
    outbound = pd.read_csv(RAW_DIR / "outbound_costs.csv")

    test_scenarios = generate_scenarios(
        suppliers=suppliers,
        regions=regions,
        inbound_costs=inbound,
        outbound_costs=outbound,
        n_scenarios=1000,
        seed=2027
    )

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    output_path = OUTPUT_DIR / "out_of_sample_scenarios.csv"
    test_scenarios.to_csv(output_path, index=False)

    print("========== TEST SCENARIO GENERATION ==========")
    print("Scenario count:", test_scenarios["scenario_id"].nunique())
    print("Total rows:", len(test_scenarios))
    print("Random seed: 2027")
    print("Saved:", output_path)

    print("\nEntity counts:")
    print(test_scenarios["entity_type"].value_counts())

    print("\nRegional demand summary:")
    demand = test_scenarios[
        test_scenarios["entity_type"] == "region"
    ]

    print(
        demand.groupby("entity_id")["demand"]
        .agg(["mean", "std", "min", "max"])
        .round(2)
    )

    # Reproducibility check
    repeat = generate_scenarios(
        suppliers=suppliers,
        regions=regions,
        inbound_costs=inbound,
        outbound_costs=outbound,
        n_scenarios=1000,
        seed=2027
    )

    print(
        "\nReproducibility:",
        "PASS" if test_scenarios.equals(repeat) else "FAIL"
    )


if __name__ == "__main__":
    main()
