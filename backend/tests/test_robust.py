from time import monotonic, sleep

from fastapi.testclient import TestClient
from pydantic import ValidationError
import pytest

from app.main import app
from app.robust import RobustRequest, SearchCancelled, bank_seeds, robust_search, scored, validate_improvement
from app.scenarios import load_scenarios


def setup():
    return next(item for item in load_scenarios() if item.id == "defensive-gap")


def test_minimax_prefers_lower_worst_case_and_gate_rejects_policy_harm():
    assert scored([.20, .50], 3) < scored([.0, .51], 0)
    assert scored([.40, .50], 3) > scored([.30, .50], 3)
    assert scored([.30, .50], 3) > scored([.30, .50], 1)
    assert not validate_improvement(True, [.55, .14], [.42, .17], (-.2, -.05))[0]
    assert not validate_improvement(True, [.10, .45], [.02, .46], (-.2, -.01))[0]
    assert not validate_improvement(True, [.55, .14], [.42, .14], (-.2, 0))[0]
    assert validate_improvement(True, [.55, .14], [.42, .15], (-.2, -.05))[0]


def test_frozen_style_order_seed_separation_and_bounds():
    request = RobustRequest(scenario=setup(), styles=["possession", "standard", "direct"])
    assert request.styles == ["standard", "direct", "possession"]
    screen, validation = bank_seeds(request.seed, request.styles)
    assert len({request.seed, *screen.values(), *validation.values()}) == 7
    assert (screen, validation) == bank_seeds(request.seed, request.styles)
    for invalid in ({"styles": ["direct", "direct"]}, {"maxDisplacement": 4}, {"trials": 513}, {"searchTrials": 65}):
        with pytest.raises(ValidationError):
            RobustRequest(scenario=setup(), **invalid)


def test_unchanged_pair_replays_identical_and_styles_are_real():
    request = RobustRequest(scenario=setup(), allowedDefenders=[], trials=64, horizon=10)
    result = robust_search(request)
    assert result.screeningCandidates == result.legalCandidates == 1
    assert not result.accepted
    assert not result.attemptedMoves
    assert result.worstInterval == result.meanInterval == (0, 0)
    assert all(row.delta.goalRate == 0 and row.unchangedGoals == row.candidateGoals for row in result.rows)
    assert result.rows[0].unchangedGoals != result.rows[1].unchangedGoals


def wait(client, job):
    timeout = monotonic() + 8
    while monotonic() < timeout:
        result = client.get(f"/api/robust/{job}").json()
        if result["status"] != "running":
            return result
        sleep(.03)
    pytest.fail("Robust worker did not exit")


def test_job_cancellation_replay_and_bounded_candidate_matrix():
    scenario = next(item for item in load_scenarios() if item.id == "full-pitch-channel")
    request = RobustRequest(scenario=scenario, trials=32, searchTrials=16, horizon=5)
    with TestClient(app) as client:
        url = "/api/robust"
        create = client.post(url, json=request.model_dump(mode="json"))
        assert create.status_code == 202
        job = create.json()["id"]
        assert client.delete(f"{url}/{job}").status_code == 204
        assert wait(client, job)["status"] == "cancelled"
        completed = client.post(url, json=request.model_dump(mode="json")).json()["id"]
        response = wait(client, completed)
        assert response["status"] == "complete"
        result = response["result"]
        assert len(result["attemptedMoves"]) <= 2
        assert 1 <= result["screeningCandidates"] <= 15
        for move in result["attemptedMoves"]:
            a, b = move["origin"], move["to"]
            assert (a["x"] - b["x"])**2 + (a["y"] - b["y"])**2 <= 9 + 1e-8
        assert client.post(url, json=request.model_dump(mode="json")).json()["id"] == completed
        row = result["rows"][0]
        before, after = row["unchangedGoals"], row["candidateGoals"]
        replay = client.get(f"{url}/{completed}/replay/{row['style']}").json()
        assert replay["comparison"]["original"]["metrics"]["outcomes"]["goal"] == before
        assert replay["comparison"]["edited"]["metrics"]["outcomes"]["goal"] == after
        assert replay["comparison"]["original"]["model"]["seed"] == row["validationSeed"]


def test_search_stops_before_rollouts_when_cancelled():
    with pytest.raises(SearchCancelled):
        robust_search(RobustRequest(scenario=setup(), trials=16), cancelled=lambda: True)
