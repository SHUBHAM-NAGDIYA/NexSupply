# Two-Stage Stochastic Supply Chain Optimization

## 1. Overview

This document describes the two-stage stochastic mixed-integer linear programming (MILP) model implemented in `optimization/stochastic.py` for the NexSupply supply-chain network.

The model evaluates warehouse-opening decisions under uncertainty in customer demand, supplier availability, warehouse availability, transportation-route availability, and operating costs.

The objective is to minimize total expected supply-chain cost while accounting for shortages and operational disruptions.

**All input data and results are synthetic and intended for experimentation and portfolio demonstration. They do not represent actual company operations.**

## 2. Network Structure

The network consists of:

- 3 suppliers: S1, S2, S3
- 2 warehouses: W1, W2
- 5 customer regions: R1–R5
- 1 product: P1
- 500 Monte Carlo scenarios

The supply chain follows:

`Suppliers → Warehouses → Customer Regions`

## 3. Two-Stage Decision Structure

### First-stage decisions

These decisions are made before the uncertainty scenario is realized.

The implemented model has one first-stage decision:

- Whether to open each warehouse.

Let:

\[
z_w =
\begin{cases}
1 & \text{if warehouse }w\text{ is opened}\\
0 & \text{otherwise}
\end{cases}
\]

Warehouse opening decisions are shared across all scenarios.

### Second-stage decisions

These decisions are scenario-dependent and adapt after the scenario is observed.

The model includes:

- Procurement and inbound flow from suppliers to warehouses.
- Distribution from warehouses to customer regions.
- Unmet customer demand.

The variables are:

- \(q_{sw\omega}\): quantity procured from supplier \(s\) and sent to warehouse \(w\) in scenario \(\omega\).
- \(x_{wr\omega}\): quantity distributed from warehouse \(w\) to region \(r\) in scenario \(\omega\).
- \(u_{r\omega}\): unmet demand in region \(r\) in scenario \(\omega\).

**Important modeling assumption:** The model allows procurement and distribution decisions to adapt after the complete scenario is observed. It does not explicitly model advance supplier reservations, procurement lead times, or decisions made before disruptions become known.

## 4. Mathematical Formulation

### 4.1 Sets
-------------------------------------------
|   Symbol  |        Description          |
|-----------------------------------------|
| \(S\)     | Set of suppliers            |
| \(W\)     | Set of warehouses           |
| \(R\)     | Set of customer regions     |
| \(\Omega\)| Set of uncertainty scenarios|
-------------------------------------------

### 4.2 Parameters
-----------------------------------------------------------------------
|     Parameter    |                  Description                     |
|---------------------------------------------------------------------|
| \(F_w\)          | Fixed opening cost of warehouse \(w\)            |
| \(U_s\)          | Capacity of supplier \(s\)                       |
| \(W_w\)          | Capacity of warehouse \(w\)                      |
| \(c_s\)          | Procurement cost per unit from supplier \(s\)    |
| \(a_{sw}\)       | Inbound transportation cost per unit             |
| \(b_{wr}\)       | Outbound transportation cost per unit            |
| \(p_r\)          | Shortage penalty per unit in region \(r\)        |
| \(d_{r\omega}\)  | Demand in region \(r\), scenario \(\omega\)      |
| \(A_{s\omega}\)  | Supplier availability indicator                  |
| \(V_{w\omega}\)  | Warehouse availability indicator                 |
| \(E_{sw\omega}\) | Inbound route availability indicator             |
| \(B_{wr\omega}\) | Outbound route availability indicator            |
| \(m_\omega\)     | Operating cost multiplier in scenario \(\omega\) |
-----------------------------------------------------------------------

Availability indicators equal 1 when an entity or route is available and 0 when unavailable.

### 4.3 Objective Function

The model minimizes fixed warehouse-opening costs plus expected operating costs across all scenarios.

\[
\min Z =
\sum_{w\in W}F_wz_w
+
\frac{1}{|\Omega|}
\sum_{\omega\in\Omega}C_\omega
\]

Scenario operating cost:

\[
\begin{aligned}
C_\omega ={}&
\sum_{s\in S}\sum_{w\in W}
(c_s+a_{sw})m_\omega q_{sw\omega}\\
&+
\sum_{w\in W}\sum_{r\in R}
b_{wr}m_\omega x_{wr\omega}\\
&+
\sum_{r\in R}p_ru_{r\omega}
\end{aligned}
\]

The expected operating cost is calculated using equal scenario probabilities:

\[
P(\omega)=\frac{1}{500}
\]

