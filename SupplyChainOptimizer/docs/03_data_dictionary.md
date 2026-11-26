
# Data Dictionary

## 1. Overview

This document describes the raw input datasets and generated scenario datasets used by the NexSupply stochastic supply-chain network optimization project.

The project uses five raw CSV files to define the supply-chain network and two scenario CSV files to represent uncertainty.

## 2. Raw Input Datasets

### 2.1 suppliers.csv
-----------------------------------------------------------------
|        Column       |             Description                 |
-----------------------------------------------------------------
| supplier_id         | Unique supplier identifier (S1, S2, S3) |
| capacity            | Maximum supply capacity of the supplier |
| unit_cost           | Base procurement cost per unit          |
| failure_probability | Probability of supplier disruption      |
-----------------------------------------------------------------

### 2.2 warehouses.csv
------------------------------------------------------------------
|    Column    |                   Description                   |
------------------------------------------------------------------
| warehouse_id | Unique warehouse identifier (W1, W2)            |
| capacity     | Maximum warehouse handling or storage capacity  |
| fixed_cost   | Fixed cost incurred when the warehouse is opened|
------------------------------------------------------------------

### 2.3 regions.csv
----------------------------------------------------------------
|       Column     | Description                               |
----------------------------------------------------------------
| region_id        | Unique customer-region identifier (R1–R5) |
| expected_demand  | Expected demand of the region             |
| shortage_penalty | Penalty cost per unit of unmet demand     |
----------------------------------------------------------------

### 2.4 inbound_costs.csv
---------------------------------------------------------------------------
|      Column    | Description                                            |
---------------------------------------------------------------------------
| supplier_id    | Origin supplier                                        |
| warehouse_id   | Destination warehouse                                  |
| transport_cost | Base transportation cost per unit on the inbound route |
---------------------------------------------------------------------------

### 2.5 outbound_costs.csv
---------------------------------------------------------------------------
|    Column     | Description                                             |
---------------------------------------------------------------------------
| warehouse_id  | Origin warehouse                                        |
| region_id     | Destination customer region                             |
| transport_cost| Base transportation cost per unit on the outbound route |
---------------------------------------------------------------------------

## 3. Scenario Datasets

Two datasets are generated for stochastic optimization and independent evaluation:

- `monte_carlo_scenarios.csv`: 500 training scenarios.
- `out_of_sample_scenarios.csv`: 1,000 independent test scenarios.

Both datasets use the following schema.
---------------------------------------------------------------------
|     Column      | Description                                     |
---------------------------------------------------------------------
| scenario_id     | Unique scenario number                          |
| entity_type     | Type of network entity or route                 |
| entity_id       | Identifier of the entity or route               |
| demand          | Scenario-specific demand; populated for regions |
| available       | Availability indicator for the entity or route  |
| cost_multiplier | Scenario-specific cost adjustment factor        |
---------------------------------------------------------------------

### 3.1 Entity types
-----------------------------------------------------------------------------------
|  Entity type  |                   Meaning                | Records per scenario |
-----------------------------------------------------------------------------------
| region        | Customer-region demand                   |          5           |
| supplier      | Supplier availability                    |          3           |
| warehouse     | Warehouse availability                   |          2           |
| inbound_route | Supplier-to-warehouse route availability |          6           |
| outbound_route| Warehouse-to-region route availability   |         10           |
-----------------------------------------------------------------------------------
| **Total**                                                |       **26**         |
-----------------------------------------------------------------------------------

### 3.2 Entity identifiers

Examples:

- Region: `R1`, `R2`
- Supplier: `S1`, `S2`
- Warehouse: `W1`, `W2`
- Inbound route: `S1_W1`
- Outbound route: `W1_R1`

### 3.3 Field interpretation

- `demand` contains scenario-specific demand for region records. It is not applicable to supplier, warehouse or route records and is represented as a missing value.
- `available` indicates whether an entity or route is available in a scenario. A value of 1 represents availability; 0 represents unavailability.
- `cost_multiplier` adjusts the applicable base cost in a scenario.

## 4. Dataset Dimensions
-------------------------------------------------------------------------
|          Dataset      | Scenarios | Records per scenario | Total rows |
-------------------------------------------------------------------------
| Monte Carlo training  |    500    |          26          | 13,000     |
| Out-of-sample testing |  1,000    |          26          | 26,000     |
-------------------------------------------------------------------------

The scenario CSV files contain a header row in addition to the data records.

## 5. Data Relationships

The supply-chain network follows this structure:

`Supplier → Inbound Route → Warehouse → Outbound Route → Region`

- Suppliers provide supply capacity.
- Inbound routes connect suppliers to warehouses.
- Warehouses incur fixed costs and have capacity limits.
- Outbound routes connect warehouses to customer regions.
- Regions have demand and shortage penalties.

The scenario datasets introduce uncertainty in demand, availability and operating costs.

## 6. Units and Interpretation

- Demand and capacity are expressed in the project's modeled product units.
- Procurement, transportation, fixed and shortage costs are modeled as monetary cost values.
- Cost multipliers are dimensionless factors.
- Availability is represented as a binary indicator.

The model's reported monetary results use the project's configured cost assumptions. These are synthetic planning values, not actual company financial records.
