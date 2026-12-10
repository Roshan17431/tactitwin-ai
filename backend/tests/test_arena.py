import time

import pytest
from fastapi.testclient import TestClient

from app import arena as service_module
from app import arena_evaluation as scoring
from app.arena import ArenaService
from app.arena_evaluation import MachineDesign
from app.arena_protocol import ChallengeRequest, HumanEntry, Target, make_challenge, verify_reveal
from app.main import app
from app.robust import SearchCancelled


def settled(arena, id_, deadline=8):
    ends = time.monotonic() + deadline
    view = arena.get(id_)
    while view.operation and time.monotonic() < ends:
        time.sleep(.02)
        view = arena.get(id_)
    assert view.operation is None
    return view


@pytest.mark.parametrize("winner", ["baseline", "human", "machine"])
def test_hand_calculated_supported_winners(winner):
    order = [winner, *[key for key in ("baseline", "human", "machine") if key != winner]]
    risks = {key: (.20 + index*.10, .25 + index*.10) for index, key in enumerate(order)}
    intervals = {
        (a, b): (max(risks[a]) - max(risks[b]) - .02, max(risks[a]) - max(risks[b]) + .02)
        for a, b in scoring.CONTRASTS
    }
    rank, verdict, _ = scoring.choose_verdict(risks, dict.fromkeys(order, 0), intervals, .01, 256)
    assert rank == tuple(order)
    assert verdict == winner


def test_point_order_ties_and_inconclusive_results():
    risks = {"baseline": (.20, .35), "human": (.15, .35), "machine": (.40, .20)}
    travel = dict.fromkeys(risks, 0)
    intervals = {pair: (-.03, .03) for pair in scoring.CONTRASTS}
    assert scoring.choose_verdict(risks, travel, intervals, .01, 256)[:2] == (
        ("human", "baseline", "machine"), "inconclusive")
    assert scoring.choose_verdict(risks, travel, intervals, .01, 32)[1] == "inconclusive"
    risks = dict.fromkeys(risks, (.20, .35))
    assert scoring.choose_verdict(risks, travel, intervals, .01, 256)[1] == "tie"
    equal_goal_stats = {"baseline": (.32, .36), "human": (.15, .25), "machine": (.25, .15)}
    assert scoring.choose_verdict(equal_goal_stats, travel, intervals, .01, 256)[1] == "tie"


def test_receipt_and_replay_recompute_identical_entries(monkeypatch):
    source, manifest, reveal = make_challenge("duel", used=set(), random_seed=iter([42, 71, 96]).__next__)
    moves = {"baseline": (), "human": (), "machine": ()}
    result, replays = scoring.evaluate(source, manifest, reveal, moves)
    assert result.verdict == "tie"
    assert all(contrast.worstInterval == (0, 0) for contrast in result.contrasts)
    assert len({run.metrics.outcomes["goal"] for run in result.submissions["human"].perPolicy}) == 2
    for row in result.submissions["baseline"].perPolicy:
        traces = replays[row.style]
        assert traces["baseline"] == traces["human"] == traces["machine"]
        assert traces["baseline"].trial == 1 and traces["baseline"].outcome == row.sampleOutcome
        assert sum(row.metrics.outcomes.values()) == manifest.trials
    design = MachineDesign(supported=False, reason="Unchanged led the design bank.", screened=1, generated=1, durationMs=0)
    receipt = scoring.Receipt(
        manifest=manifest, reveal=reveal, commitment=service_module.commitment(manifest, reveal),
        machineDesign=design, evaluation=result,
    )
    assert scoring.reproduce(scoring.Receipt.model_validate_json(receipt.model_dump_json()), source).verdict == "tie"
    changed = receipt.model_copy(update={"evaluation": result.model_copy(update={"verdict": "machine"})})
    with pytest.raises(ValueError, match="reported"):
        scoring.reproduce(changed, source)
    altered_source = source.model_copy(update={"name": "Other fixture"})
    with pytest.raises(ValueError, match="different source"):
        scoring.reproduce(receipt, altered_source)

    original = scoring.summarize

    def loses_outcome(batch):
        report = original(batch)
        return report.model_copy(update={"outcomes": {"goal": 0, "turnover": 0, "timeout": 0}})

    monkeypatch.setattr(scoring, "summarize", loses_outcome)
    with pytest.raises(ValueError, match="account for every"):
        scoring.evaluate(source, manifest, reveal, moves)


