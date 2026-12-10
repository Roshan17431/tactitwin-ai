import numpy as np

from .schemas import Analytics, LaneRisk, Point
from .tactics import arrival_time, lane_margin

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


def analyze(scenario):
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
    if carrier is None or carrier.team == "A":
        start = np.array([scenario.ball.x, scenario.ball.y])
        receivers = [player for player in attack if player.id != scenario.ball.owner and player.role != "Keeper"]
        if receivers:
            ends = np.array([[player.x, player.y] for player in receivers])
            margins = lane_margin(start, ends, *defending)
            lanes = [
                LaneRisk(target=player.id, start=Point(x=start[0], y=start[1]), end=Point(x=player.x, y=player.y),
                         margin=margin, risk=risk)
                for player, margin, risk in zip(receivers, margins, smooth(-3.2 * margins))
            ]
    return Analytics(
        columns=COLUMNS, rows=ROWS, attackControl=control.tolist(), lanes=lanes,
        method="Arrival-time heuristic using current positions, velocity, reaction delay and acceleration",
    )
