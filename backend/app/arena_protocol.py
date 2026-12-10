"""Immutable Arena inputs, geometry checks, and the commit-and-reveal contract."""

import hashlib
import hmac
import json
from math import hypot
from secrets import randbits, token_hex
from typing import Annotated, Literal
from uuid import uuid4

from pydantic import ConfigDict, Field

from .engine import MODEL
from .optimizer import MIN_SPACING
from .robust import STYLES, VERSION as OPTIMIZER, bank_seeds
from .scenarios import DEFAULT_SCENARIO, load_scenarios
from .schemas import AttackStyle, Contract, PlayerId, Policy, Scenario

PROTOCOL = "arena-1"
MAX_MOVES = 2
MAX_DISTANCE_M = 3
SetName = Literal["baseline", "human", "machine"]
SETS: tuple[SetName, ...] = ("baseline", "human", "machine")
Seed = Annotated[int, Field(ge=0, le=2**32 - 1)]
Digest = Annotated[str, Field(pattern=r"^[0-9a-f]{64}$")]
RoundId = Annotated[str, Field(pattern=r"^[0-9a-f]{32}$")]


class FrozenContract(Contract):
    model_config = ConfigDict(frozen=True)


class ChallengeRequest(Contract):
    pool: Literal["duel", "full"] = "full"


class AttackDraw(FrozenContract):
    style: AttackStyle
    seed: Seed


class DesignBank(FrozenContract):
    optimizer: Literal["minimax-1"] = OPTIMIZER
    seed: Seed
    screeningTrials: Literal[40] = 40
    validationTrials: Literal[128] = 128
    screening: tuple[AttackDraw, ...]
    validation: tuple[AttackDraw, ...]


class Opponent(FrozenContract):
    style: AttackStyle
    weight: Literal[1] = 1


class Manifest(FrozenContract):
    protocol: Literal["arena-1"] = PROTOCOL
    id: RoundId
    scenarioId: Literal["full-pitch-channel", "defensive-gap"]
    scenarioHash: Digest
    source: Literal["Bundled synthetic fixture"] = "Bundled synthetic fixture"
    engine: str
    defence: Policy
    eligible: tuple[PlayerId, ...]
    maxMoves: Literal[2] = MAX_MOVES
    maxDistanceCm: Literal[300] = MAX_DISTANCE_M * 100
    minSpacingCm: Literal[85] = round(MIN_SPACING * 100)
    edit: Literal["starting-positions-only"] = "starting-positions-only"
    tests: Literal["held-out-draws-known-styles"] = "held-out-draws-known-styles"
    opponents: tuple[Opponent, ...] = Field(min_length=2, max_length=3)
    horizon: Literal[10] = 10
    trials: Literal[256] = 256
    minimumEffectBp: Literal[100] = 100
    objective: Literal["worst-then-mean-then-displacement"] = "worst-then-mean-then-displacement"
    representativeTrial: Literal[1] = 1
    design: DesignBank


class Reveal(FrozenContract):
    salt: Digest
    evaluation: tuple[AttackDraw, ...] = Field(min_length=2, max_length=3)


class Target(FrozenContract):
    id: PlayerId
    x: float
    y: float


class HumanEntry(Contract):
    moves: tuple[Target, ...] = Field(default=(), max_length=MAX_MOVES)


def canonical(value) -> bytes:
    """Compact UTF-8 JSON with sorted keys. Commitment inputs contain only integers and strings."""
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


def scenario_digest(scenario: Scenario) -> str:
    return hashlib.sha256(canonical(scenario.model_dump(mode="json"))).hexdigest()


def commitment(manifest: Manifest, reveal: Reveal) -> str:
    payload = {"manifest": manifest.model_dump(mode="json"), "reveal": reveal.model_dump(mode="json")}
    return hashlib.sha256(canonical(payload)).hexdigest()


def eligible_defenders(scenario: Scenario) -> tuple[str, ...]:
    return tuple(player.id for player in scenario.players if player.team == "B"
                 and player.role != "Keeper" and player.id != scenario.ball.owner)


def source_scenario(scenario_id: str = DEFAULT_SCENARIO) -> Scenario:
    scenario = next((item for item in load_scenarios() if item.id == scenario_id), None)
    if scenario is None or not scenario.synthetic or scenario.tracking:
        raise ValueError("The bundled Arena fixture is unavailable.")
    return scenario


def design_bank(seed: int, styles: tuple[AttackStyle, ...]) -> DesignBank:
    screening, validation = bank_seeds(seed, styles)
    return DesignBank(seed=seed,
                      screening=tuple(AttackDraw(style=s, seed=screening[s]) for s in styles),
                      validation=tuple(AttackDraw(style=s, seed=validation[s]) for s in styles))


