
# Risk Analysis and Disruption Recovery

## 1. Objective

Evaluate supply-chain performance under uncertain demand,
supplier failures, warehouse failures, and transportation
disruptions. Develop a recovery strategy using emergency
procurement and backup warehouse capacity.

## 2. Risk Analysis

Generated 500 Monte Carlo scenarios.

Evaluated:
- Total operating and fixed costs
- Unmet demand
- Service level
- Supplier failures
- Warehouse failures
- Inbound and outbound route failures

Key findings:
- Supplier capacity failures can create substantial shortages.
- Simultaneous warehouse failures can cause zero service.
- Demand surges amplify capacity-related shortages.
- Combined supplier and warehouse disruptions are particularly
  damaging.

## 3. Recovery Strategy

Added:
- Emergency supplier with configurable capacity and cost.
- Backup warehouse with configurable capacity and activation cost.
- Scenario-specific emergency activation decisions.
- Backup fulfillment alongside the regular warehouse network.

Both regular warehouses remain open in the recovery model.

## 4. Baseline vs Recovery
---------------------------------------------------
|          Metric         |  Baseline |  Recovery |
---------------------------------------------------
| Expected cost           | 496880.12 | 474907.23 |
| Average service level   | 91.68%    | 99.57%    |
| Average shortage        | 269.37    | 16.72     |
| Maximum shortage        | 3164      | 1664      |
| Zero-shortage scenarios | 334       | 468       |
| Zero-service scenarios  | 3         | 0         |
---------------------------------------------------

Expected cost reduction: 4.42%.

Average shortage reduction: 93.79%.

Service-level improvement: 7.89 percentage points.

## 5. Recovery Resource Utilization

- Emergency supplier activations: 120
- Emergency supplier units: 87,950
- Backup warehouse activations: 43
- Backup warehouse units: 42,504
- Backup capacity utilization across all scenarios: 2.83%

## 6. VaR and CVaR Analysis

Confidence level: 95%.

Number of scenarios: 500.

Worst-tail observations: 25.
------------------------------------------
|     Metric    |  Baseline  | Recovery  |
------------------------------------------
| Expected cost | 496880.12  | 474907.23 |
| 95% VaR       | 713308.37  | 599635.50 |
| 95% CVaR      | 842375.92  | 692505.11 |
| Maximum cost  | 1073886.70 | 970043.55 |
------------------------------------------

CVaR reduction: 17.79%.

VaR reduction: 15.94%.

Maximum scenario cost reduction: 9.67%.

CVaR is calculated as the average cost of the 25 most
expensive scenarios.

## 7. Validation

Independent recovery validation passed:

- Demand balance
- Regular supplier capacity
- Regular warehouse capacity
- Backup warehouse capacity
- Emergency supplier capacity
- Regular warehouse flow balance
- Backup warehouse flow balance
- Unavailable regular inbound routes
- Unavailable regular outbound routes
- Objective reconstruction

Solver termination: Optimal within configured 0.01% MIP gap tolerance.

## 8. Limitations

- All datasets and costs are synthetic assumptions.
- Emergency supplier and backup warehouse availability
  are assumed reliable.
- Backup connections are assumed available.
- Route capacity constraints are not modeled.
- Operational decisions adapt after the scenario is observed.
- CVaR is currently a post-optimization evaluation metric,
  not part of the optimization objective.
- The empirical results depend on the selected scenario
  distribution and random seed.

## 9. Conclusion

The recovery strategy improves expected cost, service reliability,
and tail-risk performance in the synthetic experiment.

The largest relative improvement is in 95% CVaR, indicating
that recovery options are particularly useful under severe
disruptions.

The next step is out-of-sample evaluation to test whether these
improvements generalize to unseen scenarios.
