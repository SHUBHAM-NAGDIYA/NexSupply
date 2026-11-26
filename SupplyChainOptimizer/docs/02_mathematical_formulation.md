# Mathematical Model Formulation
## Stochastic Supply-Chain Network Design & Disruption Recovery

**Project:** Global Distribution Company (GDC)

**Model Type:** Two-Stage Stochastic Mixed-Integer Linear Programming (MILP)
**Version:** 1.0
**Planning Horizon:** Single period

---

# 1. Mathematical Problem Definition

GDC operates a supply-chain network consisting of suppliers, warehouses, and customer regions.

The company must make strategic decisions before uncertainty is observed:

- Which warehouses should be opened?
- How much supplier capacity should be reserved?

After the operating scenario becomes known, the company can make operational decisions:

- How much product should be purchased from each supplier?
- How much product should be transported to each warehouse?
- How much product should be delivered to each customer region?
- How much demand will remain unmet?

The objective is to minimize the sum of strategic costs and expected operational costs across all possible scenarios.

This is a two-stage stochastic optimization problem.

# 2. Sets and Indices
-------------------------------------------------------
| Symbol |      Description            | Initial size |
|-----------------------------------------------------|
| (I)    | Set of suppliers            |      3       |
| (J)    | Set of warehouses           |      2       |
| (K)    | Set of customer regions     |      5       |
| (S)    | Set of disruption scenarios |      4       |
-------------------------------------------------------

Indices:
- \(i \in I\): supplier.
- \(j \in J\): warehouse.
- \(k \in K\): customer region.
- \(s \in S\): operating scenario.

# 3. Model Parameters

All monetary parameters must use the same currency. Quantities are measured in product units.

## 3.1 Supplier parameters
--------------------------------------------------------------------------------
| Symbol       | Description                                    | Unit         |
|------------------------------------------------------------------------------|
| (U_i)      | Maximum capacity available from supplier \(i\)   | Units        |
| (G_i)      | Capacity reservation cost                        | Currency/unit|
| (C_i)      | Procurement cost                                 | Currency/unit|
--------------------------------------------------------------------------------

## 3.2 Warehouse parameters
--------------------------------------------------------------
| Symbol  | Description                    | Unit            |
|------------------------------------------------------------|
| (W_j) | Maximum warehouse throughput   | Units             |
| (F_j) | Fixed warehouse operating cost | Currency/period   |
| (O_j) | Warehouse processing cost      | Currency/unit     |
--------------------------------------------------------------

## 3.3 Transportation parameters
-----------------------------------------------------------------------------------------------
|   Symbol    |             Description                                       |      Unit     |
|---------------------------------------------------------------------------------------------|
| (T_{ij})    | Supplier-to-warehouse transportation cost                     | Currency/unit |
| (D_{jk})    | Warehouse-to-region transportation cost                       | Currency/unit |
| (L_{ijs})   | Available capacity on inbound lane \(i,j\) in scenario \(s\)  | Units         |
| (H_{jks})   | Available capacity on outbound lane \(j,k\) in scenario \(s\) | Units         |
-----------------------------------------------------------------------------------------------

## 3.4 Demand and disruption parameters
-------------------------------------------------------------------
| Symbol      |             Description                           |
|-----------------------------------------------------------------|
| (d_{ks})    | Demand in region \(k\) under scenario \(s\)       |
| (p_s)       | Probability of scenario \(s\)                     |
| (a_{is})    | Supplier availability factor under scenario \(s\) |
| (e_{ijs})   | Inbound route availability under scenario \(s\)   |
| (b_{jks})   | Outbound route availability under scenario \(s\)  |
| (R_k)       | Penalty for unmet demand in region \(k\)          |
-------------------------------------------------------------------
Availability parameters are binary in Version 1:

- 1 = Available.
- 0 = Unavailable.

Scenario probabilities must satisfy:

\[
\sum_{s\in S}p_s=1
\]

\[
p_s\geq0 \quad \forall s\in S
\]

For Version 1, all scenario probabilities are specified as synthetic assumptions.

# 4. Decision Variables

Decision variables are divided into two stages.

## 4.1 First-stage variables

These decisions are made before the scenario is known.
---------------------------------------------------------------------------
| Variable |                    Description                 | Domain      |
|-------------------------------------------------------------------------|
| (y_j)    | 1 if warehouse (j) is opened; otherwise 0      | Binary      |
| (h_i)    | Supplier capacity reserved from supplier (i)   | Nonnegative |
---------------------------------------------------------------------------
Supplier reservation must respect:

\[
0\leq h_i\leq U_i
\]

## 4.2 Second-stage variables

