
import pytest
import pyomo.environ as pyo

from optimization.stochastic import (
    load_data,
    prepare_data,
    build_model,
    solve_model,
    validate_solution,
)


@pytest.fixture(scope="module")
def solved_model():

    raw_data = load_data()
    data = prepare_data(raw_data)
    model = build_model(data)
    results = solve_model(model)

    assert (
        results.solver.termination_condition
        == pyo.TerminationCondition.optimal
    )

    return data, model


def test_scenario_count(solved_model):

    data, model = solved_model

    assert len(data["OMEGA"]) == 500


def test_first_stage_warehouse_decisions(solved_model):

    data, model = solved_model

    for w in data["W"]:
        assert pyo.value(model.z[w]) in (0, 1)


def test_demand_satisfaction(solved_model):

    data, model = solved_model

    for o in data["OMEGA"]:
        for r in data["R"]:

            delivered = sum(
                pyo.value(model.x[w, r, o])
                for w in data["W"]
            )

            shortage = pyo.value(model.u[r, o])

            demand = data["scenario_demand"][(r, o)]

            assert delivered + shortage == pytest.approx(
                demand, abs=1e-5
            )


def test_supplier_capacity(solved_model):

    data, model = solved_model

    for o in data["OMEGA"]:
        for s in data["S"]:

            procured = sum(
                pyo.value(model.q[s, w, o])
                for w in data["W"]
            )

            capacity = (
                data["supplier_capacity"][s]
                * data["supplier_available"][(s, o)]
            )

            assert procured <= capacity + 1e-5


def test_warehouse_capacity(solved_model):

    data, model = solved_model

    for o in data["OMEGA"]:
        for w in data["W"]:

            inbound_flow = sum(
                pyo.value(model.q[s, w, o])
                for s in data["S"]
            )

            capacity = (
                data["warehouse_capacity"][w]
                * pyo.value(model.z[w])
                * data["warehouse_available"][(w, o)]
            )

            assert inbound_flow <= capacity + 1e-5


def test_flow_conservation(solved_model):

    data, model = solved_model

    for o in data["OMEGA"]:
        for w in data["W"]:

            inbound_flow = sum(
                pyo.value(model.q[s, w, o])
                for s in data["S"]
            )

            outbound_flow = sum(
                pyo.value(model.x[w, r, o])
                for r in data["R"]
            )

            assert inbound_flow == pytest.approx(
                outbound_flow, abs=1e-5
            )


def test_unavailable_routes_have_zero_flow(solved_model):

    data, model = solved_model

    for o in data["OMEGA"]:

        for s in data["S"]:
            for w in data["W"]:

                if data["inbound_available"][(s, w, o)] == 0:
                    assert pyo.value(model.q[s, w, o]) == pytest.approx(0, abs=1e-5)

        for w in data["W"]:
            for r in data["R"]:

                if data["outbound_available"][(w, r, o)] == 0:
                    assert pyo.value(model.x[w, r, o]) == pytest.approx(0, abs=1e-5)


def test_independent_validation(solved_model):

    data, model = solved_model

    assert validate_solution(model, data)


def test_objective_is_positive(solved_model):

    data, model = solved_model

    assert pyo.value(model.objective) > 0
