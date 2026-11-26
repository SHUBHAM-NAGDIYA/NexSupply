
from pathlib import Path

import pandas as pd
import numpy as np


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parents[1]
EVALUATION_DIR = BASE_DIR / "evaluation"

BASELINE_FILE = EVALUATION_DIR / "scenario_performance.csv"
RECOVERY_FILE = EVALUATION_DIR / "backup_recovery_scenario_performance.csv"

CONFIDENCE_LEVEL = 0.95
TAIL_SCENARIOS = 25

# Both regular warehouses are fixed open in the recovery model.
RECOVERY_FIXED_COST = 110_000


# --------------------------------------------------
# LOAD DATA
# --------------------------------------------------

baseline = pd.read_csv(BASELINE_FILE)
recovery = pd.read_csv(RECOVERY_FILE)

# Baseline already contains fixed cost in total_cost.
baseline_costs = baseline["total_cost"].astype(float)

# Recovery operating cost excludes regular warehouse fixed cost.
recovery_costs = (
    recovery["operating_cost"].astype(float)
    + RECOVERY_FIXED_COST
)


# --------------------------------------------------
# CALCULATE RISK METRICS
# --------------------------------------------------

def calculate_risk_metrics(costs, confidence=0.95):

    costs = np.asarray(costs, dtype=float)

    if len(costs) == 0:
        raise ValueError("Cost array is empty.")

    if not np.isfinite(costs).all():
        raise ValueError("Cost array contains invalid values.")

    sorted_costs = np.sort(costs)

    # Empirical percentile.
    var = np.quantile(costs, confidence)

    # Average of the worst 5% of scenarios.
    tail_count = int(round((1 - confidence) * len(costs)))
    tail_count = max(1, tail_count)
    worst_scenarios = sorted_costs[-tail_count:]

    cvar = worst_scenarios.mean()

    return {
        "expected_cost": costs.mean(),
        "var_95": var,
        "cvar_95": cvar,
        "worst_scenario_cost": costs.max(),
        "worst_5_percent_average": cvar,
        "tail_scenario_count": tail_count,
    }


baseline_risk = calculate_risk_metrics(
    baseline_costs,
    CONFIDENCE_LEVEL
)

recovery_risk = calculate_risk_metrics(
    recovery_costs,
    CONFIDENCE_LEVEL
)


# --------------------------------------------------
# COMPARISON
# --------------------------------------------------

comparison = pd.DataFrame({
    "metric": [
        "Expected Cost",
        "95% VaR",
        "95% CVaR",
        "Worst Scenario Cost",
    ],
    "baseline": [
        baseline_risk["expected_cost"],
        baseline_risk["var_95"],
        baseline_risk["cvar_95"],
        baseline_risk["worst_scenario_cost"],
    ],
    "recovery": [
        recovery_risk["expected_cost"],
        recovery_risk["var_95"],
        recovery_risk["cvar_95"],
        recovery_risk["worst_scenario_cost"],
    ],
})

comparison["absolute_change"] = (
    comparison["recovery"] - comparison["baseline"]
)

comparison["improvement_pct"] = (
    (comparison["baseline"] - comparison["recovery"])
    / comparison["baseline"] * 100
)


# --------------------------------------------------
# WORST 25 SCENARIOS
# --------------------------------------------------

baseline_tail = baseline[
    ["scenario_id", "total_cost", "unmet_demand", "service_level_pct"]
].copy()

baseline_tail["strategy"] = "Baseline"

recovery_tail = recovery[
    ["scenario_id", "unmet_demand", "service_level_pct"]
].copy()

recovery_tail["total_cost"] = recovery_costs.values
recovery_tail["strategy"] = "Recovery"

recovery_tail = recovery_tail[
    ["scenario_id", "total_cost", "unmet_demand", "service_level_pct", "strategy"]
]

baseline_tail = baseline_tail[
    ["scenario_id", "total_cost", "unmet_demand", "service_level_pct", "strategy"]
]

worst_scenarios = pd.concat(
    [baseline_tail, recovery_tail],
    ignore_index=True
)

worst_scenarios = worst_scenarios.sort_values(
    ["strategy", "total_cost"],
    ascending=[True, False]
)

worst_25 = (
    worst_scenarios
    .groupby("strategy", group_keys=False)
    .head(TAIL_SCENARIOS)
)

# --------------------------------------------------
# SAVE REPORTS
# --------------------------------------------------

comparison.to_csv(
    EVALUATION_DIR / "cvar_comparison.csv",
    index=False
)

worst_25.to_csv(
    EVALUATION_DIR / "worst_25_risk_scenarios.csv",
    index=False
)


# --------------------------------------------------
# DISPLAY RESULTS
# --------------------------------------------------

print("\n========== 95% VaR AND CVaR ANALYSIS ==========")

print(f"Confidence level: {CONFIDENCE_LEVEL * 100:.0f}%")
print(f"Tail scenarios: {TAIL_SCENARIOS}")

print("\nBASELINE RISK")
for key, value in baseline_risk.items():
    print(f"{key}: {value:,.2f}" if isinstance(value, (int, float)) else value)

print("\nRECOVERY RISK")
for key, value in recovery_risk.items():
    print(f"{key}: {value:,.2f}" if isinstance(value, (int, float)) else value)

print("\n========== COMPARISON ==========")
print(comparison.to_string(index=False, float_format=lambda x: f"{x:,.2f}"))

print("\nSaved:")
print("evaluation/cvar_comparison.csv")
print("evaluation/worst_25_risk_scenarios.csv")


print(f"Expected tail observations: {TAIL_SCENARIOS}")
print(f"Actual tail observations: {baseline_risk['tail_scenario_count']}")
print(f"Actual recovery tail observations: {recovery_risk['tail_scenario_count']}")