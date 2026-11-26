# Business Problem Specification
## Stochastic Supply-Chain Network Design & Disruption Recovery

**Project:** Supply Chain Network Optimization System
**Business Case:** Global Distribution Co:
**Project Type:** Data Science, Stochastic Optimization & Operations Research
**Target Role:** Data Scientist
**Technology:** Python, Pandas, NumPy, Pyomo, HiGHS, PostgreSQL, FastAPI

---

## 1. Business Background

Global Distribution Company (GDC) is a fictional distribution business that purchases products from multiple suppliers, stores them in regional warehouses, and distributes them to customers across different geographical regions.

The company operates through a supply-chain network consisting of:

- 3 suppliers
- 2 warehouses
- 5 customer regions
- Transportation routes connecting suppliers, warehouses, and customers

The company must decide how much capacity to reserve from each supplier, which warehouses to operate, and how products should flow through the network.

However, real-world supply chains operate under uncertainty. Suppliers may experience operational failures, customer demand may increase unexpectedly, and transportation routes may become unavailable or more expensive.

These disruptions can increase operating costs and reduce customer service levels.

GDC therefore needs a decision-support system that can optimize its supply-chain network while explicitly accounting for uncertainty and disruptions.

## 2. Business Problem Statement

GDC currently faces a supply-chain planning challenge: designing a cost-efficient distribution network while maintaining acceptable customer service under uncertain operating conditions.

A network designed only around normal operating conditions may perform poorly when suppliers fail, demand increases, or transportation routes become unavailable.

The company needs an optimization system that determines:

1. Which warehouses should be opened and operated?
2. How much supplier capacity should be reserved in advance?
3. How should products be purchased and distributed under normal conditions?
4. How should purchasing and distribution decisions change when disruptions occur?
5. How can the company minimize expected total cost while controlling unmet demand and disruption-related risk?

**Core business question:**

How should GDC design and operate its supply-chain network to minimize expected total operating cost while maintaining customer service under uncertain demand, supplier availability, and transportation disruptions?

## 3. Business Objectives

### Primary objectives

- Minimize expected total supply-chain cost.
- Maintain a high customer demand fulfillment rate.
- Reduce dependency on individual suppliers.
- Improve the network's ability to respond to disruptions.
- Identify cost-effective supplier and warehouse configurations.

### Secondary objectives

- Quantify the financial impact of supply-chain disruptions.
- Compare deterministic and stochastic optimization approaches.
- Identify the cost of improving supply-chain resilience.
- Evaluate the trade-off between operational cost and disruption risk.

## 4. Scope of the Initial System

The initial version will use a deliberately small network so that the mathematical model can be validated before scaling.
--------------------------------------------------------
| Component                   |     Initial scope      |
|------------------------------------------------------|
| Suppliers                   | 3                      |
| Warehouses                  | 2                      |
| Customer regions            | 5                      |
| Products                    | 1                      |
| Planning horizon            | 1 period               |
| Supplier capacity           | Limited                |
| Warehouse capacity          | Limited                |
| Customer demand             | Scenario-dependent     |
| Supplier availability       | Scenario-dependent     |
| Transportation availability | Scenario-dependent     |
| Inventory                   | No carryover initially |
| Shortage                    | Allowed with a penalty |
--------------------------------------------------------

### Initial disruption scenarios

1. **Normal operation:** Suppliers, warehouses, and transportation routes operate normally.
2. **Supplier disruption:** One supplier becomes unavailable or loses capacity.
3. **Demand surge:** Customer demand increases in selected regions.
4. **Combined disruption:** A supplier disruption occurs alongside increased transportation costs or route unavailability.

Scenario probabilities will be illustrative assumptions in the initial synthetic dataset. They must sum to 1 and will be documented rather than presented as real-world empirical probabilities.

## 5. Business Decisions

The system will support two categories of decisions.

### 5.1 Strategic decisions — before uncertainty is observed

- Select which warehouses to open.
- Decide how much capacity to reserve from each supplier.

These decisions must be made before the operating scenario is known.

### 5.2 Operational decisions — after a scenario is observed

- Determine how much to purchase from each available supplier.
- Allocate products to warehouses.
- Decide how much to ship from warehouses to customer regions.
- Identify unmet demand.
- Adjust distribution flows when routes or suppliers are disrupted.

The system must distinguish between decisions made before uncertainty and decisions made after uncertainty. This distinction is central to the two-stage stochastic optimization model.

## 6. Business Constraints

The optimization system must respect the following operational constraints:

- Supplier capacity cannot be exceeded.
- A disrupted supplier cannot provide unavailable capacity.
- Closed warehouses cannot process products.
- Warehouse throughput cannot exceed its capacity.
- Products shipped from a warehouse cannot exceed the quantity received.
- Unavailable transportation routes cannot carry shipments.
- Customer shipments cannot exceed customer demand.
- Unmet demand must be explicitly recorded.
- First-stage decisions must remain consistent across all scenarios.

