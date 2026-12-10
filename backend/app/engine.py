"""Batched, fixed-step football model. Trial zero of this same batch supplies the UI trace."""
from dataclasses import dataclass
from hashlib import sha256
import json

import numpy as np

from .schemas import Ball, Event, Frame, Metrics, ModelInfo, PlayerFrame, Scenario, Simulation, Trace
from .tactics import PASS_SPEED, lane_margin, norm, shot_factors, unit, wilson

DT = 0.1
MODEL = "tactitwin-v3"
ASSUMPTIONS = [
    "Synthetic short phase of play with acceleration-limited movement and utility-based decisions.",
    "Seeded reaction, passing and shooting variation. Ball travels in the pitch plane.",
    "First goal, loss of possession, or time limit ends the trial.",
    "Intervals cover sampling variability. Shot quality is an uncalibrated heuristic proxy.",
]
GOAL, TURNOVER, TIMEOUT = 1, 2, 3
LOOSE, PASS, SHOT = 0, 1, 2
OUTCOMES = {GOAL: "goal", TURNOVER: "turnover", TIMEOUT: "timeout"}


@dataclass
class BatchResult:
    outcomes: np.ndarray
    passes: np.ndarray
    completed: np.ndarray
    interceptions: np.ndarray
    shots: np.ndarray
    shot_quality: np.ndarray
    trace: Trace | None
    first_shot: np.ndarray
    trial_events: list[list[tuple]] | None = None