Warehouse fixed costs are counted once, not once per scenario.

The cost multiplier applies to procurement and transportation costs. Shortage penalties and warehouse fixed costs are not multiplied.

### 4.4 Supplier Capacity Constraint

Total procurement from a supplier cannot exceed its capacity when available.

\[
\sum_{w\in W}q_{sw\omega}
\leq U_s A_{s\omega}
\quad \forall s,\omega
\]

If a supplier is unavailable, its effective capacity becomes zero.

### 4.5 Inbound Route Availability

An unavailable supplier-to-warehouse route cannot carry flow:

\[
q_{sw\omega}=0
\quad \text{if }E_{sw\omega}=0
\]

The implementation does not impose a separate capacity limit on available inbound routes.

### 4.6 Warehouse Capacity and Availability

Total inbound flow to a warehouse cannot exceed its capacity, and the warehouse must be open and operational.

\[
\sum_{s\in S}q_{sw\omega}
\leq W_w z_w V_{w\omega}
\quad \forall w,\omega
\]

If a warehouse is closed or unavailable, its permitted flow is zero.

### 4.7 Flow Conservation

Total inbound quantity must equal total outbound quantity at each warehouse.

\[
\sum_{s\in S}q_{sw\omega}
=
\sum_{r\in R}x_{wr\omega}
\quad \forall w,\omega
\]

### 4.8 Outbound Route Availability

An unavailable warehouse-to-region route cannot carry distribution flow:

\[
x_{wr\omega}=0
\quad \text{if }B_{wr\omega}=0
\]

The implementation does not impose a separate capacity limit on available outbound routes.

### 4.9 Demand Satisfaction and Shortage

Demand is met through warehouse distribution or recorded as unmet demand.

\[
\sum_{w\in W}x_{wr\omega}+u_{r\omega}
=d_{r\omega}
\quad \forall r,\omega
\]

Shortage is penalized in the objective function, so the model has an economic incentive to satisfy demand when doing so is feasible and cost-effective.

### 4.10 Variable Domains

\[
q_{sw\omega}\geq 0
\]

\[
x_{wr\omega}\geq 0
\]

\[
u_{r\omega}\geq 0
\]

\[
z_w\in\{0,1\}
\]

## 5. Scenario Generation

The optimization model uses 500 Monte Carlo scenarios generated by `simulation/scenario_generator.py`.

The scenario generator models:
---------------------------------------------------------------------------------------------
|        Uncertainty        |                Modeling approach                              |
|-------------------------------------------------------------------------------------------|
| Regional demand           | Region-specific lognormal demand multipliers                  |
| Supplier disruptions      | Supplier-specific failure probabilities                       |
| Warehouse disruptions     | Warehouse availability with 3% failure probability            |
| Inbound route disruptions | 5% route failure probability                                  |
| Outbound route disruptions| 5% route failure probability                                  |
| Operating cost shocks     | Scenario-level multiplier sampled from a discrete distribution|
---------------------------------------------------------------------------------------------

The cost multiplier distribution is:
----------------------------
| Multiplier | Probability |
|--------------------------|
|    1.00    |     70%     |
|    1.05    |     20%     |
|    1.15    |     10%     |
----------------------------

A common multiplier is applied to supplier procurement and transportation costs within each scenario.

The generated scenario dataset contains 13,000 rows: 26 entity records for each of 500 scenarios.

## 6. Implementation

**Main implementation:** `optimization/stochastic.py`

The implementation uses:

- Python for model construction and data processing.
- Pandas for loading and preparing input data.
- Pyomo for mathematical optimization modeling.
- HiGHS as the MILP solver.
- Monte Carlo scenarios generated from the project's simulation module.

The model uses a Pyomo `ConcreteModel` and defines:

- One first-stage binary warehouse-opening variable per warehouse.
- Scenario-dependent procurement variables.
- Scenario-dependent distribution variables.
- Scenario-dependent shortage variables.

The solver is configured to solve the stochastic MILP and report its termination status and objective value.

## 7. Optimization Results

The implemented model was solved using 500 scenarios.


------------------------------------------
|        Metric       |       Result     |
|----------------------------------------|
| Number of scenarios | 500              |
| Variables / columns | 10,502           |
| Constraints / rows  | 6,407            |
| before presolve     |                  |
| Binary variables    | 2                |
| Solver status       | Optimal          |
| Optimality gap      | 0%               |
| Objective value     | ₹496,880.12      |
| Reported solve time | Approximately    |
|                     | 1.39–1.63 seconds|
------------------------------------------

