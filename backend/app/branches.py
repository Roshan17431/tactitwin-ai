"""Summarize paired trial paths from the same engine used by the sandbox."""
from collections import Counter

from .comparison import check_pair, paired_delta
from .engine import OUTCOMES, model_info, rollouts
from .schemas import BranchAnalysis, BranchSide, PathGroup, RepresentativePair, TrialEvent, TrialPath
from .tactics import wilson


def path_signature(events):
    shot_at = next((index for index, (_, event, _, _) in enumerate(events) if event == "shot"), None)
    pass_at = next((index for index, (_, event, _, _) in enumerate(events) if event == "pass"), None)
    if shot_at is not None:
        return "Pass then shot" if pass_at is not None and pass_at < shot_at else "Shot without prior pass"
    return "Pass without shot" if pass_at is not None else "Other path"


def collect_side(scenario, batch, settings):
    model = model_info(scenario, **settings)
    trials = []
    sizes = Counter()
    for index, (code, events) in enumerate(zip(batch.outcomes, batch.trial_events), start=1):
        outcome = OUTCOMES[code]
        action = path_signature(events)
        sizes[outcome, action] += 1
        trials.append(TrialPath(
            trial=index, outcome=outcome, group=f"{outcome}/{action}",
            events=[TrialEvent(id=f"{model.evidenceId}/{index}/{position}", t=t, kind=kind, player=player, target=target)
                    for position, (t, kind, player, target) in enumerate(events, start=1)],
        ))
    groups = [
        PathGroup(id=f"{outcome}/{action}", outcome=outcome, action=action,
                  count=count, interval=wilson(count, settings["trials"]))
        for (outcome, action), count in sorted(sizes.items(), key=lambda entry: (-entry[1], entry[0]))
    ]
    return BranchSide(model=model, groups=groups, trials=trials)


def branch_analysis(request):
    check_pair(request.original, request.edited)
    settings = request.model_dump(include={"seed", "trials", "horizon"})
    same = request.original == request.edited
    first = rollouts(request.original, **settings, collect_events=True)
    second = first if same else rollouts(request.edited, **settings, collect_events=True)
    before = collect_side(request.original, first, settings)
    after = before if same else collect_side(request.edited, second, settings)
    transitions = {origin: dict.fromkeys(OUTCOMES.values(), 0) for origin in OUTCOMES.values()}
    for a, b in zip(before.trials, after.trials):
        transitions[a.outcome][b.outcome] += 1

    representatives = []
    for group in after.groups[:3]:
        trial = next(entry.trial for entry in after.trials if entry.group == group.id)
        options = dict(seed=request.seed, trials=1, horizon=request.horizon, trace=True, trial_index=trial - 1)
        original = rollouts(request.original, **options).trace
        edited = original if same else rollouts(request.edited, **options).trace
        representatives.append(RepresentativePair(group=group.id, original=original, edited=edited))
    return BranchAnalysis(
        original=before, edited=after, transitions=transitions,
        delta=paired_delta(first, second, identical=same), representatives=representatives,
        selectionRule="First trial in each of the three most frequent edited groups, paired with the same original trial number.",
    )
