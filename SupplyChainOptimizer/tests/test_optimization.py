
import pytest
import pyomo.environ as pyo

from optimization.deterministic import load_data, build_model, solve_model


@pytest.fixture
def solved_model():
    data = load_data()
    model = build_model(data)
    solve_model(model)
    return model


def test_solver_finds_optimal_solution(solved_model):
    assert (
        solved_model.results.solver.termination_condition
        == pyo.TerminationCondition.optimal
    )

def test_all_customer_demand_is_satisfied(solved_model):
    for r in solved_model.R:
        delivered = sum(
            pyo.value(solved_model.distribution[w, r])
            for w in solved_model.W
        )

        assert delivered == pytest.approx(
            pyo.value(solved_model.demand[r])
        )


def test_supplier_capacity(solved_model):
    for s in solved_model.S:
        purchased = sum(
            pyo.value(solved_model.procurement[s, w])
            for w in solved_model.W
        )

        assert purchased <= (
            pyo.value(solved_model.supplier_capacity[s]) + 1e-6
        )


def test_warehouse_capacity(solved_model):
    for w in solved_model.W:
        incoming = sum(
            pyo.value(solved_model.procurement[s, w])
            for s in solved_model.S
        )

        capacity = (
            pyo.value(solved_model.warehouse_capacity[w])
            * pyo.value(solved_model.warehouse_open[w])
        )

        assert incoming <= capacity + 1e-6


def test_flow_conservation(solved_model):
    for w in solved_model.W:
        incoming = sum(
            pyo.value(solved_model.procurement[s, w])
            for s in solved_model.S
        )

        outgoing = sum(
            pyo.value(solved_model.distribution[w, r])
            for r in solved_model.R
        )

        assert incoming == pytest.approx(outgoing)


def test_objective_value(solved_model):
    assert pyo.value(solved_model.total_cost) == pytest.approx(450600)
