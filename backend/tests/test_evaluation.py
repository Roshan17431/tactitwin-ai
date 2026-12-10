from types import SimpleNamespace

import numpy as np
from pydantic import ValidationError
import pytest

from app.evaluation import EvaluationInput, MatchInput, OFFSETS, Window, group_scores, take_window
from app.scenarios import load_scenarios


def game(**changes):
    values = dict(id="Game1", split="development", revision="a" * 40, home="h", away="a", events="e",
                  homeKeeper="A11", awayKeeper="B25")
    return MatchInput(**{**values, **changes})


def test_match_ids_do_not_cross_splits():
    with pytest.raises(ValidationError, match="one group"):
        EvaluationInput(matches=[game(), game(split="holdout")])


def test_metrics_have_analytical_player_error_and_missing_ball_denominator():
    scenario = load_scenarios()[0]
    poses = np.array([[p.x, p.y] for p in scenario.players])
    truth = np.broadcast_to(poses + [3, 4], (15, len(poses), 2))
    ball = np.full((15, 2), np.nan)
    reports = group_scores([Window(scenario, truth, ball)], "exploratory")
    fixed = next(item for item in reports if item.model == "constant-position" and item.horizon == 3)
    assert fixed.adeM == fixed.fdeM == 5
    assert fixed.playerPoints == 15 * len(poses) and fixed.playerEndpoints == len(poses)
    assert fixed.ballPoints == 0 and fixed.ballAdeM is None and fixed.ballFdeM is None
    assert reports == group_scores([Window(scenario, truth, ball)], "exploratory")


def test_future_observations_do_not_set_initial_velocities():
    stamp = 100
    home, away = {}, {}
    keepers = SimpleNamespace(id="case", homeKeeper="A11", awayKeeper="B25")
    for offset in (-5, *OFFSETS):
        t = (stamp + offset) / 25
        px = 40.0 if offset <= 0 else 55.0
        a = {f"A{i}": (px, 15 + i) for i in range(1, 11)} | {"A11": (10, 34)}
        b = {f"B{i}": (75, 15 + i) for i in range(12, 22)} | {"B25": (96, 34)}
        home[stamp + offset] = (t, a, (40, 16))
        away[stamp + offset] = (t, b, (40, 16))
    window = take_window(stamp, {"player": "A1"}, home, away, keepers)
    assert isinstance(window, Window)
    assert window.scenario.players[0].vx == 0 and window.truth[0, 0, 0] == 55
    home.pop(stamp + 5)
    assert take_window(stamp, {"player": "A1"}, home, away, keepers) == "missing synchronized frame"