These decisions are made after scenario \(s\) is observed.
-----------------------------------------------------------------------------------------------------------
| Variable    |                       Description                                           |    Domain   |
|---------------------------------------------------------------------------------------------------------|
| (q_{ijs})   | Quantity purchased and transported from supplier (i) to warehouse (j)       | Nonnegative |
| (r_{jks})   | Quantity shipped from warehouse (j) to region (k)                           | Nonnegative |
| (u_{ks})    | Unmet demand in region (k)                                                  | Nonnegative |
-----------------------------------------------------------------------------------------------------------

All second-stage variables are scenario-dependent.

# 5. Objective Function

The objective is to minimize:

\[
\text{Total Cost}
=
\text{First-Stage Cost}
+
\text{Expected Second-Stage Cost}
\]

## 5.1 First-stage cost

\[
C_{\text{first}}
=
\sum_{j\in J}F_jy_j
+
\sum_{i\in I}G_ih_i
\]

This includes:

- Warehouse fixed operating costs.
- Supplier capacity reservation costs.

These costs are committed before the scenario is observed.

## 5.2 Scenario-dependent operational cost

For each scenario:

\[
\begin{aligned}
C_s ={}&
\sum_{i\in I}\sum_{j\in J}
(C_i+T_{ij})q_{ijs}\\
&+\sum_{j\in J}\sum_{k\in K}
(D_{jk}+O_j)r_{jks}\\
&+\sum_{k\in K}R_ku_{ks}
\end{aligned}
\]

This includes:

- Procurement costs.
- Inbound transportation costs.
- Outbound transportation costs.
- Warehouse processing costs.
- Unmet demand penalties.

## 5.3 Expected total cost

\[
\boxed{
\min Z =
\sum_{j\in J}F_jy_j
+
\sum_{i\in I}G_ih_i
+
\sum_{s\in S}p_sC_s
}
\]

The model minimizes expected cost rather than optimizing only for normal conditions.

# 6. Mathematical Constraints

## Constraint 1: Supplier reservation capacity

\[
0\leq h_i\leq U_i
\quad \forall i\in I
\]

The reserved capacity cannot exceed the supplier's maximum capacity.

## Constraint 2: Supplier availability and reserved capacity

\[
\sum_{j\in J}q_{ijs}
\leq h_i a_{is}
\quad \forall i\in I,\ s\in S
\]

This ensures:

- A supplier cannot provide more than its reserved capacity.
- An unavailable supplier cannot provide any product.
- Supplier reservations are made before uncertainty is observed.

## Constraint 3: Inbound transportation capacity

\[
q_{ijs}\leq L_{ijs}e_{ijs}
\quad \forall i\in I,\ j\in J,\ s\in S
\]

This ensures that:

- Supplier-to-warehouse routes cannot exceed available lane capacity.
- Unavailable inbound routes cannot carry products.

## Constraint 4: Warehouse capacity

\[
\sum_{i\in I}q_{ijs}
\leq W_jy_j
\quad \forall j\in J,\ s\in S
\]

A warehouse can receive products only if it is open.

The total quantity passing through a warehouse cannot exceed its capacity.

## Constraint 5: Flow conservation

\[
\sum_{i\in I}q_{ijs}
=
\sum_{k\in K}r_{jks}
\quad \forall j\in J,\ s\in S
\]

All products received by a warehouse must be distributed to customer regions during the same planning period.

No inventory is carried over.

## Constraint 6: Outbound transportation capacity

\[
r_{jks}\leq H_{jks}b_{jks}
\quad \forall j\in J,\ k\in K,\ s\in S
\]

This ensures:

- Shipments cannot exceed the route's available capacity.
- Unavailable routes cannot carry products.

## Constraint 7: Demand fulfillment

\[
\sum_{j\in J}r_{jks}+u_{ks}=d_{ks}
\quad \forall k\in K,\ s\in S
\]

Every unit of demand must be accounted for as either:

- Fulfilled demand.
- Unmet demand.

## Constraint 8: Non-negativity

\[
q_{ijs},r_{jks},u_{ks}\geq0
\]

## Constraint 9: Warehouse opening decisions

\[
y_j\in\{0,1\}
\quad \forall j\in J
\]

# 7. Two-Stage Stochastic Structure

The most important feature of this model is the separation between decisions made before and after uncertainty is observed.

### Stage 1: Before uncertainty

The company chooses:

\[
y_j,\ h_i
\]

These decisions are common to every scenario.

### Stage 2: After uncertainty

The company chooses:

\[
q_{ijs},\ r_{jks},\ u_{ks}
\]

These decisions can change depending on the scenario.

