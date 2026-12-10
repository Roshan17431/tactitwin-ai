from app.engine import simulate
from app.scenarios import load_scenarios


def primary():
    return next(scenario for scenario in load_scenarios() if scenario.id == "defensive-gap")


def test_overlays_return_bounded_values_from_the_setup():
    from app.analytics import analyze

    scenario = primary()
    original = analyze(scenario)
    shifted = scenario.model_copy(update={"players": [
        player.model_copy(update={"x": 29, "y": 20}) if player.id == "B4" else player
        for player in scenario.players
    ]})
    updated = analyze(shifted)
    assert len(original.attackControl) == original.columns * original.rows
    assert all(0 <= cell <= 1 for cell in original.attackControl)
    assert all(0 <= lane.risk <= 1 for lane in original.lanes)
    assert original.attackControl != updated.attackControl
    assert original.lanes != updated.lanes


def test_all_three_opponent_policies_change_actual_defender_movement():
    scenario = primary()
    traces = []
    for policy in ("balanced", "press", "low-block"):
        setup = scenario.model_copy(update={"policy": policy})
        result = simulate(setup, seed=2718, trials=16, horizon=4)
        assert result.model.policy == policy
        player = next(player for player in result.trace.frames[12].players if player.id == "B4")
        traces.append((player.x, player.y))
    assert len(set(traces)) == 3
