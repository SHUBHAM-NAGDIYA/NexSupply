
import pandas as pd


def test_base_data():
    suppliers = pd.read_csv("data/raw/suppliers.csv")
    warehouses = pd.read_csv("data/raw/warehouses.csv")
    regions = pd.read_csv("data/raw/regions.csv")

    assert len(suppliers) == 3
    assert len(warehouses) == 2
    assert len(regions) == 5

    assert suppliers["supplier_id"].is_unique
    assert warehouses["warehouse_id"].is_unique
    assert regions["region_id"].is_unique

    assert (suppliers["capacity"] > 0).all()
    assert (warehouses["capacity"] > 0).all()
    assert (regions["expected_demand"] > 0).all()


def test_scenario_data():
    scenarios = pd.read_csv(
        "data/scenarios/monte_carlo_scenarios.csv"
    )

    assert scenarios["scenario_id"].nunique() == 500
    assert scenarios["available"].isin([0, 1]).all()




def test_scenario_structure():
    df = pd.read_csv(
        "data/scenarios/monte_carlo_scenarios.csv"
    )

    assert df["scenario_id"].nunique() == 500

    expected_counts = {
        "region": 2500,
        "supplier": 1500,
        "inbound_route": 3000,
        "outbound_route": 5000,
        "warehouse": 1000
    }

    assert df["entity_type"].value_counts().to_dict() == expected_counts


def test_cost_multiplier_consistency():
    df = pd.read_csv(
        "data/scenarios/monte_carlo_scenarios.csv"
    )

    applicable = df[
        df["entity_type"].isin([
            "supplier",
            "inbound_route",
            "outbound_route"
        ])
    ]

    assert (
        applicable.groupby("scenario_id")["cost_multiplier"]
        .nunique() == 1
    ).all()


def test_warehouse_availability():
    df = pd.read_csv(
        "data/scenarios/monte_carlo_scenarios.csv"
    )

    warehouses = df[df["entity_type"] == "warehouse"]

    assert len(warehouses) == 1000
    assert warehouses["available"].isin([0, 1]).all()