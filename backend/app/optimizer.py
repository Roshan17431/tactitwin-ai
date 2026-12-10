from dataclasses import dataclass
from itertools import combinations
from math import cos, hypot, pi, sin

import numpy as np

from .comparison import check_pair, describe, paired_delta
from .engine import rollouts, summarize
from .schemas import Comparison, Move, Optimization, OptimizeRequest, Point, RankedCandidate, Scenario
from .tactics import lane_margin, norm

SHORTLIST = 12
PAIR_SHORTLIST = 6
MIN_SPACING = 0.85
MINIMUM_GAIN = 0.01


@dataclass
class Candidate:
    scenario: Scenario
    moves: list[Move]
    geometry: float
    displacement: float


def geometric_priority(scenario):
    original = scenario
    direction = original.direction
    pitch = original.pitch
    start = np.array([original.ball.x, original.ball.y])
    attack = [p for p in original.players if p.team == "A" and p.role != "Keeper" and p.id != original.ball.owner]
    endpoints = np.array([[p.x + 1.8 * direction, p.y] for p in attack] + [
        [start[0] + direction * max(8, pitch.length * 0.20), pitch.width * .5],
        [start[0] + direction * max(6, pitch.length * 0.14), pitch.width * .34],
        [start[0] + direction * max(6, pitch.length * 0.14), pitch.width * .66],
    ])
    endpoints = np.clip(endpoints, [0, 0], [pitch.length, pitch.width])
    defenders = [p for p in original.players if p.team == "B" and p.role != "Keeper"]
    if not defenders:
        return 0.0
    positions = np.array([[p.x, p.y] for p in defenders])
    velocities = np.array([[p.vx, p.vy] for p in defenders])
    speed = np.array([p.maxSpeed for p in defenders])
    acceleration = np.array([p.acceleration for p in defenders])
    reaction = np.array([p.reactionTime for p in defenders])
    gaps = lane_margin(start, endpoints, positions, velocities, speed, acceleration, reaction)
    control = 1 / (1 + np.exp(np.clip(gaps * 3.2, -40, 40)))
    pressure = np.exp(-norm(positions - start).min() / 8)
    return float(control.mean() + 0.25 * pressure)


def candidates(scenario, allowed, radius, max_defenders=1):
    defenders = {
        player.id for player in scenario.players if player.team == "B"
        and player.role != "Keeper" and player.id != scenario.ball.owner
    }
    requested = set(allowed) if allowed is not None else defenders
    if requested - defenders:
        raise ValueError("Only eligible outfield defenders without ball possession can be moved")
    result = [Candidate(scenario, [], geometric_priority(scenario), 0)]
    for index, player in enumerate(scenario.players):
        if player.id not in requested:
            continue
        for displacement in (radius * 0.5, radius):
            for bearing in range(8):
                theta = bearing * pi / 4
                x = player.x + cos(theta) * displacement
                y = player.y + sin(theta) * displacement
                if not (0 <= x <= scenario.pitch.length and 0 <= y <= scenario.pitch.width):
                    continue
                if any((x - p.x)**2 + (y - p.y)**2 < MIN_SPACING**2 for p in scenario.players if p.id != player.id):
                    continue
                moved = player.model_copy(update={"x": x, "y": y})
                updated = scenario.model_copy(update={
                    "players": [*scenario.players[:index], moved, *scenario.players[index + 1:]],
                })
                move = Move(id=player.id, origin=Point(x=player.x, y=player.y), to=Point(x=x, y=y))
                result.append(Candidate(updated, [move], geometric_priority(updated), displacement))
    if max_defenders == 2:
        result.extend(combined_candidates(scenario, shortlist(result)[1:]))
    return result


