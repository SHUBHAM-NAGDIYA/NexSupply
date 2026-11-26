# Supply Chain Optimization — Database Design

## 1. Database Overview

**Database name:** `supply_chain_db`

**Purpose:** Store the supply-chain network structure, operational costs, supplier capacities, warehouse information, regional demand, and uncertainty scenarios required for stochastic supply-chain optimization.

The database supports a two-stage stochastic optimization model.

- First-stage decisions: strategic supply-chain decisions made before uncertainty is observed.
- Second-stage decisions: operational adjustments made after observing demand and disruption scenarios.

## 2. Database Tables

### A. Master Data Tables
--------------------------------------------------------------------------
|    Table     |                   Purpose                               |
|------------------------------------------------------------------------|
| `suppliers`  | Stores supplier information and reliability indicators. |
| `warehouses` | Stores warehouse capacities and fixed operating costs.  |
| `regions`    | Stores customer regions and service priorities.         |
| `products`   | Stores products and their physical characteristics.     |
--------------------------------------------------------------------------

### B. Supply Network Tables
-------------------------------------------------------------------------------------------------------------------------
|          Table             |                                       Purpose                                            |
|-----------------------------------------------------------------------------------------------------------------------|
| `supplier_products`        | Defines which suppliers provide which products, including purchase costs and capacities. |
| `supplier_warehouse_lanes` | Stores transportation connections from suppliers to warehouses.                          |
| `warehouse_region_lanes`   | Stores transportation connections from warehouses to customer regions.                   |
-------------------------------------------------------------------------------------------------------------------------

### C. Demand Tables
---------------------------------------------------------------------
| Table    |                        Purpose                         |
|-------------------------------------------------------------------|
| `demand` | Stores baseline demand by product, region, and period. |
---------------------------------------------------------------------

### D. Uncertainty and Scenario Tables
--------------------------------------------------------------------------------------------------------
|         Table             |                              Purpose                                     |
--------------------------------------------------------------------------------------------------------
| `scenarios`               | Defines possible future operating conditions and their probabilities.    |
| `scenario_supplier_status`| Stores supplier availability and capacity changes under each scenario.   |
| `scenario_lane_status`    | Stores supplier-to-warehouse transportation disruptions and cost changes.|
| `scenario_demand`         | Stores scenario-specific demand quantities.                              |
--------------------------------------------------------------------------------------------------------

## 3. Important Relationships

- One supplier can provide multiple products.
- One product can be supplied by multiple suppliers.
- Suppliers connect to warehouses through transportation lanes.
- Warehouses connect to customer regions through transportation lanes.
- Each region can have demand for multiple products.
- A scenario can contain multiple supplier availability changes.
- A scenario can contain multiple transportation lane changes.
- A scenario can contain different demand values for multiple demand records.

## 4. Design Decisions

### Separation of baseline data and scenario data

The database stores normal operating conditions separately from scenario-specific changes.

For example, baseline supplier capacity is stored in `supplier_products`, while a disruption-related capacity reduction is stored in `scenario_supplier_status`.

This avoids duplicating the entire supply-chain network for every scenario.

### Scenario probabilities

Scenario probabilities represent the likelihood assigned to each modeled scenario. The probabilities must sum to 1 within a scenario set used for an optimization experiment.

The current schema does not yet enforce scenario grouping or this probability-sum requirement.

### Transportation disruption modeling

The current `scenario_lane_status` table applies only to supplier-to-warehouse transportation lanes.

Disruptions on warehouse-to-region transportation lanes require an additional scenario-status table.

## 5. Current Scope and Limitations

The initial schema supports the first version of the supply-chain optimization model.

The following improvements are planned:

1. Introduce scenario sets to group scenarios into individual experiments.
2. Add disruption status for warehouse-to-region transportation lanes.
3. Add optimization run and experiment tracking.
4. Define consistent capacity and cost units.
5. Add appropriate indexes and database validation tests.

## 6. Current Database Status

- Initial tables created: 12
- Initial database design: implemented
- Constraint verification: pending
- Python integration: pending
- Scenario data generation: pending