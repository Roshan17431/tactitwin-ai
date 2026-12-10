from app.engine import simulate
from app.scenarios import load_scenarios


def test_strategies_change_real_movement_and_keep_a_shared_seed_bank():
    from app.strategy import strategy_lab
    from app.schemas import StrategyRequest

    base = load_scenarios()[0]
    request = StrategyRequest.model_validate({
        "scenario": base.model_dump(), "seed": 2718, "trials": 24, "horizon": 4,
        "variants": [{"policy": "zonal"}, {"policy": "man-marking"}],
    })
    result = strategy_lab(request)
    assert result.original == simulate(base, seed=2718, trials=24, horizon=4)
    assert [entry.strategy.policy for entry in result.variants] == ["zonal", "man-marking"]
    first, second = [entry.simulation for entry in result.variants]
    assert first.trace.frames[4].players != second.trace.frames[4].players
    assert first.model.seed == second.model.seed == result.original.model.seed
    assert first.trace.frames[0] == second.trace.frames[0] == result.original.trace.frames[0]


def test_same_strategy_has_zero_delta_and_v2_golden_counts():
    from app.strategy import strategy_lab
    from app.schemas import StrategyRequest

    base = load_scenarios()[0]
    result = strategy_lab(StrategyRequest(
        scenario=base, seed=2718, trials=256, horizon=10, variants=[{"policy": "balanced"}],
    ))
    assert result.original.metrics.outcomes == {"goal": 83, "turnover": 172, "timeout": 1}
    assert result.variants[0].delta.goalRate == 0
    assert result.variants[0].delta.interval == (0, 0)


def test_high_press_steps_forward_and_low_block_recedes_in_controlled_setup():
    base = load_scenarios()[0]
    settings = dict(seed=32, trials=1, horizon=4)
    high = simulate(base.model_copy(update={"policy": "press"}), **settings)
    low = simulate(base.model_copy(update={"policy": "low-block"}), **settings)
    def centre_back_x(run):
        return next(player.x for player in run.trace.frames[11].players if player.id == "B4")
    assert centre_back_x(low) > centre_back_x(high)
