
import pandas as pd

baseline = pd.read_csv(
    "evaluation/scenario_performance.csv"
)

recovery = pd.read_csv(
    "evaluation/recovery_scenario_performance.csv"
)

comparison = baseline.merge(
    recovery,
    on="scenario_id",
    suffixes=("_baseline", "_recovery")
)

# Calculate improvement
comparison["shortage_reduction"] = (
    comparison["unmet_demand_baseline"]
    - comparison["unmet_demand_recovery"]
)

comparison["service_improvement"] = (
    comparison["service_level_pct_recovery"]
    - comparison["service_level_pct_baseline"]
)

# =====================================
# OVERALL COMPARISON
# =====================================

print("\n========== OVERALL RECOVERY IMPACT ==========")

print(
    "Average shortage reduction:",
    round(comparison["shortage_reduction"].mean(), 2)
)

print(
    "Average service improvement:",
    round(comparison["service_improvement"].mean(), 2),
    "percentage points"
)

print(
    "Scenarios with improved service:",
    (comparison["service_improvement"] > 1e-5).sum()
)

print(
    "Scenarios with unchanged service:",
    (comparison["service_improvement"].abs() <= 1e-5).sum()
)

print(
    "Scenarios with worse service:",
    (comparison["service_improvement"] < -1e-5).sum()
)

# =====================================
# WORST RECOVERY SCENARIOS
# =====================================

print("\n========== WORST 10 RECOVERY SCENARIOS ==========")

print(
    comparison.nlargest(10, "unmet_demand_recovery")[
        [
            "scenario_id",
            "total_demand_baseline",
            "unmet_demand_baseline",
            "unmet_demand_recovery",
            "shortage_reduction",
            "service_level_pct_recovery",
            "emergency_quantity",
            "emergency_activated"
        ]
    ].to_string(index=False)
)

# =====================================
# IMPORTANT SCENARIOS
# =====================================

print("\n========== SELECTED SCENARIOS ==========")

selected = comparison[
    comparison["scenario_id"].isin([35, 57, 102, 238, 318])
]

print(
    selected[
        [
            "scenario_id",
            "unmet_demand_baseline",
            "unmet_demand_recovery",
            "shortage_reduction",
            "emergency_quantity",
            "emergency_activated"
        ]
    ].to_string(index=False)
)

# =====================================
# SAVE COMPARISON
# =====================================

comparison.to_csv(
    "evaluation/baseline_vs_recovery.csv",
    index=False
)

print("\nSaved evaluation/baseline_vs_recovery.csv")
