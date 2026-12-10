from math import hypot

import pytest


def test_identical_setups_have_exactly_zero_paired_delta():
    from app.comparison import compare
    from app.scenarios import load_scenarios

    scenario = load_scenarios()[0]
    result = compare(scenario, scenario.model_copy(deep=True), seed=27, trials=64, horizon=8)
    assert result.original == result.edited
    assert result.delta.goalRate == 0
    assert result.delta.interval == (0, 0)


def test_candidates_are_in_bounds_and_only_move_allowed_defender():
    from app.optimizer import candidates
    from app.scenarios import load_scenarios

    scenario = load_scenarios()[0]
    before = scenario.model_dump()
    setups = candidates(scenario, ["B4"], 2)
    assert len(setups) > 3
    assert setups[0].moves == []
    for setup in setups[1:]:
        move, = setup.moves
        assert move.id == "B4"
        assert 0 < hypot(move.to.x - move.origin.x, move.to.y - move.origin.y) <= 2 + 1e-8
        assert 0 <= move.to.x <= scenario.pitch.length
        assert 0 <= move.to.y <= scenario.pitch.width
        assert [p for p in setup.scenario.players if p.id != "B4"] == [p for p in scenario.players if p.id != "B4"]
    assert scenario.model_dump() == before


def test_optimizer_keeps_setup_without_improvement_and_uses_a_fresh_bank():
    from app.optimizer import optimize
    from app.scenarios import load_scenarios
    from app.schemas import Ball, OptimizeRequest

    scenario = load_scenarios()[0]
    defender = next(player for player in scenario.players if player.id == "B4")
    scenario = scenario.model_copy(update={"ball": Ball(x=defender.x, y=defender.y, owner=defender.id)})
    # Every valid trial starts with defence already in possession. No tactic can reduce a zero goal rate.
    request = OptimizeRequest(scenario=scenario, seed=13, trials=48, horizon=4, allowedDefenders=["B5"])
    result = optimize(request)
    assert optimize(request) == result
    assert result.searchSeed == 13
    assert result.validation.original.model.seed != result.searchSeed
    assert result.validation.original.model.seed == result.validation.edited.model.seed
    assert not result.accepted
    assert result.recommended == scenario
    assert result.validation.delta.goalRate == 0
    assert any(not candidate.moves for candidate in result.candidates)


def test_compare_rejects_reordered_lineups():
    from app.comparison import compare
    from app.scenarios import load_scenarios

    scenario = load_scenarios()[0]
    reordered = scenario.model_copy(update={"players": list(reversed(scenario.players))})
    with pytest.raises(ValueError, match="lineup"):
        compare(scenario, reordered, seed=27, trials=16, horizon=4)


def test_optimizer_validates_an_improvement_on_the_defensive_gap_fixture():
    from app.optimizer import optimize
    from app.scenarios import load_scenarios
    from app.schemas import OptimizeRequest

    scenario = next(item for item in load_scenarios() if item.id == "defensive-gap")
    result = optimize(OptimizeRequest(scenario=scenario, seed=2718))
    assert result.accepted
    assert len(result.moves) == 1
    assert result.validation.delta.goalRate < -0.01
    assert result.validation.delta.interval[1] < 0
    assert result.validation.edited.metrics.goalRate < result.validation.original.metrics.goalRate


def test_two_defender_search_is_bounded_distinct_and_reproducible():
    from app.optimizer import candidates, optimize
    from app.scenarios import load_scenarios
    from app.schemas import OptimizeRequest

    scenario = next(item for item in load_scenarios() if item.id == "full-pitch-channel")
    pool = candidates(scenario, ["B4", "B5"], 3, max_defenders=2)
    combined = [candidate for candidate in pool if len(candidate.moves) == 2]
    assert combined
    for candidate in combined:
        assert {move.id for move in candidate.moves} == {"B4", "B5"}
        for move in candidate.moves:
            assert 0 < hypot(move.to.x - move.origin.x, move.to.y - move.origin.y) <= 3 + 1e-8
            assert 0 <= move.to.x <= 105 and 0 <= move.to.y <= 68
        assert hypot(candidate.moves[0].to.x - candidate.moves[1].to.x,
                     candidate.moves[0].to.y - candidate.moves[1].to.y) >= 0.85
    request = OptimizeRequest(
        scenario=scenario, seed=24, trials=32, horizon=4, maxDefenders=2, searchTrials=16, allowedDefenders=["B4", "B5"],
    )
    result = optimize(request)
    assert result == optimize(request)
    assert result.maxDefenders == 2
    assert len(result.candidates) <= 19
    assert any(len(option.moves) == 2 for option in result.candidates)
    assert any(not option.moves for option in result.candidates)
    assert result.validation.original.model.seed != result.searchSeed
    assert result.validation.original.model.trials == 32
    assert result.attemptedMetrics.goalRate - result.validation.original.metrics.goalRate == pytest.approx(result.attemptedDelta.goalRate)
