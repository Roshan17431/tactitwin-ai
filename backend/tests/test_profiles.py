
import numpy as np
import pytest
from pydantic import ValidationError

from app.comparison import compare
from app.engine import Engine, SHOT, simulate
from app.scenarios import load_scenarios
from app.schemas import Scenario


def change(scenario, id_, **properties):
    data = scenario.model_dump()
    next(p for p in data["players"] if p["id"] == id_).update(properties)
    return Scenario.model_validate(data)


def test_profile_uses_same_snapshot_with_a_different_movement_ceiling():
    baseline = load_scenarios()[0]
    variant = change(baseline, "B4", maxSpeed=2, acceleration=1.1)
    result = compare(baseline, variant, seed=89, trials=16, horizon=4)
    assert result.original.trace.frames[0] == result.edited.trace.frames[0]
    speeds = [np.hypot(p.vx, p.vy) for frame in result.edited.trace.frames for p in frame.players if p.id == "B4"]
    assert max(speeds) <= 2 + 1e-9
    assert result.edited.trace != result.original.trace
    assert result == compare(baseline, variant, seed=89, trials=16, horizon=4)


def test_shooting_error_changes_placement_spread_with_paired_noise():
    scenario = load_scenarios()[0]
    data = scenario.model_dump()
    striker = next(p for p in data["players"] if p["id"] == "A8")
    striker.update(x=57, y=21)
    data["ball"].update(x=57, y=21)
    source = Scenario.model_validate(data)
    errors = []
    for scale in (.55, 1.6):
        variant = change(source, "A8", shotError=scale)
        engine = Engine(variant, seed=8, trials=128, horizon=4, trace=False)
        departures = []
        original = engine.start_flight

        def capture(rows, destination, pace, flight, receivers=None):
            if flight == SHOT:
                departures.extend(destination[:, 1])
            return original(rows, destination, pace, flight, receivers)

        engine.start_flight = capture
        engine.choose_action(4, engine.outcome == 0)
        assert len(departures) > 80
        errors.append(np.std(departures))
    assert errors[1] > errors[0]


def test_profiles_reject_invalid_error_and_retain_default_counts():
    baseline = load_scenarios()[0]
    with pytest.raises(ValidationError):
        change(baseline, "A8", shotError=9)
    assert simulate(baseline, seed=2718, trials=256, horizon=10).metrics.outcomes == {
        "goal": 83, "turnover": 172, "timeout": 1,
    }


def test_passing_skill_reduces_placement_error_with_paired_noise():
    source = load_scenarios()[0]
    errors = []
    for accuracy in (0.0, 1.0):
        variant = change(source, "A8", passAccuracy=accuracy)
        engine = Engine(variant, seed=8, trials=128, horizon=4, trace=False)
        destinations = []
        original = engine.start_flight

        def capture(rows, destination, pace, flight, receivers=None):
            destinations.append((rows.copy(), destination.copy()))
            return original(rows, destination, pace, flight, receivers)

        engine.start_flight = capture
        engine.choose_action(4, engine.outcome == 0)
        rows, endpoints = destinations[0]
        assert len(rows) > 80
        errors.append((rows, endpoints))
    np.testing.assert_array_equal(errors[0][0], errors[1][0])
    np.testing.assert_allclose(errors[0][1][:, 0], errors[1][1][:, 0])
    assert np.std(errors[0][1][:, 1]) > np.std(errors[1][1][:, 1])