### Warehouse decisions
--------------------------------
| Warehouse | Opening decision |
|------------------------------|
|    W1     |   Open (1)       |
|    W2     |   Open (1)       |
--------------------------------

Both warehouses are selected in the optimal first-stage solution.

### Service-level results
------------------------------------------------------------
|                  Metric                   |     Result   |
|----------------------------------------------------------|
| Average shortage per scenario             | 269.37 units |
| Maximum scenario shortage                 | 3,164 units  |
| Unmet demand percentage                   | 8.9815%      |
| Scenarios with zero shortage              | 334 / 500    |
| Percentage of scenarios with zero shortage| 66.8%        |
------------------------------------------------------------

### Comparison with deterministic baseline
-----------------------------------------------
|            Model          | Objective value |
|---------------------------------------------|
| Deterministic baseline    | ₹450,600        |
| Two-stage stochastic model| ₹496,880.12     |
| Difference                | ₹46,280.12      |
-----------------------------------------------

The stochastic objective is approximately 10.27% higher than the deterministic baseline.

This difference should not be interpreted as a pure value of stochasticity or a measured business cost increase. The deterministic and stochastic models operate under different assumptions: the deterministic baseline uses nominal demand and does not represent the same scenario-dependent disruptions and recourse decisions.

## 8. Independent Solution Validation

The implementation includes an independent validation routine that checks the returned solution against the model's operational requirements.
-------------------------------------------------------
|                Validation check            | Result |
|-----------------------------------------------------|
| Demand satisfaction                        |  PASS  |
| Supplier capacity                          |  PASS  |
| Warehouse capacity                         |  PASS  |
| Flow conservation                          |  PASS  |
| Unavailable inbound routes carry zero flow |  PASS  |
| Unavailable outbound routes carry zero flow|  PASS  |
| Objective reconstruction                   |  PASS  |
-------------------------------------------------------

Maximum reported validation error: 0.

The solution also reported zero bound, integer, and row violations in the solver output.

## 9. Automated Testing

The stochastic optimization tests are located in:

`tests/test_stochastic.py`

The following nine tests passed:

1. Scenario count validation.
2. First-stage warehouse decisions.
3. Demand satisfaction.
4. Supplier capacity.
5. Warehouse capacity.
6. Flow conservation.
7. Unavailable routes have zero flow.
8. Independent solution validation.
9. Positive objective value.

Test command:

```powershell
python -m pytest tests/test_stochastic.py -v
```

Reported result:

```text
9 passed in 11.51s
```

## 10. Modeling Assumptions and Limitations

The current implementation has the following scope and limitations:

1. **Single planning period:** The model does not yet represent inventory carried across multiple periods.
2. **One product:** Product substitution and multi-product capacity allocation are not represented.
3. **Warehouse decisions:** Only warehouse opening decisions are first-stage decisions.
4. **No supplier reservation:** Supplier capacity is not reserved in the first stage.
5. **Scenario-adaptive recourse:** Procurement and distribution adapt after the complete scenario is observed. This is a simplifying assumption and may be optimistic when real procurement decisions must be committed earlier.
6. **No explicit route capacities:** Available routes are not subject to separate lane-capacity constraints.
7. **Equal scenario probabilities:** Every generated scenario has probability 1/500.
8. **Synthetic inputs:** Failure probabilities, costs, capacities, and demand distributions are assumed for this project.
9. **Risk-neutral objective:** The current objective minimizes expected cost and does not directly penalize tail risk using CVaR.

These limitations define the next stages of model development rather than invalidating the current implementation.

## 11. Next Development Stage

The next stage focuses on disruption recovery and risk analysis.

Planned work:

- Identify the highest-shortage scenarios.
- Break down scenario costs and shortages by disruption type.
- Compare operational outcomes under different disruption conditions.
- Measure service-level degradation.
- Implement a CVaR risk measure to evaluate exposure to severe scenarios.
- Compare expected-cost and risk-aware optimization decisions.

The goal is to move from minimizing average expected cost toward understanding and managing the supply chain's exposure to severe disruptions.

## 12. Conclusion

The implemented two-stage stochastic MILP extends the deterministic supply-chain model by incorporating demand uncertainty, supplier and warehouse failures, transportation disruptions, and operating cost shocks.

The model optimizes warehouse-opening decisions before uncertainty is realized and adapts procurement, distribution, and shortage decisions across 500 scenarios.

The resulting solution is optimal for the implemented mathematical formulation and passed the reported independent validation checks and nine automated tests.

The next development stage will evaluate disruption severity and introduce risk-aware decision-making.
