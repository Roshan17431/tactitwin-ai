"""Paired Arena scoring on the authoritative engine's fixed trial streams."""

from time import perf_counter
from typing import Literal

from .analytics import analyze
from .arena_protocol import (
    Digest, FrozenContract, Manifest, Reveal, SETS, SetName, Target, apply_moves,
    displacement, validate_moves, verify_reveal,
)
from .comparison import paired_delta
from .engine import rollouts, summarize
from .robust import SearchCancelled, aggregate_intervals, scored
from .schemas import AttackStyle, LaneRisk, Metrics, Outcome, PairedDelta, Scenario, Trace

Verdict = Literal["baseline", "human", "machine", "tie", "inconclusive"]
CONTRASTS: tuple[tuple[SetName, SetName], ...] = (
    ("human", "machine"), ("human", "baseline"), ("machine", "baseline"),
)
FAMILY_ALPHA = .05
ADJUSTED_ALPHA = FAMILY_ALPHA / len(CONTRASTS)


class MachineDesign(FrozenContract):
    supported: bool
    reason: str
    screened: int
    generated: int
    durationMs: float


class PolicyRun(FrozenContract):
    style: AttackStyle
    metrics: Metrics
    sampleOutcome: Outcome


class Submission(FrozenContract):
    moves: tuple[Target, ...]
    positions: tuple[Target, ...]
    totalDisplacement: float
    perPolicy: tuple[PolicyRun, ...]
    worst: float
    mean: float
    stressStyle: AttackStyle
    spatialEvidence: str
    forwardLane: LaneRisk | None = None


class Contrast(FrozenContract):
    left: SetName
    right: SetName
    perPolicy: tuple[PairedDelta, ...]
    worstDelta: float
    meanDelta: float
    worstInterval: tuple[float, float]
    meanInterval: tuple[float, float]


class ArenaEvaluation(FrozenContract):
    submissions: dict[SetName, Submission]
    rank: tuple[SetName, ...]
    contrasts: tuple[Contrast, ...]
    verdict: Verdict
    reason: str
    supportedVsBaseline: tuple[SetName, ...]
    durationMs: float


class Receipt(FrozenContract):
    version: Literal[1] = 1
    manifest: Manifest
    commitment: Digest
    reveal: Reveal
    machineDesign: MachineDesign
    evaluation: ArenaEvaluation
    assumptions: tuple[str, ...] = (
        "Synthetic positions and simplified, uncalibrated short-episode simulation.",
        "Known attack styles with unrevealed evaluation draws. Same seed and trial ID within each style.",
        "Random draws are indexed by tick and channel. Different decisions may consume the same draw in different contexts.",
        "The human places defenders directly. The simulator screens a bounded candidate shortlist and validates on a separate design bank.",
        "Point-estimate ordering uses worst risk, mean risk, then displacement. An overall winner needs a reduction of at least one percentage point versus both rivals, supported by the family-adjusted worst-risk intervals.",
        "Per-policy paired intervals are exploratory. Aggregate intervals use 4,000 paired bootstrap resamples with a Bonferroni correction across the three declared contrasts.",
        "The representative replay is trial 1. The commitment is a local audit aid.",
    )


def order_counts(goals, displacement_m):
    return tuple(sorted(SETS, key=lambda key: scored(goals[key], displacement_m[key])))


def choose_verdict(risks, displacement_m, intervals, minimum, trials):
    ranking = order_counts(risks, displacement_m)
    if trials < 128:
        return ranking, "inconclusive", "The evaluation has too few paired trials for a supported winner."
    if all(risks[key] == risks["baseline"] for key in SETS):
        return ranking, "tie", "All three submissions returned identical goal counts for every attack style."
    first, second, *_ = ranking
    if scored(risks[first], displacement_m[first]) == scored(risks[second], displacement_m[second]):
        return ranking, "tie", "The leading submissions share the same worst risk, mean risk and displacement."
    for rival in ranking[1:]:
        if (first, rival) in intervals:
            upper = intervals[first, rival][1]
        else:
            upper = -intervals[rival, first][0]
        if upper > -minimum + 1e-12:
            return ranking, "inconclusive", "The adjusted intervals do not support a one-point reduction versus both rivals."
    return ranking, first, "The adjusted worst-case intervals support at least a one-point reduction versus both rivals."