For example:
----------------------------------------------------------------------------
|          Decision            |   Normal scenario      | Supplier failure |
|--------------------------------------------------------------------------|
| Warehouse opening            |      Same              | Same             |
| Reserved supplier capacity   |      Same              | Same             |
| Actual supplier purchases    |      Normal            | Adjusted         |
| Warehouse shipments          |      Normal            | Adjusted         |
| Unmet demand                 |      May be low        | May increase     |
----------------------------------------------------------------------------

The first-stage variables are shared across scenarios. This is the non-anticipativity requirement.

Because we define a single set of first-stage variables outside the scenario index, this requirement is enforced directly in the formulation.

# 8. Initial Scenario Definitions
------------------------------------------------------------------------------------------------------------
| Scenario   |         Description                         |      Supplier availability        |   Demand  |
|----------------------------------------------------------------------------------------------------------|
|   S1       |         Normal operation                    | All available                     | Normal    |
|   S2       |         Supplier disruption                 | One supplier unavailable          | Normal    |
|   S3       |         Demand surge                        | All available                     | Increased |
|   S4       |         Combined disruption                 | One supplier unavailable          | Increased |
------------------------------------------------------------------------------------------------------------

Transportation availability and capacity can also vary by scenario.

The actual scenario probabilities and numerical inputs will be specified in the dataset.

# 9. Important Modeling Assumptions

1. Only one product is modeled.
2. The planning horizon contains one period.
3. Supplier reservations are made before scenario realization.
4. Warehouse opening decisions are made before scenario realization.
5. Operational flows can adapt after scenario realization.
6. Supplier reservation costs are paid even if a supplier later becomes unavailable.
7. Supplier failures are represented by availability factors.
8. Transportation disruptions are represented by route availability and capacity.
9. Demand is scenario-dependent.
10. All products received by a warehouse are shipped during the same period.
11. Shortage is allowed and incurs a penalty.
12. Scenario probabilities are known and sum to one.
13. All initial costs and capacities are treated as known parameters.

# 10. Important Modeling Limitations

The initial model does not yet include:

- Inventory carryover.
- Multiple planning periods.
- Supplier lead times.
- Partial supplier recovery during a period.
- Multiple products.
- Dynamic transportation costs within a scenario.
- Uncertainty in the cost parameters themselves.

These can be added in future versions after validating the initial model.

# 11. Future Extension: Conditional Value at Risk (CVaR)

Expected cost alone may hide the impact of severe disruptions.

For example, two network designs may have similar expected costs, but one may perform much worse under extreme scenarios.

We will therefore consider a CVaR extension.

For a confidence level \(\alpha\), define:

\[
\operatorname{CVaR}_{\alpha}(C)
=
\eta+
\frac{1}{1-\alpha}
\sum_{s\in S}p_s\xi_s
\]

Subject to:

\[
\xi_s\geq C_s-\eta
\quad \forall s\in S
\]

\[
\xi_s\geq0
\quad \forall s\in S
\]

Here:

- \(\eta\) represents the Value at Risk threshold in the discrete scenario formulation.
- \(\xi_s\) represents the excess cost above that threshold.
- \(\alpha\) is the confidence level, such as 0.95.

A risk-aware objective can then be defined as:

\[
\min Z_{\text{risk}}
=
C_{\text{first}}
+
\sum_sp_sC_s
+
\lambda\operatorname{CVaR}_{\alpha}(C)
\]

where \(\lambda\geq0\) controls the importance assigned to tail risk.

This will be implemented only after the expected-cost stochastic model is working and validated.

# 12. Model Validation Requirements

Before accepting the implementation, verify:

1. Scenario probabilities sum to one.
2. First-stage decisions are identical across scenarios.
3. Supplier capacity constraints hold.
4. Inbound transportation capacities hold.
5. Warehouse capacity constraints hold.
6. Flow conservation holds.
7. Outbound transportation capacities hold.
8. Demand fulfillment and shortage accounting hold.
9. All variables satisfy their domains.
10. The reported objective value matches an independent recomputation of the cost components.

The deterministic and stochastic models must also be compared under clearly defined experimental conditions.

# 13. Final Mathematical Model Summary

The project uses a two-stage stochastic MILP.

**First-stage decisions:**

\[
y_j,\ h_i
\]

**Second-stage decisions:**

\[
q_{ijs},\ r_{jks},\ u_{ks}
\]

**Objective:**

\[
\min \left(
\text{Strategic Cost}
+
\text{Expected Operational Cost}
\right)
\]

**Core constraints:**

- Supplier capacity and availability.
- Inbound transportation capacity.
- Warehouse opening and throughput.
- Material flow conservation.
- Outbound transportation capacity.
- Demand fulfillment.
- Variable domains.

**Future risk extension:** CVaR-based optimization.

**Document status:** Draft v1.0 — mathematical formulation ready for implementation review.

**Next deliverable:** Data Dictionary and Initial PostgreSQL Schema.
