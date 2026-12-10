import numpy as np
import pytest

from app.analytics import analyze
from app.engine import simulate
from app.scenarios import load_scenarios
from app.schemas import Scenario


def full_pitch():
    return next(scenario for scenario in load_scenarios() if scenario.id == "full-pitch-channel")


def test_spatial_analysis_mirrors_the_pitch_and_retains_risk():
    scenario = full_pitch()
    mirrored = scenario.model_dump()
    mirrored["direction"] = -1
    for point in [mirrored["ball"], *mirrored["players"]]:
        point["x"] = scenario.pitch.length - point["x"]
        if "vx" in point:
            point["vx"] = -point["vx"]
    left, right = analyze(scenario), analyze(Scenario.model_validate(mirrored))
    grid = np.array(left.attackControl).reshape(left.rows, left.columns)
    assert np.isfinite(grid).all() and ((grid >= 0) & (grid <= 1)).all()
    np.testing.assert_allclose(grid[:, ::-1].ravel(), right.attackControl)
    for a, b in zip(left.lanes, right.lanes):
        assert a.risk == pytest.approx(b.risk)
        assert a.interceptor == b.interceptor
        assert a.contact.x + b.contact.x == pytest.approx(scenario.pitch.length)
    assert left.shot.proxy == pytest.approx(right.shot.proxy)


def test_blocker_is_identified_at_the_passing_lane_and_changes_local_control():
    scenario = full_pitch().model_dump()
    players = []
    base = {key: scenario["players"][0][key] for key in ("maxSpeed", "acceleration", "reactionTime", "passAccuracy")}
    for id_, team, x, y in [("A1", "A", 70, 30), ("A2", "A", 96, 30), ("B1", "B", 83, 46)]:
        players.append({**base, "id": id_, "name": id_, "number": int(id_[-1]), "team": team, "role": "Midfield", "x": x, "y": y})
    scenario.update(formations=None, players=players, ball={"owner": "A1", "x": 70, "y": 30})
    clear = analyze(Scenario.model_validate(scenario))
    players[-1]["y"] = 30
    blocked = analyze(Scenario.model_validate(scenario))
    assert blocked.lanes[0].interceptor == "B1"
    assert blocked.lanes[0].contact.x == pytest.approx(83)
    assert blocked.lanes[0].risk > clear.lanes[0].risk
    column = int(83 / 105 * blocked.columns)
    row = int(30 / 68 * blocked.rows)
    cell = row * blocked.columns + column
    assert blocked.attackControl[cell] < clear.attackControl[cell]


def test_replay_overlay_uses_valid_frame_positions_and_rejects_mismatched_lineup():
    scenario = full_pitch()
    frame = simulate(scenario, seed=11, trials=1, horizon=4).trace.frames[4]
    analysis = analyze(scenario, frame)
    assert analysis.frameTime == frame.t
    assert analysis.attackControl != analyze(scenario).attackControl
    changed = frame.model_copy(update={"players": list(reversed(frame.players))})
    with pytest.raises(ValueError, match="lineup"):
        analyze(scenario, changed)
