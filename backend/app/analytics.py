"""Spatial heuristics for starting positions or a supplied replay snapshot."""
from collections import deque
from hashlib import sha256
import json

import numpy as np

from .schemas import Analytics, DefensiveGap, LaneRisk, Point, Scenario, ShotLook
from .tactics import arrival_time, lane_arrivals, norm, shot_factors

COLUMNS = 30
ROWS = 19


def team_arrays(players):
    return (
        np.array([[player.x, player.y] for player in players]),
        np.array([[player.vx, player.vy] for player in players]),
        np.array([player.maxSpeed for player in players]),
        np.array([player.acceleration for player in players]),
        np.array([player.reactionTime for player in players]),
    )


def smooth(value):
    return 1 / (1 + np.exp(np.clip(-value, -40, 40)))


def scenario_at_frame(scenario, frame):
    if [p.id for p in frame.players] != [p.id for p in scenario.players]:
        raise ValueError("Replay frame must use the same ordered lineup as the setup")
    if frame.t < 0:
        raise ValueError("Replay time must be non-negative")
    data = scenario.model_dump()
    for player, snapshot in zip(data["players"], frame.players):
        player.update(snapshot.model_dump())
    data["ball"] = frame.ball.model_dump()
    return Scenario.model_validate(data)


def connected_gaps(pitch, direction, grid, control, defence):
    progress = grid[:, 0] if direction == 1 else pitch.length - grid[:, 0]
    active = (control >= 0.58) & (progress >= 0.56 * pitch.length)
    eligible = [player for player in defence if player.role != "Keeper"] or defence
    defenders = team_arrays(eligible)[0]
    cell_area = pitch.length * pitch.width / (COLUMNS * ROWS)
    gaps = []
    for start in np.flatnonzero(active):
        if not active[start]:
            continue
        active[start] = False
        queue = deque([int(start)])
        cells = []
        while queue:
            index = queue.popleft()
            cells.append(index)
            row, column = divmod(index, COLUMNS)
            for y, x in ((row - 1, column), (row + 1, column), (row, column - 1), (row, column + 1)):
                if not (0 <= y < ROWS and 0 <= x < COLUMNS):
                    continue
                next_cell = y * COLUMNS + x
                if active[next_cell]:
                    active[next_cell] = False
                    queue.append(next_cell)
        if len(cells) >= 3:
            x, y = grid[cells].mean(axis=0)
            nearest = int(np.argmin(norm(defenders - [x, y])))
            gaps.append(DefensiveGap(
                center=Point(x=x, y=y), cells=sorted(cells), area=len(cells) * cell_area,
                control=control[cells].mean(), nearestDefender=eligible[nearest].id,
            ))
    return sorted(gaps, key=lambda gap: (-gap.area, -gap.control, gap.center.y))[:3]


def analyze(scenario, frame=None):
    if frame is not None:
        scenario = scenario_at_frame(scenario, frame)
    attack = [player for player in scenario.players if player.team == "A"]
    defence = [player for player in scenario.players if player.team == "B"]
    width = scenario.pitch.width
    length = scenario.pitch.length
    xs = (np.arange(COLUMNS) + 0.5) * length / COLUMNS
    ys = (np.arange(ROWS) + 0.5) * width / ROWS
    grid = np.stack(np.meshgrid(xs, ys), axis=-1).reshape(-1, 2)
    defending = team_arrays(defence)
    arrival_a = arrival_time(grid[:, None], *team_arrays(attack)).min(axis=1)
    arrival_b = arrival_time(grid[:, None], *defending).min(axis=1)
    control = smooth(2.2 * (arrival_b - arrival_a))
    carrier = next((player for player in scenario.players if player.id == scenario.ball.owner), None)
    lanes = []
    shot = None
    if carrier is None or carrier.team == "A":
        start = np.array([scenario.ball.x, scenario.ball.y])
        receivers = [player for player in attack if player.id != scenario.ball.owner and player.role != "Keeper"]
        if receivers:
            ends = np.array([[player.x, player.y] for player in receivers])
            samples, margins = lane_arrivals(start, ends, *defending)
            for player, points, matrix in zip(receivers, samples, margins):
                sample, opponent = np.unravel_index(matrix.argmin(), matrix.shape)
                margin = matrix[sample, opponent]
                lanes.append(LaneRisk(
                    target=player.id, start=Point(x=start[0], y=start[1]), end=Point(x=player.x, y=player.y),
                    margin=margin, risk=smooth(-3.2 * margin), interceptor=defence[opponent].id,
                    contact=Point(x=points[sample, 0], y=points[sample, 1]),
                ))
        keeper = next((np.array([player.x, player.y]) for player in defence if player.role == "Keeper"), None)
        goal = length if scenario.direction == 1 else 0
        quality, distance, opening, pressure, clearance = shot_factors(
            start, goal, width / 2, scenario.pitch.goalWidth, defending[0], keeper,
        )
        shot = ShotLook(
            origin=Point(x=start[0], y=start[1]), proxy=quality, distance=distance, openingDegrees=np.degrees(opening),
            nearestDefenderDistance=pressure, keeperClearance=clearance,
        )
    input_ = [2, scenario.model_dump(mode="json"), None if frame is None else frame.t]
    evidence = sha256(json.dumps(input_, sort_keys=True, separators=(",", ":")).encode()).hexdigest()[:16]
    return Analytics(
        evidenceId=evidence, frameTime=frame.t if frame else None, columns=COLUMNS, rows=ROWS, attackControl=control.tolist(), lanes=lanes,
        gaps=connected_gaps(scenario.pitch, scenario.direction, grid, control, defence), shot=shot,
        method="Arrival-time heuristic using current positions, velocity, reaction delay and acceleration",
    )
