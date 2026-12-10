"""Spatial heuristics for starting positions or a supplied replay snapshot."""
from collections import deque
from hashlib import sha256
import json
from functools import lru_cache

import numpy as np

from .schemas import Analytics, Compactness, DefensiveGap, Frame, LaneRisk, Point, Scenario, ShotLook, ThreatReading, ThreatRegion
from .tactics import arrival_time, lane_arrivals, lane_margin, norm, shot_factors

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


def connected_cells(active):
    active = active.copy()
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
                if 0 <= y < ROWS and 0 <= x < COLUMNS:
                    next_cell = y * COLUMNS + x
                    if active[next_cell]:
                        active[next_cell] = False
                        queue.append(next_cell)
        if len(cells) >= 3:
            yield sorted(cells)


def connected_gaps(pitch, direction, grid, control, defence):
    progress = grid[:, 0] if direction == 1 else pitch.length - grid[:, 0]
    active = (control >= 0.58) & (progress >= 0.56 * pitch.length)
    eligible = [player for player in defence if player.role != "Keeper"] or defence
    defenders = team_arrays(eligible)[0]
    cell_area = pitch.length * pitch.width / (COLUMNS * ROWS)
    gaps = []
    for cells in connected_cells(active):
        x, y = grid[cells].mean(axis=0)
        nearest = int(np.argmin(norm(defenders - [x, y])))
        gaps.append(DefensiveGap(
            center=Point(x=x, y=y), cells=cells, area=len(cells) * cell_area,
            control=control[cells].mean(), nearestDefender=eligible[nearest].id,
        ))
    return sorted(gaps, key=lambda gap: (-gap.area, -gap.control, gap.center.y))[:3]


def compactness(players):
    positions = np.array([[p.x, p.y] for p in players if p.role != "Keeper"])
    if not len(positions):
        return Compactness(outfield=0, centroid=None, rms=None, depth=None, width=None)
    center = positions.mean(axis=0)
    depth, width = np.ptp(positions, axis=0)
    rms = np.sqrt(np.mean(np.sum((positions - center)**2, axis=1)))
    return Compactness(outfield=len(positions), centroid=Point(x=center[0], y=center[1]), rms=rms, depth=depth, width=width)


def threat_score(points, goal_x, center_y, goal_width, control, accessible):
    depth = np.maximum(np.abs(goal_x - points[..., 0]), 1e-6)
    distance = norm(points - [goal_x, center_y])
    open_angle = (np.arctan2(center_y + goal_width / 2 - points[..., 1], depth)
                  - np.arctan2(center_y - goal_width / 2 - points[..., 1], depth))
    geometry = .70 * np.exp(-distance / 24) + .30 * np.clip(open_angle / .36, 0, 1)
    return np.clip(geometry * control * accessible, 0, 1)


def threat_reading(scenario, grid, control, attack, defence, defending, lanes, ball_available, observed):
    pitch = scenario.pitch
    cell_area = pitch.length * pitch.width / (COLUMNS * ROWS)
    scores, high_area, lane = None, None, None
    regions = []
    if ball_available:
        ball = np.array([scenario.ball.x, scenario.ball.y])
        goal = pitch.length if scenario.direction == 1 else 0
        access = smooth(3.2 * lane_margin(ball, grid, *defending))
        scores = threat_score(grid, goal, pitch.width / 2, pitch.goalWidth, control, access)
        high = scores >= .50
        high_area = int(high.sum()) * cell_area
        for cells in connected_cells(high):
            x, y = grid[cells].mean(axis=0)
            regions.append(ThreatRegion(center=Point(x=x, y=y), cells=cells, area=len(cells) * cell_area, mean=scores[cells].mean()))
        forward = [item for item in lanes if (item.end.x - item.start.x) * scenario.direction >= 3]
        if forward:
            def lane_priority(item):
                point = np.array([item.end.x, item.end.y])
                attacker_control = control[norm(grid - point).argmin()]
                return threat_score(point, goal, pitch.width / 2, pitch.goalWidth, attacker_control, 1 - item.risk)
            lane = max(forward, key=lane_priority)
    partial = (observed and len(attack) + len(defence) != 22) or bool(scenario.tracking and scenario.tracking.video and len(scenario.players) != 22)
    return ThreatReading(scores=None if scores is None else scores.tolist(), cellArea=cell_area,
                         attackArea=int((control >= .58).sum()) * cell_area, highThreatArea=high_area,
                         regions=sorted(regions, key=lambda item: (-item.area, -item.mean, item.center.y))[:3],
                         lane=lane, compactness={"A": compactness(attack), "B": compactness(defence)}, partial=partial)


def analyze(scenario, frame=None, *, include_threat=False, observed=False, ball_known=True):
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
    ball_available = ball_known and (carrier is None or carrier.team == "A")
    if ball_available:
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
    if include_threat:
        input_.extend(["threat-proxy-1", observed, ball_known])
    evidence = sha256(json.dumps(input_, sort_keys=True, separators=(",", ":")).encode()).hexdigest()[:16]
    return Analytics(
        evidenceId=evidence, frameTime=frame.t if frame else None, columns=COLUMNS, rows=ROWS, attackControl=control.tolist(), lanes=lanes,
        gaps=connected_gaps(scenario.pitch, scenario.direction, grid, control, defence), shot=shot,
        method="Arrival-time heuristic using current positions, velocity, reaction delay and acceleration",
        threat=threat_reading(scenario, grid, control, attack, defence, defending, lanes, ball_available, observed) if include_threat else None,
    )



@lru_cache(maxsize=20)
def cached_threat(scenario_json, frame_json, observed, ball_known):
    scenario = Scenario.model_validate_json(scenario_json)
    frame = Frame.model_validate_json(frame_json) if frame_json else None
    return analyze(scenario, frame, include_threat=True, observed=observed, ball_known=ball_known)
