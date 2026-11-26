# NexSupply — Stochastic Supply Chain Network Optimization

**An optimization-driven decision support system for supply chain network design, disruption management, and risk-aware recovery.**

NexSupply is an operations research and data science project that models supply chain uncertainty and evaluates how businesses can design resilient distribution networks while balancing operational costs, demand fulfillment, and disruption risks.

The project combines stochastic optimization, Monte Carlo simulation, mathematical programming, and risk analysis to support strategic supply chain decisions.

---

## Project Overview

Traditional supply chain optimization often relies on deterministic assumptions: fixed demand, stable supplier availability, and predictable transportation costs.

Real-world supply chains operate under uncertainty. Supplier disruptions, transportation failures, and fluctuating demand can significantly increase costs and reduce service levels.

NexSupply addresses these challenges through a stochastic supply chain optimization framework.

The system evaluates multiple possible operating scenarios and compares network decisions under normal and disrupted conditions.

### Key Objectives

- Optimize supply chain network design.
- Evaluate uncertainty in demand, costs, and supplier availability.
- Minimize expected operational costs.
- Measure shortage and service-level risks.
- Develop recovery strategies for supply chain disruptions.
- Evaluate financial risk using Value at Risk (VaR) and Conditional Value at Risk (CVaR).

---

## System Architecture

The initial optimization network consists of:

| Component | Quantity |
|---|---:|
| Suppliers | 3 |
| Warehouses | 2 |
| Customer regions | 5 |
| Products | 1 |
| Planning periods | 1 |

The model considers supplier procurement, warehouse distribution, customer demand, and disruption scenarios.

---

## Technical Stack

| Category | Technologies |
|---|---|
| Programming | Python |
| Data Processing | Pandas, NumPy |
| Optimization | Pyomo |
| Optimization Solver | HiGHS |
| Simulation | Monte Carlo Simulation |
| API Layer | FastAPI |
| Database | Oracle Database 26ai |
| Testing | Pytest |

---

## Core Features

### 1. Synthetic Supply Chain Data Generation

The project uses synthetic supply chain data to model:

- Suppliers and their procurement capacities.
- Warehouse capacities.
- Supplier-to-warehouse transportation lanes.
- Warehouse-to-region distribution lanes.
- Product demand across customer regions.
- Scenario-dependent supplier and transportation availability.

### 2. Monte Carlo Scenario Simulation

Monte Carlo simulation generates multiple possible operating conditions to represent uncertainty.

The stochastic model evaluates 500 scenarios with scenario-dependent demand and supply chain availability.

### 3. Deterministic Optimization

A deterministic optimization model provides a baseline for evaluating network design decisions under fixed assumptions.

### 4. Two-Stage Stochastic Optimization

The stochastic model separates decisions into two stages:

**First-stage decisions**
- Warehouse opening decisions.
- Strategic network design.

**Second-stage decisions**
- Procurement quantities.
- Distribution quantities.
- Unmet demand or shortage quantities.

The second-stage decisions adapt to the realized operating scenario.

### 5. Disruption Recovery Optimization

The recovery model introduces additional emergency resources:

- Emergency supplier capacity.
- Backup warehouse capacity.
- Emergency procurement costs.
- Backup warehouse activation costs.
- Additional transportation and handling costs.

The objective is to improve service levels while controlling the additional cost of recovery.

### 6. Supply Chain Risk Analysis

The project evaluates financial risk using:

- Expected operational cost.
- Value at Risk (VaR).
- Conditional Value at Risk (CVaR).
- Maximum scenario cost.
- Average and maximum shortages.
- Demand fulfillment and service levels.

---

## Optimization Results

### Stochastic Optimization

The stochastic optimization model was evaluated using 500 scenarios.

| Metric | Result |
|---|---:|
| Scenarios | 500 |
| Solver status | Optimal |
| Optimization objective | ₹496,880.12 |
| Solve time | Approximately 1.39–1.63 seconds |
| Binary variables | 2 |
| Zero-shortage scenarios | 334 |
| Average shortage | 269.37 |
| Maximum shortage | 3,164 |
| Unmet demand | 8.9815% |

Both warehouses were selected in the optimal network design.

### Disruption Recovery Comparison

The recovery strategy was evaluated against the baseline stochastic solution.