def test_api_locks_before_reveal_and_repeat_is_idempotent():
    client = TestClient(app)
    prefix = "/api/arena/challenges"
    response = client.post(prefix, json={"pool": "duel"})
    assert response.status_code == 201
    created = response.json()
    id_ = created["manifest"]["id"]
    path = prefix + "/" + id_
    assert created["state"] == "locked" and created["receipt"] is None
    assert "reveal" not in created and "salt" not in created
    assert client.post(path + "/evaluate").status_code == 409
    assert client.get(path + "/receipt").status_code == 409
    assert client.get(path + "/replay/standard").status_code == 409
    assert len(created["scenario"]["players"]) == 22
    move = {"id": "B4", "x": 86.5, "y": 25}
    assert client.post(path + "/submit-human", json={"moves": [move]}).status_code == 200
    assert client.post(path + "/submit-human", json={"moves": [move]}).status_code == 200
    assert client.post(path + "/submit-human", json={"moves": []}).status_code == 409
    assert client.post(path + "/submit-machine").status_code == 202
    submitted = settled(service_module.service, id_)
    assert submitted.state == "submitted"
    assert submitted.receipt is None and submitted.machineReady
    assert client.get(path + "/receipt").status_code == 409
    assert client.post(path + "/evaluate").status_code == 202
    final = settled(service_module.service, id_)
    assert final.state == "revealed" and final.receipt is not None
    assert final.receipt.commitment == created["commitment"]
    verify_reveal(final.scenario, final.manifest, final.receipt.reveal, final.commitment)
    assert client.post(path + "/evaluate").json()["receipt"] == client.get(path + "/receipt").json()
    test = client.get(path + "/replay/direct").json()
    assert test["seed"] == final.receipt.reveal.evaluation[1].seed
    assert test["trial"] == 1
    assert all(test["traces"][key]["outcome"] == final.receipt.evaluation.submissions[key].perPolicy[1].sampleOutcome
               for key in ("baseline", "machine", "human"))


def test_cancellation_retries_same_bank_without_design_access(monkeypatch):
    original = service_module.design_entry
    seen = []

    def stop(scenario, bank, eligible, horizon, progress, cancelled):
        seen.append((scenario.id, bank, eligible, horizon))
        while not cancelled():
            time.sleep(.01)
        raise SearchCancelled

    monkeypatch.setattr(service_module, "design_entry", stop)
    arena = ArenaService()
    created = arena.create(ChallengeRequest(pool="duel"))
    id_ = created.manifest.id
    arena.human(id_, HumanEntry(moves=(Target(id="B4", x=86.5, y=25),)))
    arena.start(id_, "design")
    arena.cancel(id_)
    stopped = settled(arena, id_)
    assert stopped.state == "cancelled" and stopped.receipt is None
    assert seen == [(created.scenario.id, created.manifest.design, created.manifest.eligible, created.manifest.horizon)]
    monkeypatch.setattr(service_module, "design_entry", original)
    arena.start(id_, "design")
    assert settled(arena, id_).state == "submitted"
    arena.start(id_, "evaluation")
    final = settled(arena, id_)
    assert final.receipt.commitment == created.commitment


def test_arena_round_cap_and_distinct_banks():
    arena = ArenaService()
    states = [arena.create(ChallengeRequest(pool="duel")) for _ in range(service_module.MAX_ROUNDS + 1)]
    assert len(arena.rounds) == service_module.MAX_ROUNDS
    assert len({state.manifest.id for state in states}) == len(states)
    assert len({tuple(item.seed for item in entry.reveal.evaluation) for entry in arena.rounds.values()}) == service_module.MAX_ROUNDS
    with pytest.raises(KeyError):
        arena.get(states[0].manifest.id)
