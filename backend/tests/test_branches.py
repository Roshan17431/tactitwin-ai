from collections import Counter

from app.scenarios import load_scenarios


def test_classification_is_exhaustive_and_representatives_replay_exactly():
    from app.branches import branch_analysis
    from app.schemas import CompareRequest

    original = load_scenarios()[0]
    edited = original.model_copy(update={"policy": "low-block"})
    request = CompareRequest(original=original, edited=edited, seed=42, trials=32, horizon=7)
    result = branch_analysis(request)
    assert result == branch_analysis(request)
    assert sum(group.count for group in result.edited.groups) == 32
    assert sum(group.count for group in result.original.groups) == 32
    assert len(result.representatives) <= 3
    first = Counter(trial.outcome for trial in result.original.trials)
    second = Counter(trial.outcome for trial in result.edited.trials)
    for outcome in first.keys() | second.keys():
        assert sum(result.transitions[outcome].values()) == first[outcome]
        assert sum(row[outcome] for row in result.transitions.values()) == second[outcome]
    for representative in result.representatives:
        for side, replay in [(result.original, representative.original), (result.edited, representative.edited)]:
            trial = side.trials[replay.trial - 1]
            assert trial.outcome == replay.outcome
            assert [(event.kind, event.t) for event in replay.events] == [(event.kind, event.t) for event in trial.events]


def test_identical_pair_is_all_diagonal():
    from app.branches import branch_analysis
    from app.schemas import CompareRequest

    scenario = load_scenarios()[0]
    result = branch_analysis(CompareRequest(original=scenario, edited=scenario, seed=42, trials=7))
    assert sum(result.transitions[outcome][outcome] for outcome in result.transitions) == 7