class Engine:
    def __init__(self, scenario: Scenario, seed: int, trials: int, horizon: float, trace: bool, *,
                 collect_events=False, trial_index=0):
        self.scenario = scenario
        self.length, self.width = scenario.pitch.length, scenario.pitch.width
        self.direction = scenario.direction
        self.horizon = horizon
        self.steps = int(np.ceil(horizon / DT - 1e-9))
        self.rows = np.arange(trials)
        self.trial_index = trial_index
        self.trial_events = [[] for _ in self.rows] if collect_events else None
        self.players = scenario.players
        self.ids = [player.id for player in self.players]
        self.attack = np.array([player.team == "A" for player in self.players])
        self.keeper = np.array([player.role == "Keeper" for player in self.players])
        self.outfield = ~self.keeper
        self.defenders = np.flatnonzero(~self.attack)
        self.pass_options = np.flatnonzero(self.attack & self.outfield)
        self.speed = np.array([p.maxSpeed for p in self.players])
        self.accel = np.array([p.acceleration for p in self.players])
        self.accuracy = np.array([p.passAccuracy for p in self.players])
        self.shot_error = np.array([p.shotError for p in self.players])
        self.home = np.array([[self.canonical_x(p.x), p.y] for p in self.players])
        self.pos = np.broadcast_to(self.home, (trials, len(self.players), 2)).copy()
        self.vel = np.broadcast_to(
            np.array([[p.vx * self.direction, p.vy] for p in self.players], dtype=float), self.pos.shape,
        ).copy()
        self.ball = np.tile([self.canonical_x(scenario.ball.x), scenario.ball.y], (trials, 1))
        self.owner = np.full(trials, self.ids.index(scenario.ball.owner) if scenario.ball.owner else -1)
        self.kicker = np.full(trials, -1)
        self.receiver = np.full(trials, -1)
        self.flight = np.zeros(trials, dtype=np.int8)
        self.ball_velocity = np.zeros_like(self.ball)
        self.remaining = np.zeros(trials)
        self.outcome = np.where((self.owner >= 0) & ~self.attack[self.owner], TURNOVER, 0)
        self.passes = np.zeros(trials, dtype=int)
        self.completed = np.zeros(trials, dtype=int)
        self.interceptions = np.zeros(trials, dtype=int)
        self.shots = np.zeros(trials, dtype=int)
        self.first_shot = np.full(trials, np.nan)
        self.quality = np.zeros(trials)
        rng = np.random.default_rng(seed)
        reaction = np.array([p.reactionTime for p in self.players])
        # A fixed-size row per trial makes previous trials stable when the budget grows.
        player_count = len(self.players)
        if trial_index:
            rng.standard_normal((trial_index, player_count + 120 * 5))
        draws = rng.standard_normal((trials, player_count + 120 * 5))
        self.delay = np.maximum(0, reaction + 0.13 * draws[:, :player_count])
        self.noise = draws[:, player_count:].reshape(trials, 120, 5).transpose(1, 0, 2)
        self.frames: list[Frame] = []
        self.events: list[Event] = []
        self.record = trace
        self.markers = np.flatnonzero(~self.attack & self.outfield)
        self.marked = self.pass_options
        self.assignments = self.marking_assignments() if scenario.policy == "man-marking" else []
        self.time = 0.0

    def marking_assignments(self):
        """Deterministic one-to-one assignments held for this short episode."""
        candidates = sorted(
            (float(norm(self.home[marker] - self.home[target])), int(marker), int(target))
            for marker in self.markers for target in self.marked
        )
        used_markers, used_targets, assignments = set(), set(), []
        for _, marker, target in candidates:
            if marker not in used_markers and target not in used_targets:
                assignments.append((marker, target))
                used_markers.add(marker)
                used_targets.add(target)
        return assignments

    def canonical_x(self, x):
        return x if self.direction == 1 else self.length - x

    def snapshot(self):
        if not self.record:
            return
        players = [
            PlayerFrame(
                id=player_id, x=self.canonical_x(x), y=y, vx=vx * self.direction, vy=vy,
            )
            for player_id, (x, y), (vx, vy) in zip(self.ids, self.pos[0], self.vel[0])
        ]
        x, y = self.ball[0]
        owner = self.ids[self.owner[0]] if self.owner[0] >= 0 else None
        self.frames.append(Frame(t=self.time, players=players, ball=Ball(x=self.canonical_x(x), y=y, owner=owner)))

    def event(self, kind, rows, players=None, targets=None, destination=None):
        if self.trial_events is not None:
            for index, row in enumerate(rows):
                self.trial_events[row].append((
                    self.time, kind,
                    self.ids[players[index]] if players is not None else None,
                    self.ids[targets[index]] if targets is not None else None,
                ))
        if self.record and len(rows) and rows[0] == 0:
            point = self.ball[0]
            self.events.append(Event(
                t=self.time, kind=kind,
                player=self.ids[players[0]] if players is not None else None,
                target=self.ids[targets[0]] if targets is not None else None,
                start={"x": self.canonical_x(point[0]), "y": point[1]} if kind == "pass" else None,
                end={"x": self.canonical_x(destination[0, 0]), "y": destination[0, 1]} if destination is not None
                    else {"x": self.canonical_x(point[0]), "y": point[1]} if kind == "receive" else None,
            ))

    def start_flight(self, rows, destination, pace, flight, receivers=None):
        travel = destination - self.ball[rows]
        self.remaining[rows] = norm(travel) / pace
        self.ball_velocity[rows] = unit(travel) * pace
        self.flight[rows] = flight
        self.kicker[rows] = self.owner[rows]
        self.receiver[rows] = receivers if receivers is not None else -1
        self.owner[rows] = -1

    def choose_action(self, index, active):
        rows = self.rows[active & (self.owner >= 0)]
        if not len(rows):
            return
        origin = self.ball[rows]
        carrier = self.owner[rows]
        noise = self.noise[index, rows]
        center = self.width / 2
        goal_distance = norm(origin - [self.length, center])
        angle = (self.length - origin[:, 0]) / np.maximum(goal_distance, 0.1)
        pressure = norm(origin[:, None] - self.pos[rows][:, self.defenders]).min(axis=1)
        quality = np.clip(
            0.85 * np.exp(-goal_distance / 19) * (0.42 + 0.58 * angle)
            * (0.45 + 0.55 * np.clip(pressure / 4, 0, 1)), 0, 1,
        )
        keepers = np.flatnonzero(~self.attack & self.keeper)
        if len(self.players) == 22:
            keeper = self.pos[rows, keepers[0]] if keepers.size else None
            quality, *_ = shot_factors(
                origin, self.length, center, self.scenario.pitch.goalWidth, self.pos[rows][:, self.defenders], keeper,
            )
        attack_style = self.scenario.attackStyle
        shot_threshold = {"standard": 0.29, "direct": 0.26, "possession": 0.34}[attack_style]
        shooting = (goal_distance < 24) & (quality + noise[:, 0] * 0.055 > shot_threshold)
        shot_rows = rows[shooting]
        if len(shot_rows):
            first_shot_rows = shot_rows[self.shots[shot_rows] == 0]
            self.first_shot[first_shot_rows] = self.time
            self.shots[shot_rows] += 1
            self.quality[shot_rows] += quality[shooting]
            reach = self.scenario.pitch.goalWidth / 2
            reference_y = self.pos[shot_rows, keepers[0], 1] if keepers.size else np.full(len(shot_rows), center)
            side = np.where(
                np.abs(reference_y - center) > 0.3, np.where(reference_y < center, 1, -1),
                np.where(noise[shooting, 2] > 0, 1, -1),
            )
            scatter = (0.55 + 2.2 * (1 - quality[shooting])) * self.shot_error[self.owner[shot_rows]]
            shot_y = center + side * reach * 0.59 + noise[shooting, 1] * scatter
            goal_line = np.full(len(shot_rows), self.length)
            self.event("shot", shot_rows, self.owner[shot_rows])
            self.start_flight(shot_rows, np.column_stack((goal_line, shot_y)), 23.5, SHOT)

        if not self.pass_options.size:
            return
        rows = rows[~shooting]
        if not len(rows):
            return
        origin = self.ball[rows]
        positions = self.pos[rows]
        velocities = self.vel[rows]
        ends = np.clip(
            positions[:, self.pass_options] + velocities[:, self.pass_options] * 0.33 + [0.75, 0],
            [0, 0], [self.length, self.width],
        )
        travel = ends - origin[:, None]
        distances = norm(travel)
        defenders = self.defenders
        margins = lane_margin(
            origin[:, None, :], ends,
            positions[:, None, defenders, :], velocities[:, None, defenders, :],
            self.speed[None, None, defenders], self.accel[None, None, defenders],
            self.delay[rows][:, None, defenders] * 0.55,
        )
        open_space = norm(ends[:, :, None] - positions[:, None, defenders]).min(axis=2)
        score = (
            0.055 * travel[:, :, 0] + 0.085 * np.minimum(open_space, 7)
            + 0.6 * np.clip(margins, -1.6, 1.2) - 0.025 * distances
        )
        max_distance = {"standard": 31, "direct": 38, "possession": 24}[attack_style]
        if attack_style == "direct":
            score += 0.036 * travel[:, :, 0]
        elif attack_style == "possession":
            score += 0.27 * np.clip(margins, -1.6, 1.2) - 0.025 * distances
        viable = (distances >= 3) & (distances <= max_distance) & (self.pass_options != self.owner[rows, None])
        score = np.where(viable, score, -np.inf)
        best = score.argmax(axis=1)
        choices = np.arange(len(rows))
        carrier_pressure = norm(origin[:, None] - positions[:, defenders]).min(axis=1)
        threshold = np.where(carrier_pressure < 3, 0.08, 0.46) + self.noise[index, rows, 3] * 0.13
        passing = score[choices, best] > threshold
        pass_rows = rows[passing]
        if len(pass_rows):
            receivers = self.pass_options[best[passing]]
            aim = ends[choices[passing], best[passing]].copy()
            aim[:, 1] += self.noise[index, pass_rows, 4] * (1.5 - self.accuracy[self.owner[pass_rows]])
            self.passes[pass_rows] += 1
            self.event("pass", pass_rows, self.owner[pass_rows], receivers, destination=aim)
            self.start_flight(pass_rows, aim, PASS_SPEED, PASS, receivers)

    def movement(self, active, step):
        ball = self.ball[:, None, :]
        center = self.width / 2
        goal = np.array([self.length - 1.0, center])
        rows = self.rows
        targets = np.broadcast_to(self.home, self.pos.shape).copy()
        attack_out = self.attack & self.outfield
        targets[:, attack_out, 0] += np.clip((ball[:, :, 0] - 17) * 0.22 + 3, 2, 13)
        targets[:, attack_out, 1] += np.clip((ball[:, :, 1] - center) * 0.18, -4, 4)
        if self.scenario.attackStyle == "direct":
            targets[:, attack_out, 0] += 4
        elif self.scenario.attackStyle == "possession":
            targets[:, attack_out] += (ball - targets[:, attack_out]) * [0.08, 0.15]
        carriers = rows[active & (self.owner >= 0)]
        carrier_ids = self.owner[carriers]
        carrier_positions = self.pos[carriers, carrier_ids]
        targets[carriers, carrier_ids] = carrier_positions + unit(goal - carrier_positions) * 6

        defend_out = ~self.attack & self.outfield
        if np.any(defend_out):
            style = self.scenario.policy
            chase = {"balanced": 1.0, "press": 1.0, "low-block": 0.50, "zonal": 0.60, "man-marking": 0.70}[style]
            depth = {"balanced": 1.0, "press": -0.8, "low-block": 4.8, "zonal": 2.3, "man-marking": 0.5}[style]
            protect = self.home[defend_out].copy()
            protect[:, 0] += depth
            targets[:, defend_out] = protect + (ball - protect) * [0.10, 0.23]
            distance_to_ball = norm(self.pos - ball)
            nearest = np.argmin(np.where(defend_out, distance_to_ball, np.inf), axis=1)
            chase_target = self.ball + self.ball_velocity * 0.14
            if style == "press":
                targets[:, defend_out] += (chase_target[:, None] - targets[:, defend_out]) * 0.40
            if style == "zonal":
                # Cover local longitudinal bands with narrower support against a central attack.
                targets[:, defend_out, 1] = center + (targets[:, defend_out, 1] - center) * 0.78
                chase *= np.where(distance_to_ball[rows, nearest, None] < 11, 1, 0.35)
            elif style == "man-marking":
                for marker, opponent in self.assignments:
                    goal_side = self.pos[:, opponent] + [1.5, 0]
                    targets[:, marker] = 0.28 * targets[:, marker] + 0.72 * goal_side
            targets[rows, nearest] += (chase_target - targets[rows, nearest]) * chase

        for playing_attack, home_goal in [(True, 0), (False, self.length)]:
            mask = self.keeper & (self.attack == playing_attack)
            if np.any(mask):
                targets[:, mask, 0] = home_goal + (2.9 if playing_attack else -2.9)
                targets[:, mask, 1] = np.clip(center + (ball[:, :, 1] - center) * 0.48, center - 3.6, center + 3.6)

        free = active & (self.owner < 0) & (self.flight != SHOT)
        pass_rows = rows[free & (self.receiver >= 0)]
        targets[pass_rows, self.receiver[pass_rows]] = (
            self.ball[pass_rows] + self.ball_velocity[pass_rows] * self.remaining[pass_rows, None]
        )
        loose_rows = rows[free & (self.flight == LOOSE)]
        if len(loose_rows):
            distance = norm(self.pos[loose_rows] - self.ball[loose_rows, None])
            for team in (self.attack, ~self.attack):
                runner = np.where(team, distance, np.inf).argmin(axis=1)
                targets[loose_rows, runner] = self.ball[loose_rows]
        targets = np.clip(targets, [0, 0], [self.length, self.width])
        delta = targets - self.pos
        desired_speed = np.minimum(self.speed, norm(delta) * 2.1)
        desired = unit(delta) * desired_speed[..., None]
        # Blend a short-range spacing force into steering without moving players instantaneously.
        separation = self.pos[:, :, None] - self.pos[:, None, :]
        separation_distance = norm(separation)
        spacing = np.maximum(0, 0.64 - separation_distance)
        direction = separation / np.maximum(separation_distance[..., None], 1e-8)
        desired += (direction * spacing[..., None]).sum(axis=2) * 1.5
        desired *= np.minimum(1, self.speed / np.maximum(norm(desired), 1e-8))[..., None]
        moving = active[:, None] & (self.time >= self.delay)
        change = desired - self.vel
        change = unit(change) * np.minimum(norm(change), self.accel * step)[..., None]
        self.vel += np.where(moving[..., None], change, 0)
        older = self.pos.copy()
        self.pos += np.where(active[:, None, None], self.vel * step, 0)
        np.clip(self.pos, [0, 0], [self.length, self.width], out=self.pos)
        return older

    def advance_ball(self, active, older, step):
        holding = self.rows[active & (self.owner >= 0)]
        if len(holding):
            owners = self.owner[holding]
            self.ball[holding] = self.pos[holding, owners]
            distances = norm(self.pos[holding] - self.ball[holding, None])
            defenders = np.where(self.attack, np.inf, distances)
            closest = defenders.argmin(axis=1)
            tackled = defenders.min(axis=1) < np.where(self.keeper[closest], 1.0, 0.87)
            losses = holding[tackled]
            self.owner[losses] = closest[tackled]
            self.ball[losses] = self.pos[losses, self.owner[losses]]
            self.outcome[losses] = TURNOVER
            self.event("tackle", losses, self.owner[losses])

        rows = self.rows[active & (self.owner < 0)]
        if not len(rows):
            return
        initial = self.ball[rows].copy()
        mode = self.flight[rows].copy()
        elapsed = np.minimum(step, self.remaining[rows])
        self.ball[rows] += self.ball_velocity[rows] * elapsed[:, None]
        self.remaining[rows] -= elapsed

        # Sweep ball and player together through this tick to detect timed contact.
        # A kick may reach its endpoint before the player finishes the full tick.
        travel_fraction = np.where(mode == LOOSE, 1.0, elapsed / step)
        start = initial[:, None] - older[rows]
        player_end = older[rows] + (self.pos[rows] - older[rows]) * travel_fraction[:, None, None]
        end = self.ball[rows, None] - player_end
        change = end - start
        closest_time = np.clip(-np.sum(start * change, axis=-1) / np.maximum(norm(change)**2, 1e-10), 0, 1)
        distance = norm(start + closest_time[..., None] * change)
        shot = mode[:, None] == SHOT
        reach = np.where(shot, np.where(self.keeper, 0.95, 0.44), 0.82)
        eligible = (distance <= reach) & (np.arange(len(self.players)) != self.kicker[rows, None])
        eligible &= ~shot | ~self.attack
        contact = np.where(eligible, closest_time + 0.05 * distance, np.inf)
        collector = contact.argmin(axis=1)
        collected = np.isfinite(contact.min(axis=1))
        won = rows[collected]
        winners = collector[collected]
        won_mode = mode[collected]
        self.owner[won] = winners
        self.ball[won] = self.pos[won, winners]
        self.flight[won] = LOOSE
        self.kicker[won] = -1
        self.receiver[won] = -1
        self.ball_velocity[won] = 0
        self.remaining[won] = 0
        retained = self.attack[winners]
        completed = retained & (won_mode == PASS)
        self.completed[won[completed]] += 1
        self.event("receive", won[completed], winners[completed])
        recovered = won_mode == LOOSE
        self.event("recovery", won[recovered], winners[recovered])
        self.outcome[won[~retained]] = TURNOVER
        stopped = ~retained & ~recovered
        saves = stopped & (won_mode == SHOT) & self.keeper[winners]
        self.event("save", won[saves], winners[saves])
        self.event("interception", won[stopped & ~saves], winners[stopped & ~saves])
        self.interceptions[won[stopped & ~saves]] += 1

        x, y = self.ball[rows].T
        out = (x < 0) | (x > self.length + 1e-7) | (y < 0) | (y > self.width)
        finished = ~collected & (mode == SHOT) & (self.remaining[rows] <= 1e-9)
        scored = finished & (np.abs(y - self.width / 2) <= self.scenario.pitch.goalWidth / 2)
        wide = ~collected & (out | finished) & ~scored
        self.outcome[rows[scored]] = GOAL
        self.outcome[rows[wide]] = TURNOVER
        self.event("goal", rows[scored], self.kicker[rows[scored]])
        self.event("wide", rows[wide], self.kicker[rows[wide]])
        stopped_pass = rows[~collected & (mode == PASS) & (self.remaining[rows] <= 1e-9)]
        self.flight[stopped_pass] = LOOSE
        self.receiver[stopped_pass] = -1
        self.kicker[stopped_pass] = -1
        self.ball_velocity[stopped_pass] = 0
        np.clip(self.ball, [0, 0], [self.length, self.width], out=self.ball)

    def run(self):
        self.snapshot()
        if self.outcome[0] == TURNOVER:
            self.event("recovery", self.rows[self.outcome == TURNOVER], self.owner[self.outcome == TURNOVER])
        for index in range(self.steps):
            active = self.outcome == 0
            if not active.any():
                break
            if index % 6 == 4:
                self.choose_action(index, active)
            next_time = min(self.horizon, round((index + 1) * DT, 8))
            step = next_time - self.time
            older = self.movement(active, step)
            self.time = next_time
            self.advance_ball(active, older, step)
            if active[0]:
                self.snapshot()
        timed_out = self.rows[self.outcome == 0]
        self.outcome[timed_out] = TIMEOUT
        self.event("timeout", timed_out)
        trace = Trace(trial=self.trial_index + 1, outcome=OUTCOMES[self.outcome[0]], frames=self.frames, events=self.events) if self.record else None
        return BatchResult(self.outcome, self.passes, self.completed, self.interceptions, self.shots, self.quality, trace, self.first_shot, self.trial_events)


