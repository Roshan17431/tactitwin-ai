from math import hypot, isfinite

import pytest
from pydantic import ValidationError


def test_repeatable_trace_and_balanced_accounting():
    from app.engine import rollouts, simulate
    from app.scenarios import load_scenarios

    scenario = load_scenarios()[0]
    result = simulate(scenario, seed=2718, trials=128, horizon=10)
    assert simulate(scenario, seed=2718, trials=128, horizon=10) == result
    counts = result.metrics.outcomes
    assert sum(counts.values()) == 128
    assert sum(count > 0 for count in counts.values()) >= 2
    assert result.metrics.goalRate == counts["goal"] / 128
    lower, upper = result.metrics.goalInterval
    assert 0 <= lower <= result.metrics.goalRate <= upper <= 1
    assert any(result.trace.events)
    assert result.trace.frames[0].ball.owner == scenario.ball.owner
    assert result.trace.frames[0].players[0].x == scenario.players[0].x
    from numpy import array_equal

    seed_a = rollouts(scenario, seed=2718, trials=128, horizon=10)
    seed_b = rollouts(scenario, seed=42, trials=128, horizon=10)
    assert not array_equal(seed_a.outcomes, seed_b.outcomes)
    assert result.trace == simulate(scenario, seed=2718, trials=1, horizon=10).trace


def test_trace_is_bounded_and_acceleration_limited():
    from app.engine import simulate
    from app.scenarios import load_scenarios

    scenario = load_scenarios()[0]
    frames = simulate(scenario, seed=2718, trials=1, horizon=10).trace.frames
    assert 0 < frames[-1].t <= 10
    for frame in frames:
        ids = {p.id for p in frame.players}
        assert frame.ball.owner is None or frame.ball.owner in ids
        for entity in [*frame.players, frame.ball]:
            assert isfinite(entity.x) and 0 <= entity.x <= scenario.pitch.length
            assert isfinite(entity.y) and 0 <= entity.y <= scenario.pitch.width
    for older, newer in zip(frames, frames[1:]):
        duration = newer.t - older.t
        for a, b, p in zip(older.players, newer.players, scenario.players):
            assert hypot(b.x - a.x, b.y - a.y) <= duration * p.maxSpeed + 1e-6
            assert hypot(b.vx - a.vx, b.vy - a.vy) <= duration * p.acceleration + 1e-6


def test_mirrored_attack_keeps_metrics_and_mirrors_trace():
    from app.engine import simulate
    from app.scenarios import load_scenarios
    from app.schemas import Scenario

    scenario = load_scenarios()[0]
    data = scenario.model_dump()
    data["direction"] = -1
    for item in [*data["players"], data["ball"]]:
        item["x"] = scenario.pitch.length - item["x"]
    mirrored = Scenario.model_validate(data)
    first = simulate(scenario, seed=8, trials=32, horizon=10)
    second = simulate(mirrored, seed=8, trials=32, horizon=10)
    assert first.metrics.outcomes == second.metrics.outcomes
    assert len(first.trace.frames) == len(second.trace.frames)
    for a, b in zip(first.trace.frames, second.trace.frames):
        assert a.ball.x + b.ball.x == pytest.approx(scenario.pitch.length)
        assert a.ball.y == pytest.approx(b.ball.y)


@pytest.mark.parametrize("defect", ["bounds", "duplicate", "owner", "speed", "team"])
def test_reject_invalid_scenario(defect):
    from app.scenarios import load_scenarios
    from app.schemas import Scenario

    data = load_scenarios()[0].model_dump()
    if defect == "bounds":
        data["players"][0]["x"] = -1
    if defect == "duplicate":
        data["players"][0]["id"] = data["players"][1]["id"]
    if defect == "owner":
        data["ball"]["owner"] = "missing"
    if defect == "speed":
        data["players"][0]["vx"] = 9
    if defect == "team":
        for player in data["players"]:
            player["team"] = "A"
    with pytest.raises(ValidationError):
        Scenario.model_validate(data)


def test_defender_in_lane_increases_interception_risk():
    import numpy as np

    from app.tactics import lane_margin

    start, end = np.array([10., 10.]), np.array([30., 10.])
    speed = np.array([6.5])
    acceleration = np.array([4.5])
    reaction = np.array([0.28])
    stationary = np.zeros((1, 2))
    clear = lane_margin(start, end, np.array([[20., 18.]]), stationary, speed, acceleration, reaction, 14)
    blocked = lane_margin(start, end, np.array([[20., 10.]]), stationary, speed, acceleration, reaction, 14)
    assert blocked < 0 < clear


def test_timed_contact_intercepts_a_pass_when_a_defender_blocks_the_path():
    import numpy as np

    from app.engine import PASS, Engine
    from app.scenarios import load_scenarios
    from app.schemas import Scenario

    fixture = load_scenarios()[0].model_dump()
    players = fixture["players"]

    def flight(defender_y):
        setup = Scenario.model_validate({
            **fixture,
            "players": [
                {**players[1], "x": 10, "y": 10},
                {**players[2], "x": 30, "y": 10},
                {**players[6], "x": 20, "y": defender_y, "reactionTime": 1.5},
            ],
            "ball": {"x": 10, "y": 10, "owner": "A8"},
        })
        engine = Engine(setup, seed=4, trials=1, horizon=2, trace=True)
        engine.start_flight(np.array([0]), np.array([[30.0, 10.0]]), 14, PASS, np.array([1]))
        return engine.run()

    blocked, clear = flight(10), flight(20)
    assert blocked.interceptions[0] == 1
    assert blocked.completed[0] == 0
    assert clear.interceptions[0] == 0
    assert clear.completed[0] == 1
