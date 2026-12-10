"""Minimax screening and independently paired validation across implemented attack styles."""
from hashlib import sha256
from threading import Event, Lock, Thread
from time import perf_counter
from uuid import uuid4

import numpy as np
from pydantic import Field, model_validator

from .comparison import compare, paired_delta
from .engine import GOAL, MODEL, rollouts
from .optimizer import MIN_SPACING, MINIMUM_GAIN, candidates, shortlist
from .schemas import AttackStyle, Comparison, Contract, Move, PairedDelta, RunSettings, Scenario, PlayerId

VERSION = "minimax-1"
STYLES = ("standard", "direct", "possession")
TOLERANCE = 0.02
BOOTSTRAPS = 4000


class RobustRequest(RunSettings):
    scenario: Scenario
    allowedDefenders: list[PlayerId] | None = Field(default=None, max_length=22)
    trials: int = Field(default=256, ge=16, le=512)
    searchTrials: int = Field(default=40, ge=16, le=64)
    maxDisplacement: float = Field(default=3, ge=0.5, le=3)
    maxDefenders: int = Field(default=2, ge=1, le=2)
    styles: list[AttackStyle] = Field(default_factory=lambda: ["standard", "direct"], min_length=2, max_length=3)

    @model_validator(mode="after")
    def frozen_set(self):
        if len(set(self.styles)) != len(self.styles):
            raise ValueError("Select distinct opponent styles.")
        self.styles = sorted(self.styles, key=STYLES.index)
        return self


class PolicyRisk(Contract):
    style: AttackStyle
    trials: int
    searchSeed: int
    validationSeed: int
    unchangedGoals: int
    candidateGoals: int
    delta: PairedDelta


class RobustResult(Contract):
    evidenceId: str
    elapsedMs: float
    screeningCandidates: int
    legalCandidates: int
    searchTrials: int
    horizon: float
    maxDisplacement: float
    minSpacing: float
    rows: list[PolicyRisk]
    attemptedMoves: list[Move]
    attempted: Scenario
    accepted: bool
    reason: str
    unchangedMean: float
    candidateMean: float
    unchangedWorst: float
    candidateWorst: float
    unchangedWorstStyle: AttackStyle
    candidateWorstStyle: AttackStyle
    worstInterval: tuple[float, float]
    meanInterval: tuple[float, float]


def scored(rates, displacement):
    return max(rates), float(np.mean(rates)), displacement


def validate_improvement(moved, before, after, worst_interval):
    if not moved:
        return False, "The unchanged setup led the screening bank."
    if max(after) - max(before) > -MINIMUM_GAIN + 1e-12 or worst_interval[1] >= 0:
        return False, "Fresh validation did not support a reduction of at least one percentage point in worst-case risk."
    if any(end - start > TOLERANCE + 1e-12 for start, end in zip(before, after)):
        return False, "A checked opponent style worsened by more than the predeclared two-point tolerance."
    return True, "Fresh validation supported lower worst-case risk within the per-style tolerance."


def aggregate_intervals(pairs, seed, *, alpha=.05):
    # Four binary goal pairs retain their match within policy. Banks across policies are independent.
    rng = np.random.default_rng(seed)
    starts, ends = [], []
    for before, after in pairs:
        paired = 2 * (before == GOAL).astype(np.int8) + (after == GOAL)
        n = len(before)
        counts = rng.multinomial(n, np.bincount(paired, minlength=4) / n, size=BOOTSTRAPS)
        starts.append((counts[:, 2] + counts[:, 3]) / n)
        ends.append((counts[:, 1] + counts[:, 3]) / n)
    a, b = np.array(starts), np.array(ends)
    def interval(values):
        return tuple(float(value) for value in np.quantile(values, (alpha / 2, 1 - alpha / 2)))
    return interval(b.max(axis=0) - a.max(axis=0)), interval(b.mean(axis=0) - a.mean(axis=0))


def bank_seeds(seed, styles):
    used = {seed}
    banks = []
    for phase in range(2):
        row = {}
        for style in styles:
            value = int(np.random.SeedSequence([seed, 0x524F4254, phase, STYLES.index(style)]).generate_state(1)[0])
            while value in used:
                value = (value + 1) % 2**32
            used.add(value)
            row[style] = value
        banks.append(row)
    return tuple(banks)


def robust_key(request):
    return sha256(f"{MODEL}/{VERSION}/{request.model_dump_json()}".encode()).hexdigest()


class SearchCancelled(Exception):
    pass


