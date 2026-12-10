"""Bounded local Arena rounds with isolated design and a single reveal worker."""

import logging
from dataclasses import dataclass, field
from threading import Event, Lock, Thread
from time import perf_counter
from typing import Literal

from fastapi import APIRouter, HTTPException

from .arena_evaluation import MachineDesign, Receipt, evaluate
from .arena_protocol import (
    ChallengeRequest, DesignBank, Digest, HumanEntry, Manifest, Reveal, RoundId, SetName, Target,
    commitment, design_seeds, make_challenge, validate_moves, verify_reveal,
)
from .robust import RobustRequest, SearchCancelled, robust_search
from .schemas import AttackStyle, Contract, PlayerId, Scenario, Trace

MAX_ROUNDS = 12
State = Literal["locked", "submitted", "evaluating", "revealed", "cancelled", "error"]
Operation = Literal["design", "evaluation"]
logger = logging.getLogger(__name__)


class RoundView(Contract):
    manifest: Manifest
    scenario: Scenario
    commitment: Digest
    state: State
    humanMoves: tuple[Target, ...] | None
    machineReady: bool
    operation: Operation | None
    phase: str
    done: int
    total: int
    stopping: bool
    error: str | None
    receipt: Receipt | None


class ReplayBank(Contract):
    seed: int
    trial: int
    traces: dict[SetName, Trace]


@dataclass
class Round:
    manifest: Manifest
    scenario: Scenario
    reveal: Reveal
    fingerprint: str
    state: State = "locked"
    human: tuple[Target, ...] | None = None
    machine: tuple[Target, ...] | None = None
    design: MachineDesign | None = None
    receipt: Receipt | None = None
    replays: dict[AttackStyle, dict[SetName, Trace]] = field(default_factory=dict)
    operation: Operation | None = None
    phase: str = ""
    done: int = 0
    total: int = 0
    cancel: Event = field(default_factory=Event)
    error: str | None = None


def design_entry(scenario: Scenario, bank: DesignBank, eligible: tuple[PlayerId, ...], horizon: int, progress, cancelled):
    # This call has no access to the round, human entry, commitment salt or evaluation seeds.
    request = RobustRequest(scenario=scenario, seed=bank.seed, trials=bank.validationTrials,
                            searchTrials=bank.screeningTrials, maxDefenders=2, maxDisplacement=3,
                            styles=[draw.style for draw in bank.screening], allowedDefenders=list(eligible),
                            horizon=horizon)
    begin = perf_counter()
    result = robust_search(request, progress=progress, cancelled=cancelled)
    moves = tuple(Target(id=move.id, x=move.to.x, y=move.to.y) for move in result.attemptedMoves) if result.accepted else ()
    return validate_moves(scenario, moves), MachineDesign(
        supported=result.accepted, reason=result.reason, screened=result.screeningCandidates,
        generated=result.legalCandidates, durationMs=(perf_counter() - begin) * 1000,
    )


