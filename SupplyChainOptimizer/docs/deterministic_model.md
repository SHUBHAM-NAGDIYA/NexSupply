# NexSupply: Deterministic Optimization Model

## Business Objective
Minimize total supply-chain operating cost while
satisfying all customer demand.

## Optimization Method
Mixed Integer Linear Programming (MILP).

## Solver
HiGHS through Pyomo.

## Decision Variables
- Procurement quantity from each supplier to each warehouse.
- Distribution quantity from each warehouse to each region.
- Binary warehouse opening decisions.

## Objective Components
1. Procurement cost
2. Inbound transportation cost
3. Outbound transportation cost
4. Warehouse fixed operating cost

## Constraints
1. Supplier capacity
2. Warehouse capacity
3. Warehouse flow conservation
4. Exact customer demand satisfaction
5. Non-negative shipment quantities
6. Binary warehouse activation

## Optimal Baseline Result
Total cost: INR 450,600

## Business Interpretation
S1 and S3 are fully utilized.
S2 supplies the remaining 300 units.
Both warehouses are opened.
All 3,000 units of customer demand are fulfilled.

## Limitations
- Demand is deterministic.
- Supplier and route failures are not considered.
- Costs are nominal.
- Only one product and one planning period are modeled.