def combined_candidates(scenario, singles):
    for left, right in combinations(singles, 2):
        a, b = left.moves[0], right.moves[0]
        if a.id == b.id or hypot(a.to.x - b.to.x, a.to.y - b.to.y) < MIN_SPACING:
            continue
        positions = {a.id: a.to, b.id: b.to}
        players = [
            player.model_copy(update=positions[player.id].model_dump()) if player.id in positions else player
            for player in scenario.players
        ]
        setup = scenario.model_copy(update={"players": players})
        yield Candidate(setup, [a, b], geometric_priority(setup), left.displacement + right.displacement)


def shortlist(pool):
    unchanged, *moves = pool
    by_geometry = sorted((item for item in moves if len(item.moves) == 1), key=lambda item: item.geometry, reverse=True)
    pairs = sorted((item for item in moves if len(item.moves) == 2), key=lambda item: item.geometry, reverse=True)
    # Include the strongest geometry for each defender before filling from the overall ranking.
    representatives = {}
    for item in by_geometry:
        representatives.setdefault(item.moves[0].id, item)
    leaders = list(representatives.values())[:SHORTLIST]
    visited = {id(item) for item in leaders}
    extra = [item for item in by_geometry if id(item) not in visited]
    return [unchanged, *(leaders + extra)[:SHORTLIST], *pairs[:PAIR_SHORTLIST]]


def optimize(request: OptimizeRequest):
    scenario = request.scenario
    if request.original is not None:
        check_pair(request.original, scenario)
    pool = candidates(scenario, request.allowedDefenders, request.maxDisplacement, request.maxDefenders)
    search_trials = request.searchTrials or (48 if len(scenario.players) == 22 else 96)
    policies = [scenario.policy, "low-block" if scenario.policy != "low-block" else "press"]
    ranked = []
    for item in shortlist(pool):
        metrics = {}
        for policy in policies:
            setup = item.scenario.model_copy(update={"policy": policy})
            batch = rollouts(setup, seed=request.seed, trials=search_trials, horizon=request.horizon)
            metrics[policy] = summarize(batch)
        splits = {policy: report.goalRate for policy, report in metrics.items()}
        goal_rate = (2 * splits[policies[0]] + splits[policies[1]]) / 3
        ranked.append((item, RankedCandidate(
            moves=item.moves, searchGoalRate=goal_rate, perPolicy=splits,
            primaryMetrics=metrics[policies[0]], totalDisplacement=item.displacement,
        )))
    ranked.sort(key=lambda row: (row[1].searchGoalRate, row[0].displacement))
    best = ranked[0][0]

    fresh_seed = int(np.random.SeedSequence([request.seed, 0x54414354]).generate_state(1)[0])
    if fresh_seed == request.seed:
        fresh_seed = (request.seed + 1) % 2**32
    settings = {"seed": fresh_seed, "trials": request.trials, "horizon": request.horizon}
    before = rollouts(scenario, trace=True, **settings)
    attempt = rollouts(best.scenario, trace=True, **settings) if best.moves else before
    attempted_delta = paired_delta(before, attempt, identical=not best.moves)
    accepted = bool(best.moves and attempted_delta.goalRate <= -MINIMUM_GAIN and attempted_delta.interval[1] < 0)
    recommended = best.scenario if accepted else scenario
    checked = attempt if accepted else before
    original_result = describe(scenario, settings, before)
    edited_result = describe(recommended, settings, checked) if accepted else original_result
    reference = None
    if request.original is not None:
        reference = original_result if request.original == scenario else describe(
            request.original, settings, rollouts(request.original, trace=True, **settings),
        )
    return Optimization(
        reference=reference, validation=Comparison(
            original=original_result, edited=edited_result,
            delta=attempted_delta if accepted else paired_delta(before, before, identical=True),
        ),
        attemptedDelta=attempted_delta, attemptedMetrics=summarize(attempt),
        attemptedMoves=best.moves, recommended=recommended,
        moves=best.moves if accepted else [], accepted=accepted,
        candidates=[row[1] for row in ranked], generatedCount=len(pool),
        searchSeed=request.seed, searchTrials=search_trials, maxDefenders=request.maxDefenders,
        maxDisplacement=request.maxDisplacement, minSpacing=MIN_SPACING, policies=policies,
    )