class ArenaService:
    def __init__(self):
        self.rounds: dict[str, Round] = {}
        self.lock = Lock()

    @staticmethod
    def view(entry: Round) -> RoundView:
        return RoundView(manifest=entry.manifest, scenario=entry.scenario, commitment=entry.fingerprint,
                         state=entry.state, humanMoves=entry.human, machineReady=entry.machine is not None,
                         operation=entry.operation, phase=entry.phase, done=entry.done, total=entry.total,
                         stopping=bool(entry.operation and entry.cancel.is_set()), error=entry.error, receipt=entry.receipt)

    def create(self, request: ChallengeRequest):
        with self.lock:
            used = {seed for entry in self.rounds.values() for seed in design_seeds(entry.manifest.design)}
            used.update(draw.seed for entry in self.rounds.values() for draw in entry.reveal.evaluation)
            scenario, manifest, reveal = make_challenge(request.pool, used=used)
            if len(self.rounds) >= MAX_ROUNDS:
                oldest = next(id_ for id_, entry in self.rounds.items() if entry.operation is None)
                del self.rounds[oldest]
            entry = Round(manifest, scenario, reveal, commitment(manifest, reveal))
            self.rounds[manifest.id] = entry
            return self.view(entry)

    def get(self, id_: str):
        with self.lock:
            return self.view(self.rounds[id_])

    def human(self, id_: str, submission: HumanEntry):
        with self.lock:
            entry = self.rounds[id_]
            moves = validate_moves(entry.scenario, submission.moves)
            if entry.human is not None:
                if entry.human != moves:
                    raise RuntimeError("Your submission is locked. Start a new round to place different defenders.")
                return self.view(entry)
            entry.human = moves
            return self.view(entry)

    def start(self, id_: str, operation: Operation):
        with self.lock:
            entry = self.rounds[id_]
            if (operation == "design" and entry.machine is not None) or entry.receipt is not None:
                return self.view(entry)
            if entry.operation == operation:
                return self.view(entry)
            if entry.human is None or (operation == "evaluation" and entry.machine is None):
                raise RuntimeError("Lock the required submissions before continuing.")
            if any(round_.operation for round_ in self.rounds.values()):
                raise RuntimeError("An Arena run is still active. Wait or cancel that run.")
            entry.operation = operation
            entry.state = "evaluating" if operation == "evaluation" else "locked"
            entry.phase = "Preparing"
            entry.done = 0
            entry.total = 0
            entry.cancel = Event()
            entry.error = None
            try:
                Thread(target=self._work, args=(entry, operation), daemon=True, name="arena-" + operation).start()
            except RuntimeError:
                entry.operation = None
                entry.state = "error"
                entry.error = "The local worker could not start. Retry on this round."
            return self.view(entry)

    def _work(self, entry: Round, operation: Operation):
        def progress(phase, done, total):
            with self.lock:
                entry.phase, entry.done, entry.total = phase, done, total

        try:
            check = entry.cancel.is_set
            if operation == "design":
                moves, design = design_entry(entry.scenario, entry.manifest.design, entry.manifest.eligible,
                                             entry.manifest.horizon, progress, check)
                with self.lock:
                    if check():
                        raise SearchCancelled
                    entry.machine, entry.design = moves, design
                    entry.operation, entry.state = None, "submitted"
            else:
                verify_reveal(entry.scenario, entry.manifest, entry.reveal, entry.fingerprint)
                result, traces = evaluate(entry.scenario, entry.manifest, entry.reveal,
                                          {"baseline": (), "human": entry.human, "machine": entry.machine},
                                          cancelled=check, progress=progress)
                receipt = Receipt(manifest=entry.manifest, commitment=entry.fingerprint, reveal=entry.reveal,
                                  machineDesign=entry.design, evaluation=result)
                with self.lock:
                    if check():
                        raise SearchCancelled
                    entry.replays, entry.receipt = traces, receipt
                    entry.operation, entry.state = None, "revealed"
        except SearchCancelled:
            with self.lock:
                entry.operation, entry.state = None, "cancelled"
        except Exception:
            logger.exception("Arena %s step failed", operation)
            with self.lock:
                entry.operation, entry.state = None, "error"
                entry.error = "The local operation stopped. Retry with the same locked bank."

    def cancel(self, id_: str):
        with self.lock:
            entry = self.rounds[id_]
            if entry.operation:
                entry.cancel.set()
            return self.view(entry)

    def replay(self, id_: str, style: AttackStyle):
        with self.lock:
            entry = self.rounds[id_]
            if entry.receipt is None:
                raise RuntimeError("Finish evaluation before opening a test replay.")
            if style not in entry.replays:
                raise ValueError("That style is outside the locked attack pool.")
            seed = next(draw.seed for draw in entry.reveal.evaluation if draw.style == style)
            return ReplayBank(seed=seed, trial=entry.manifest.representativeTrial, traces=entry.replays[style])

    def receipt(self, id_: str):
        with self.lock:
            receipt = self.rounds[id_].receipt
            if receipt is None:
                raise RuntimeError("The receipt becomes available after reveal.")
            return receipt


router = APIRouter(prefix="/api/arena/challenges")
service = ArenaService()


def call(operation, *args):
    try:
        return operation(*args)
    except KeyError as error:
        raise HTTPException(status_code=404, detail="This round expired. Lock a new challenge.") from error
    except RuntimeError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.post("", status_code=201)
def create_challenge(request: ChallengeRequest) -> RoundView:
    return call(service.create, request)


@router.get("/{id_}")
def get_challenge(id_: RoundId) -> RoundView:
    return call(service.get, id_)


@router.post("/{id_}/submit-human")
def submit_human(id_: RoundId, request: HumanEntry) -> RoundView:
    return call(service.human, id_, request)


@router.post("/{id_}/submit-machine", status_code=202)
def submit_machine(id_: RoundId) -> RoundView:
    return call(service.start, id_, "design")


@router.post("/{id_}/evaluate", status_code=202)
def evaluate_challenge(id_: RoundId) -> RoundView:
    return call(service.start, id_, "evaluation")


@router.post("/{id_}/cancel")
def cancel_challenge(id_: RoundId) -> RoundView:
    return call(service.cancel, id_)


@router.get("/{id_}/replay/{style}")
def replay_challenge(id_: RoundId, style: AttackStyle) -> ReplayBank:
    return call(service.replay, id_, style)


@router.get("/{id_}/receipt")
def challenge_receipt(id_: RoundId) -> Receipt:
    return call(service.receipt, id_)
