import pytest
from pydantic import ValidationError

from app.comparison import compare
from app.engine import simulate
from app.scenarios import load_scenarios
from app.schemas import Scenario


def full_pitch():
    return next(scenario for scenario in load_scenarios() if scenario.id == "full-pitch-channel")


def test_full_pitch_rollouts_are_repeatable_with_a_valid_22_player_trace():
    scenario = full_pitch()
    assert (scenario.pitch.length, scenario.pitch.width) == (105, 68)
    for team in ("A", "B"):
        lineup = [player for player in scenario.players if player.team == team]
        assert len(lineup) == 11
        assert sum(player.role == "Keeper" for player in lineup) == 1
    settings = dict(seed=scenario.seed, trials=32, horizon=9)
    run = simulate(scenario, **settings)
    assert run == simulate(scenario, **settings)
    assert sum(run.metrics.outcomes.values()) == 32
    for frame in run.trace.frames:
        assert len({player.id for player in frame.players}) == 22
        assert all(0 <= player.x <= 105 and 0 <= player.y <= 68 for player in frame.players)
        if frame.ball.owner:
            owner = next(player for player in frame.players if player.id == frame.ball.owner)
            assert (frame.ball.x, frame.ball.y) == (owner.x, owner.y)
    result = compare(scenario, scenario, **settings)
    assert result.delta.goalRate == 0
    assert result.delta.interval == (0.0, 0.0)


def test_full_pitch_rejects_missing_keeper():
    data = full_pitch().model_dump()
    next(player for player in data["players"] if player["team"] == "B" and player["role"] == "Keeper")["role"] = "Midfield"
    with pytest.raises(ValidationError, match="goalkeeper"):
        Scenario.model_validate(data)
