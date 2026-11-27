import pytest

from app.api.services.optimization_service import calculate_var_cvar


def test_cvar_uses_exact_tail_count():
    costs = list(range(1, 501))

    var, cvar = calculate_var_cvar(costs, confidence=0.95)

    assert var == pytest.approx(475.05)
    assert cvar == pytest.approx(488.0)
