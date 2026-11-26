
# Assumptions and Scope

## 1. Project Scope

NexSupply is a stochastic supply-chain network design and disruption recovery project.

The objective is to evaluate network configuration and operational decisions under uncertain demand, supplier disruptions, warehouse disruptions, route failures and cost variations.

The project includes:

1. Synthetic supply-chain data generation.
2. Monte Carlo scenario generation.
3. Deterministic mixed-integer optimization.
4. Two-stage stochastic optimization.
5. Disruption recovery optimization.
6. Risk analysis using Value at Risk (VaR) and Conditional Value at Risk (CVaR).
7. Out-of-sample evaluation.
8. Sensitivity and stress testing.
9. FastAPI integration with Oracle Database 26ai.

## 2. Business Assumptions

### 2.1 Network structure

The modeled network contains:

- 3 suppliers: S1, S2 and S3.
- 2 warehouses: W1 and W2.
- 5 customer regions: R1–R5.
- Supplier-to-warehouse inbound routes.
- Warehouse-to-region outbound routes.
- One product and one planning period.

### 2.2 Demand

- Each region has an expected demand value.
- Actual demand varies across generated scenarios.
- Demand uncertainty is represented using a common correlated demand multiplier.
- Shortage is permitted and incurs a region-specific penalty.

### 2.3 Suppliers

- Each supplier has a finite supply capacity.
- Suppliers have different procurement costs and failure probabilities.
- A disrupted supplier is treated as unavailable in the corresponding scenario.

### 2.4 Warehouses

- Each warehouse has a capacity limit and fixed operating cost.
- Opening a warehouse incurs its fixed cost.
- Warehouse availability may vary across disruption scenarios.

### 2.5 Transportation

- Inbound and outbound routes have base transportation costs.
- Route availability may vary by scenario.
- Transportation costs are adjusted by scenario-specific cost multipliers.

## 3. Scenario Generation Assumptions

### 3.1 Training scenarios

- Number of scenarios: 500.
- Random seed: 42.
- Demand uncertainty uses a lognormal multiplier with sigma 0.15.
- Supplier, warehouse and route disruptions are represented through availability indicators.
- Cost uncertainty is represented using the following discrete multipliers:

---------------------------------
| Cost multiplier | Probability |
---------------------------------
|      1.00       |    0.70     |
|      1.05       |    0.20     |
|      1.15       |    0.10     |
---------------------------------

### 3.2 Out-of-sample scenarios

- Number of scenarios: 1,000.
- Random seed: 2027.
- Generated independently for evaluation.
- Used to assess whether the selected strategies perform beyond the training scenario sample.

The test scenarios are not used to select the original training decisions.

## 4. Optimization Assumptions

### 4.1 Deterministic model

- Uses expected demand and base operating costs.
- Optimizes warehouse opening, procurement and distribution decisions.
- Minimizes fixed, procurement, transportation and shortage costs.

### 4.2 Stochastic model

- Uses multiple uncertainty scenarios.
- Warehouse opening decisions are first-stage decisions.
- Operational procurement and distribution decisions are scenario-dependent recourse decisions.
- The model minimizes expected total cost across the scenario set.

### 4.3 Recovery model

- Evaluates operational responses to disruptions.
- Includes emergency supply and backup recovery mechanisms.
- Uses configured emergency capacity, activation costs and operating costs.
- The evaluated implementation fixes both normal warehouses open for recovery optimization.


## 5. Recovery Configuration

The recovery model includes an emergency supplier and an optional backup warehouse.

### 5.1 Emergency supplier
-------------------------------------------------
| Parameter                       | Value       |
-------------------------------------------------
| Emergency capacity per scenario | 1,500 units |
| Emergency supply unit cost      | 150         |
| Emergency activation cost       | 10,000      |
-------------------------------------------------

The emergency supplier capacity is shared across deliveries to regular warehouses and the backup warehouse.

### 5.2 Backup warehouse
----------------------------------------------------
|              Parameter            |      Value   |
----------------------------------------------------
| Backup capacity per scenario      | 3,000 units |
| Backup activation cost            | 15,000      |
| Regular supplier inbound cost     | 10 per unit |
| Backup handling and delivery cost | 20 per unit |
---------------------------------------------------

The backup warehouse is available in every scenario but is activated only when selected by the optimization model.

Regular suppliers can deliver to the backup warehouse subject to their shared supplier capacity. Emergency supply can also be directed to the backup warehouse, subject to the shared emergency capacity.

The backup supplier connection and backup regional delivery connections are assumed always available. The backup warehouse does not have the same scenario-specific route disruption restrictions as the regular network.

These are synthetic planning assumptions, not supplier quotations or contractual guarantees.



## 6. Risk Measurement

The project evaluates financial risk using:

- Value at Risk (VaR) at the 95% confidence level.
- Conditional Value at Risk (CVaR) at the 95% confidence level.

The empirical CVaR calculation uses the average of the highest-cost 5% of scenario outcomes.

The analysis also measures:

- Average shortage.
- Service level.
- Zero-shortage scenario count.
- Worst-case scenario cost.
- Performance under stress conditions.

## 7. Sensitivity and Stress Testing

The project evaluates selected changes to the operating environment, including:

- Demand increase of 10%.
- Supplier and warehouse failure probabilities increased by 5 percentage points.
- Shortage penalty increased by 25%.
- Emergency capacity changed to 1,000, 1,500 and 2,000 units.

These tests examine how sensitive the optimization strategy is to changes in assumptions.

## 8. Limitations

The project is a synthetic decision-science prototype. Its results should not be interpreted as verified real-world financial savings.

Current limitations include:

1. One product and one planning period are modeled.
2. The network contains a limited number of suppliers, warehouses and regions.
3. Scenario distributions are based on configured assumptions rather than historical operational data.
4. Emergency supply and backup availability are assumed according to the model configuration.
5. The model does not represent every possible operational constraint.
6. Route-specific transportation capacity constraints are not fully represented.
7. Recovery results depend on the assumed emergency and backup cost structures.
8. FastAPI background execution is suitable for a prototype but is not a durable production job queue.

## 9. Future Extensions

Potential extensions include:

- Multi-product and multi-period optimization.
- Inventory holding and replenishment decisions.
- Lead-time and delivery-window constraints.
- Route capacity and transportation scheduling.
- Supplier qualification and backup contracts.
- Distributionally robust optimization.
- More advanced risk measures and reliability analysis.
- Production-grade asynchronous job processing.
- Authentication, authorization, monitoring and deployment.
- Calibration using real operational data.

## 10. Interpretation of Results

All reported costs, service levels and recovery improvements are conditional on the synthetic data, model formulation and scenario-generation assumptions.

The project's purpose is to demonstrate an end-to-end analytical workflow for supply-chain network design, stochastic optimization, risk evaluation and disruption recovery.