def rollouts(scenario, *, seed, trials, horizon, trace=False, collect_events=False, trial_index=0):
    return Engine(scenario, seed, trials, horizon, trace, collect_events=collect_events, trial_index=trial_index).run()


def summarize(batch: BatchResult):
    count = len(batch.outcomes)
    outcomes = {label: int((batch.outcomes == value).sum()) for value, label in OUTCOMES.items()}
    passes, completed, shots = int(batch.passes.sum()), int(batch.completed.sum()), int(batch.shots.sum())
    return Metrics(
        outcomes=outcomes,
        goalRate=outcomes["goal"] / count,
        goalInterval=wilson(outcomes["goal"], count),
        turnoverRate=outcomes["turnover"] / count,
        passAttempts=passes,
        completedPasses=completed,
        passCompletion=completed / passes if passes else None,
        interceptions=int(batch.interceptions.sum()),
        shots=shots,
        shotQuality=float(batch.shot_quality.sum() / shots) if shots else None,
    )


def evidence_id(scenario, seed, trials, horizon):
    encoded = json.dumps([MODEL, scenario.model_dump(mode="json"), int(seed), int(trials), float(horizon)],
                         sort_keys=True, separators=(",", ":")).encode()
    return sha256(encoded).hexdigest()[:16]


def model_info(scenario, seed, trials, horizon):
    return ModelInfo(
        seed=seed, trials=trials, horizon=horizon, step=DT, version=MODEL,
        policy=scenario.policy, attackStyle=scenario.attackStyle,
        evidenceId=evidence_id(scenario, seed, trials, horizon), assumptions=ASSUMPTIONS + (
            ["Full-pitch shot utility uses opening angle, distance, pressure and goalkeeper coverage."]
            if len(scenario.players) == 22 else []
        ),
    )


def simulate(scenario, *, seed, trials, horizon):
    batch = rollouts(scenario, seed=seed, trials=trials, horizon=horizon, trace=True)
    return Simulation(metrics=summarize(batch), trace=batch.trace, model=model_info(scenario, seed, trials, horizon))