def design_seeds(design: DesignBank) -> set[int]:
    return {design.seed, *(draw.seed for draw in (*design.screening, *design.validation))}


def make_challenge(pool: str, *, used: set[int], random_seed=lambda: randbits(32)):
    scenario = source_scenario()
    if len(scenario.players) != 22:
        raise ValueError("The Arena fixture requires a complete 11v11 lineup.")
    styles = STYLES[:2] if pool == "duel" else STYLES
    for _ in range(64):
        design = design_bank(random_seed(), styles)
        if not design_seeds(design) & used:
            break
    else:
        raise ValueError("Could not allocate an independent design bank.")
    manifest = Manifest(id=uuid4().hex, scenarioId=DEFAULT_SCENARIO, scenarioHash=scenario_digest(scenario), engine=MODEL,
                        defence=scenario.policy, eligible=eligible_defenders(scenario),
                        opponents=tuple(Opponent(style=style) for style in styles), design=design)
    used_here = used | design_seeds(design)
    evaluation = []
    for style in styles:
        for _ in range(64):
            seed = random_seed()
            if seed not in used_here:
                used_here.add(seed)
                evaluation.append(AttackDraw(style=style, seed=seed))
                break
        else:
            raise ValueError("Could not allocate an independent evaluation bank.")
    reveal = Reveal(salt=token_hex(32), evaluation=tuple(evaluation))
    return scenario, manifest, reveal


def verify_reveal(scenario: Scenario, manifest: Manifest, reveal: Reveal, expected: str):
    if (manifest.engine != MODEL or manifest.scenarioId != scenario.id or manifest.defence != scenario.policy
            or manifest.scenarioHash != scenario_digest(scenario)):
        raise ValueError("The receipt requires a different source snapshot or simulation engine.")
    if manifest.eligible != eligible_defenders(scenario):
        raise ValueError("The receipt's eligible players do not match the source.")
    styles = tuple(row.style for row in manifest.opponents)
    if styles not in (STYLES[:2], STYLES) or tuple(draw.style for draw in reveal.evaluation) != styles:
        raise ValueError("The receipt's attack pool is invalid.")
    seeds = {draw.seed for draw in reveal.evaluation}
    if manifest.design != design_bank(manifest.design.seed, styles) or len(seeds) != len(styles) or seeds & design_seeds(manifest.design):
        raise ValueError("The receipt's design and evaluation banks are invalid.")
    if not hmac.compare_digest(commitment(manifest, reveal), expected):
        raise ValueError("The revealed attack bank does not match the locked commitment.")


def validate_moves(scenario: Scenario, moves: tuple[Target, ...]) -> tuple[Target, ...]:
    if len(moves) > MAX_MOVES:
        raise ValueError("You may move up to two defenders.")
    if len({move.id for move in moves}) != len(moves):
        raise ValueError("A defender may only appear once in a submission.")
    by_id = {player.id: player for player in scenario.players}
    eligible = eligible_defenders(scenario)
    altered = {}
    for move in moves:
        if move.id not in eligible:
            raise ValueError("Only eligible outfield defenders may move.")
        origin = by_id[move.id]
        distance = hypot(move.x - origin.x, move.y - origin.y)
        if distance > MAX_DISTANCE_M + 1e-9:
            raise ValueError(f"{origin.name} is more than 3 m from the starting position.")
        if not (0 <= move.x <= scenario.pitch.length and 0 <= move.y <= scenario.pitch.width):
            raise ValueError("Positions must be inside the pitch.")
        if distance > 1e-9:
            altered[move.id] = move
    for move in altered.values():
        if any(other.id != move.id and hypot(move.x - other.x, move.y - other.y) < MIN_SPACING - 1e-9
               for other in (altered.get(player.id, player) for player in scenario.players)):
            raise ValueError("Defenders must leave at least 0.85 m between player starting positions.")
    return tuple(altered[player] for player in eligible if player in altered)


def apply_moves(scenario: Scenario, moves: tuple[Target, ...]) -> Scenario:
    targets = {move.id: {"x": move.x, "y": move.y} for move in moves}
    return scenario.model_copy(update={"players": [
        player.model_copy(update=targets[player.id]) if player.id in targets else player
        for player in scenario.players
    ]})


def displacement(scenario: Scenario, moves: tuple[Target, ...]) -> float:
    baseline = {player.id: player for player in scenario.players}
    return sum(hypot(move.x - baseline[move.id].x, move.y - baseline[move.id].y) for move in moves)