| Metric | Baseline | Recovery |
|---|---:|---:|
| Expected cost | ₹496,880.12 | ₹474,907.23 |
| Service level | 91.68% | 99.57% |
| Average shortage | 269.37 | 16.72 |
| Maximum shortage | 3,164 | 1,664 |
| Zero-shortage scenarios | 334 | 468 |

**Key improvements**

- Expected cost reduced by approximately 4.42%.
- Average shortage reduced by approximately 93.79%.
- Service level improved by 7.89 percentage points.
- Zero-shortage scenarios increased from 334 to 468.

These results demonstrate the potential value of emergency sourcing and backup distribution capacity under the modeled assumptions.

### Financial Risk Analysis

| Risk Metric | Baseline | Recovery |
|---|---:|---:|
| 95% VaR | ₹713,308.37 | ₹599,635.50 |
| 95% CVaR | ₹842,375.92 | ₹692,505.11 |
| Maximum scenario cost | ₹1,073,886.70 | ₹970,043.55 |

The recovery strategy reduced:

- 95% VaR by approximately 15.94%.
- 95% CVaR by approximately 17.79%.
- Maximum scenario cost by approximately 9.67%.

**Note:** CVaR is currently used as a post-optimization risk evaluation metric, rather than as part of the optimization objective.

---

## Model Validation and Testing

The optimization model includes validation checks for:

- Demand balance.
- Supplier capacity constraints.
- Warehouse capacity constraints.
- Backup warehouse capacity.
- Emergency supplier capacity.
- Material flow consistency.
- Unavailable supplier and transportation routes.
- Objective function reconstruction.

All recorded validation checks passed, with a maximum validation error of zero.

Automated test results:

```text
Command:
python -m pytest tests/test_stochastic.py -v

Result:
9 passed in 11.51s
```

---

## Database Design

The initial database design contains 12 core tables:

1. `suppliers`
2. `warehouses`
3. `regions`
4. `products`
5. `supplier_products`
6. `supplier_warehouse_lanes`
7. `warehouse_region_lanes`
8. `demand`
9. `scenarios`
10. `scenario_supplier_status`
11. `scenario_lane_status`
12. `scenario_demand`

The planned database is `supply_chain_db`, using Oracle Database 26ai.

Database integration and constraint verification should be considered separate implementation milestones until completed and tested.

---

## Project Structure

The repository currently contains the main project directory:

```text
NexSupply/
│
└── SupplyChainOptimizer/
    ├── optimization/
    │   └── stochastic.py
    │
    ├── simulation/
    │   └── scenario_generator.py
    │
    └── tests/
        └── test_stochastic.py
```

Additional application and database components may be added as development progresses.

---

## Current Limitations

The current model is an initial research and portfolio implementation. Its assumptions include:

- One product and one planning period.
- Synthetic input data rather than live enterprise data.
- Equal probability assigned to scenarios.
- Scenario-adaptive procurement and distribution decisions.
- No explicit transportation lane capacity constraints.
- A risk-neutral optimization objective.
- Warehouse opening decisions as the primary first-stage binary decisions.
- Recovery resources modeled using predefined emergency and backup capacities.

These assumptions define the current model's scope and should be considered when interpreting the results.

---

## Future Improvements

- Expand the model to multiple products and planning periods.
- Introduce transportation lane capacity constraints.
- Implement out-of-sample evaluation using 1,000 additional scenarios.
- Add sensitivity analysis and stress testing.
- Explore CVaR-based stochastic optimization objectives.
- Complete Oracle Database integration.
- Develop FastAPI endpoints for optimization and scenario evaluation.
- Build a monitoring dashboard for supply chain performance.
- Evaluate larger and more complex supply chain networks.

---

## Why NexSupply?

NexSupply demonstrates how data science, mathematical optimization, simulation, and decision science can be combined to solve a practical business problem.

Rather than predicting disruptions alone, the project focuses on evaluating alternative decisions and quantifying their operational and financial consequences.

**The central question:**

*How can a business design a cost-efficient supply chain that remains resilient when unexpected disruptions occur?*

---

## Author

**Shubham Nagdiya**

Data Science | Machine Learning | Optimization | Decision Science

GitHub: [SHUBHAM-NAGDIYA](https://github.com/SHUBHAM-NAGDIYA)

---

*This project is developed for educational, research, and portfolio purposes. All reported results are based on the modeled synthetic scenarios and assumptions.*