def evaluate(scenario, manifest, reveal, submitted, *, cancelled=lambda: False, progress=lambda *_: None):
    started = perf_counter()
    setups = {key: apply_moves(scenario, validate_moves(scenario, submitted[key])) for key in SETS}
    distances = {key: displacement(scenario, submitted[key]) for key in SETS}
    batches, replays = {}, {}
    total = len(reveal.evaluation) * len(SETS)
    done = 0
    runs: dict[SetName, list[PolicyRun]] = {key: [] for key in SETS}
    for draw in reveal.evaluation:
        by_moves = {}
        by_entry: dict[SetName, Trace] = {}
        for key in SETS:
            if cancelled():
                raise SearchCancelled
            progress(f"Testing {draw.style}", done, total)
            moves = submitted[key]
            if moves not in by_moves:
                setup = setups[key].model_copy(update={"attackStyle": draw.style})
                batch = rollouts(setup, seed=draw.seed, trials=manifest.trials, horizon=manifest.horizon, trace=True)
                by_moves[moves] = batch
            batch = by_moves[moves]
            metrics = summarize(batch)
            if (
                batch.trace is None or batch.trace.trial != manifest.representativeTrial
                or sum(metrics.outcomes.values()) != manifest.trials
                or not metrics.outcomes.get(batch.trace.outcome)
            ):
                raise ValueError("The engine did not account for every paired outcome.")
            batches[key, draw.style] = batch
            by_entry[key] = batch.trace
            runs[key].append(PolicyRun(style=draw.style, metrics=metrics, sampleOutcome=batch.trace.outcome))
            done += 1
        replays[draw.style] = by_entry

    progress("Checking paired evidence", total, total)
    if cancelled():
        raise SearchCancelled
    risks = {key: tuple(row.metrics.goalRate for row in runs[key]) for key in SETS}
    submissions = {}
    for key in SETS:
        index = max(range(len(risks[key])), key=risks[key].__getitem__)
        spatial = analyze(setups[key], include_threat=True)
        submissions[key] = Submission(
            moves=submitted[key],
            positions=tuple(Target(id=p.id, x=p.x, y=p.y) for p in setups[key].players),
            totalDisplacement=distances[key], perPolicy=tuple(runs[key]), worst=max(risks[key]),
            mean=sum(risks[key]) / len(risks[key]), stressStyle=runs[key][index].style,
            spatialEvidence=spatial.evidenceId, forwardLane=spatial.threat.lane,
        )

    contrasts = []
    for index, (left, right) in enumerate(CONTRASTS):
        paired = [(batches[right, draw.style], batches[left, draw.style]) for draw in reveal.evaluation]
        worst, mean = aggregate_intervals([(a.outcomes, b.outcomes) for a, b in paired],
                                          reveal.evaluation[0].seed + index, alpha=ADJUSTED_ALPHA)
        contrasts.append(Contrast(
            left=left, right=right,
            perPolicy=tuple(paired_delta(a, b, identical=submitted[left] == submitted[right]) for a, b in paired),
            worstDelta=submissions[left].worst - submissions[right].worst,
            meanDelta=submissions[left].mean - submissions[right].mean,
            worstInterval=worst, meanInterval=mean,
        ))
    minimum = manifest.minimumEffectBp / 10_000
    ranking, verdict, reason = choose_verdict(risks, distances, {(c.left, c.right): c.worstInterval for c in contrasts},
                                              minimum, manifest.trials)
    supported = tuple(c.left for c in contrasts if c.right == "baseline" and c.worstInterval[1] <= -minimum + 1e-12)
    return ArenaEvaluation(
        submissions=submissions, rank=ranking, contrasts=tuple(contrasts), verdict=verdict,
        reason=reason, supportedVsBaseline=supported, durationMs=(perf_counter() - started) * 1000,
    ), replays


def reproduce(receipt: Receipt, scenario: Scenario):
    verify_reveal(scenario, receipt.manifest, receipt.reveal, receipt.commitment)
    if set(receipt.evaluation.submissions) != set(SETS):
        raise ValueError("The receipt does not contain all three locked submissions.")
    moves = {key: validate_moves(scenario, receipt.evaluation.submissions[key].moves) for key in SETS}
    if moves["baseline"]:
        raise ValueError("The receipt's unchanged entry was modified.")
    result, _ = evaluate(scenario, receipt.manifest, receipt.reveal, moves)
    if result.model_dump(exclude={"durationMs"}) != receipt.evaluation.model_dump(exclude={"durationMs"}):
        raise ValueError("The reported counts, positions or verdict differ from the deterministic re-evaluation.")
    return result