## 7. Key Performance Indicators (KPIs)

The project will evaluate the network using the following measures.

-----------------------------------------------------------------------------------------------------------------------------------------------------------
|    KPI                  |                            Definition                                                        |      Business interpretation   |
|---------------------------------------------------------------------------------------------------------------------------------------------------------|
| Total cost              | Fixed + reservation + procurement + transportation + processing + shortage costs             | Overall financial performance  |
| Expected total cost     | Probability-weighted cost across scenarios                                                   | Expected operating expenditure |
| Demand fulfillment rate | Fulfilled demand / Total demand                                                              | Customer service performance   |
| Unmet demand            | Total demand not fulfilled                                                                   | Lost or delayed customer demand|
| Disruption cost         | Cost under disrupted conditions compared with a defined baseline                             | Financial impact of disruption |
| Cost variability        | Variation in total cost across scenarios                                                     | Financial uncertainty          |
| CVaR                    | Expected cost in the worst tail of the cost distribution, under a specified confidence level | Exposure to severe outcomes    |
-----------------------------------------------------------------------------------------------------------------------------------------------------------
The exact definition of each KPI, its units, and its aggregation method will be documented in the evaluation phase.

## 8. Expected Business Value

The proposed system is intended to help GDC:

- Understand the cost of operating under uncertainty.
- Identify cost-effective supplier capacity reservations.
- Determine suitable warehouse configurations.
- Compare normal-operation planning against disruption-aware planning.
- Quantify the additional cost of resilience.
- Evaluate whether better contingency decisions justify their cost.

The project will demonstrate business value through controlled experiments comparing deterministic planning, stochastic planning, and disruption-recovery strategies.

No financial savings will be claimed until they are demonstrated through reproducible experiments against a clearly defined baseline.

## 9. Initial Assumptions

The first version uses the following assumptions:

1. The company distributes one product.
2. The network has three suppliers, two warehouses, and five customer regions.
3. The planning horizon consists of one period.
4. All quantities are measured in product units.
5. All monetary costs use one consistent currency.
6. Supplier availability can vary by scenario.
7. Customer demand can vary by scenario.
8. Transportation route availability can vary by scenario.
9. Scenario probabilities are known and sum to one.
10. First-stage decisions are made before the scenario is observed.
11. Second-stage decisions are made after the scenario is observed.
12. Inventory is not carried over between planning periods.
13. Shortages are allowed but incur a specified penalty.
14. Initial input data will be synthetic and clearly documented.

## 10. Out of Scope for Version 1

The following features will not be part of the initial model:

- Multi-product optimization.
- Multi-period inventory planning.
- Detailed vehicle routing.
- Real-time IoT integration.
- Reinforcement learning.
- Distributionally robust optimization.
- Production scheduling.
- Full-scale enterprise ERP integration.

These may be considered after the initial optimization model and evaluation pipeline are validated.

## 11. Proposed System Architecture

The system will follow this logical workflow:

**Data → Uncertainty Modeling → Optimization → Disruption Evaluation → API → Database**

Main components:

1. Data layer: stores suppliers, warehouses, customer regions, routes, costs, and scenarios.
2. Data processing: validates, cleans, and prepares input data.
3. Scenario generation: creates demand, supplier, and transportation uncertainty scenarios.
4. Optimization engine: solves deterministic and stochastic network-design models.
5. Recovery and evaluation: measures disruption impact, service levels, cost, and risk.
6. API layer: exposes optimization runs and results through FastAPI.
7. Database: PostgreSQL stores input data, optimization runs, and decisions.

The optimization engine will remain independent of the API layer.

## 12. Project Success Criteria

The initial project will be considered successful when:

- The business problem and assumptions are documented.
- The initial network data is validated.
- The deterministic optimization model produces a feasible, independently verified solution.
- The stochastic model uses consistent first-stage decisions across scenarios.
- Disruption scenarios produce interpretable operational decisions.
- Results are evaluated on scenarios not used to optimize the model.
- Cost, service level, and risk comparisons are reproducible.
- FastAPI exposes the core optimization workflow.
- PostgreSQL stores optimization inputs and results.
- Documentation explains the model, experiments, limitations, and business implications.

## 13. Limitations and Responsible Interpretation

This is a synthetic-data portfolio project, not a production deployment for a real distribution company.

The initial results will demonstrate the behavior of an optimization framework under stated assumptions. They will not establish that the same savings or resilience improvements would occur in a real company.

Scenario probabilities, costs, capacities, demand levels, and disruption assumptions must be subjected to sensitivity analysis.

The model's recommendations are only as reliable as its data, assumptions, and mathematical formulation.

---