def robust_search(request, progress=lambda *_: None, cancelled=lambda: False):
    started = perf_counter()
    pool = candidates(request.scenario, request.allowedDefenders, request.maxDisplacement, request.maxDefenders)
    short = shortlist(pool)
    finalists = [candidate for candidate in short if len(candidate.moves) < 2][:11]
    finalists += [candidate for candidate in short if len(candidate.moves) == 2][:4]
    screening, check = bank_seeds(request.seed, request.styles)
    done = 0
    total = (len(finalists) + 2) * len(request.styles)

    def run(scenario, style, seed, trials, phase):
        nonlocal done
        if cancelled():
            raise SearchCancelled
        progress(phase, done, total)
        batch = rollouts(scenario.model_copy(update={"attackStyle": style}), seed=seed, trials=trials, horizon=request.horizon)
        done += 1
        return batch

    def score(candidate):
        risks = [float((run(candidate.scenario, style, screening[style], request.searchTrials, "Screening").outcomes == GOAL).mean())
                 for style in request.styles]
        return scored(risks, candidate.displacement)

    leader = min(finalists, key=score)
    if not leader.moves:
        total -= len(request.styles)
    rows, pairs = [], []
    for style in request.styles:
        before = run(request.scenario, style, check[style], request.trials, "Validating")
        after = run(leader.scenario, style, check[style], request.trials, "Validating") if leader.moves else before
        pairs.append((before.outcomes, after.outcomes))
        rows.append(PolicyRisk(style=style, trials=request.trials, searchSeed=screening[style], validationSeed=check[style],
                               unchangedGoals=int((before.outcomes == GOAL).sum()), candidateGoals=int((after.outcomes == GOAL).sum()),
                               delta=paired_delta(before, after, identical=not leader.moves)))
    if cancelled():
        raise SearchCancelled
    starts = [row.unchangedGoals / request.trials for row in rows]
    ends = [row.candidateGoals / request.trials for row in rows]
    worst, mean = aggregate_intervals(pairs, request.seed)
    accepted, reason = validate_improvement(leader.moves, starts, ends, worst)
    progress("Complete", total, total)
    return RobustResult(
        evidenceId=robust_key(request)[:16], elapsedMs=(perf_counter() - started) * 1000,
        screeningCandidates=len(finalists), legalCandidates=len(pool), searchTrials=request.searchTrials, horizon=request.horizon,
        maxDisplacement=request.maxDisplacement, minSpacing=MIN_SPACING, rows=rows,
        attemptedMoves=leader.moves, attempted=leader.scenario, accepted=accepted, reason=reason,
        unchangedMean=float(np.mean(starts)), candidateMean=float(np.mean(ends)), unchangedWorst=max(starts), candidateWorst=max(ends),
        unchangedWorstStyle=request.styles[int(np.argmax(starts))], candidateWorstStyle=request.styles[int(np.argmax(ends))],
        worstInterval=worst, meanInterval=mean,
    )


class RobustJobs:
    """One worker on the laptop. Keep a bounded local cache of terminal results."""
    def __init__(self):
        self.jobs = {}
        self.lock = Lock()

    def start(self, request):
        key = robust_key(request)
        with self.lock:
            existing = next((job for job in self.jobs.values()
                             if job["key"] == key and job["status"] == "complete"), None)
            if existing:
                return existing["id"]
            if any(job["status"] == "running" for job in self.jobs.values()):
                raise RuntimeError("A robust search is still running or stopping. Retry when it finishes.")
            while len(self.jobs) >= 6:
                self.jobs.pop(next(iter(self.jobs)))
            job = dict(id=uuid4().hex, key=key, request=request, cancel=Event(), status="running",
                       phase="Preparing", done=0, total=1, result=None, error=None)
            self.jobs[job["id"]] = job
        Thread(target=self._work, args=(job,), daemon=True, name="robust-search").start()
        return job["id"]

    def _work(self, job):
        def progress(phase, done, total):
            with self.lock:
                job.update(phase=phase, done=done, total=total)
        try:
            result = robust_search(job["request"], progress, job["cancel"].is_set)
            with self.lock:
                if job["cancel"].is_set():
                    job.update(status="cancelled")
                else:
                    job.update(status="complete", result=result)
        except SearchCancelled:
            with self.lock:
                job.update(status="cancelled")
        except (ValueError, RuntimeError) as error:
            with self.lock:
                job.update(status="failed", error=str(error))

    def status(self, id):
        with self.lock:
            job = self.jobs[id]
            return {key: job[key] for key in ("id", "status", "phase", "done", "total", "result", "error")}

    def cancel(self, id):
        with self.lock:
            self.jobs[id]["cancel"].set()

    def replay(self, id, style) -> tuple[Comparison, Scenario, Scenario]:
        with self.lock:
            job = self.jobs[id]
            result = job["result"]
        if result is None:
            raise ValueError("Finish robust validation before replaying a policy.")
        row = next((item for item in result.rows if item.style == style), None)
        if row is None:
            raise ValueError("That opponent style was not included in the search.")
        before = job["request"].scenario.model_copy(update={"attackStyle": style})
        after = result.attempted.model_copy(update={"attackStyle": style})
        return compare(before, after, seed=row.validationSeed, trials=row.trials, horizon=result.horizon), before, after
