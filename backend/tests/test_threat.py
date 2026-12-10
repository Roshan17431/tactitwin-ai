import numpy as np
import pytest

from app.analytics import analyze, compactness, threat_score
from app.engine import rollouts
from app.scenarios import load_scenarios
from app.schemas import Pitch


def fixture():
    return next(item for item in load_scenarios() if item.id == "defensive-gap")


def test_threat_near_accessible_goal_is_higher_and_scores_are_bounded():
    field = np.array([[26, 19], [44, 19], [44, 19]])
    score = threat_score(field, 60, 19, 5, np.array([.7, .7, .7]), np.array([.8, .8, .2]))
    assert 0 < score[0] < score[1] < 1
    assert score[2] < score[1]


def test_mirror_and_area_match_grid_dimensions():
    source = fixture()
    width = source.pitch.length
    compare = source.model_copy(update={
        "direction": -1, "players": [p.model_copy(update={"x": width - p.x, "vx": -p.vx}) for p in source.players],
        "ball": source.ball.model_copy(update={"x": width - source.ball.x}),
    })
    baseline = analyze(source, include_threat=True)
    other = analyze(compare, include_threat=True)
    assert baseline.threat.attackArea == other.threat.attackArea
    np.testing.assert_allclose(
        np.reshape(baseline.threat.scores, (baseline.rows, baseline.columns))[:, ::-1],
        np.reshape(other.threat.scores, (other.rows, other.columns)), atol=1e-12)
    assert baseline.threat.cellArea == pytest.approx(source.pitch.width * width / (baseline.rows * baseline.columns))
    different_pitch = source.model_copy(update={"pitch": Pitch(length=width * 1.2, width=source.pitch.width * 1.2, goalWidth=5)})
    changed = analyze(different_pitch, include_threat=True)
    assert changed.threat.cellArea / baseline.threat.cellArea == pytest.approx(1.44)
    assert analyze(source, include_threat=True) == baseline


def test_compactness_known_points_and_missing_ball():
    source = fixture()
    a, b, *_ = [p for p in source.players if p.role != "Keeper"]
    shape = compactness([a.model_copy(update={"x": 0, "y": 0}), b.model_copy(update={"x": 6, "y": 8})])
    assert (shape.centroid.x, shape.centroid.y, shape.rms, shape.depth, shape.width) == (3, 4, 5, 6, 8)
    partial = analyze(source, include_threat=True, observed=True, ball_known=False).threat
    assert partial.partial and partial.scores is None and partial.highThreatArea is None
    assert partial.attackArea > 0 and partial.compactness["A"].outfield == 4


def test_engine_representative_pass_coordinates_from_actual_trace():
    source = fixture()
    trace = rollouts(source, seed=source.seed, trials=16, horizon=10, trace=True).trace
    passes = [event for event in trace.events if event.kind == "pass"]
    assert passes
    for event in passes:
        frame = next(item for item in trace.frames if item.t == event.t)
        assert (event.start.x, event.start.y) == (frame.ball.x, frame.ball.y)
        assert event.end is not None
    for event in (item for item in trace.events if item.kind == "receive"):
        frame = next(item for item in trace.frames if item.t == event.t)
        assert (event.end.x, event.end.y) == (frame.ball.x, frame.ball.y)
