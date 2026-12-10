"""Local, frozen-protocol trajectory evaluation on anonymized Metrica match groups."""
from collections import Counter
from dataclasses import dataclass
from hashlib import sha256
from pathlib import Path
from time import perf_counter
from typing import Annotated, Literal
import json

import numpy as np
from pydantic import Field, model_validator

from .engine import MODEL, rollouts
from .metrica import LENGTH, MAX_RAW, SOURCE, WIDTH, recorded_events, team_samples
from .schemas import Ball, Contract, Pitch, Player, Scenario

PROTOCOL = "metrica-forecast-1"
FPS = 25
HORIZONS = (1, 2, 3)
OFFSETS = (0, *range(5, 76, 5))
SEEDS = (77, 337, 1107, 2718)
WINDOWS = 24
MAX_SOURCE_FRAME = 15 * 60 * FPS
MODELS = ("constant-position", "constant-velocity", "default-engine")
MODEL_CARD = Path(__file__).resolve().parents[2] / ".tactitwin-local" / "model-card.json"
CARD_LIMIT = 192 * 1024


class MatchInput(Contract):
    id: str = Field(pattern=r"^[a-zA-Z0-9_-]{1,32}$")
    split: Literal["development", "holdout"]
    revision: str = Field(pattern=r"^[0-9a-f]{40}$")
    home: str
    away: str
    events: str
    homeKeeper: str = Field(pattern=r"^A[0-9]{1,2}$")
    awayKeeper: str = Field(pattern=r"^B[0-9]{1,2}$")


class EvaluationInput(Contract):
    matches: list[MatchInput] = Field(min_length=1, max_length=6)

    @model_validator(mode="after")
    def disjoint(self):
        if len({match.id for match in self.matches}) != len(self.matches):
            raise ValueError("Each match may occur in only one group")
        return self


HexDigest = Annotated[str, Field(pattern=r"^[0-9a-f]{64}$")]


class SourceHashes(Contract):
    home: HexDigest
    away: HexDigest
    events: HexDigest


class MatchCard(Contract):
    id: str
    split: Literal["development", "holdout"]
    revision: str
    source: str
    hashes: SourceHashes
    selected: list[int]
    screened: int
    exclusions: dict[str, int]


class Score(Contract):
    split: Literal["development", "holdout", "exploratory"]
    horizon: Literal[1, 2, 3]
    model: Literal["constant-position", "constant-velocity", "default-engine"]
    windows: int
    playerPoints: int
    playerEndpoints: int
    adeM: float
    fdeM: float
    ballPoints: int
    ballEndpoints: int
    ballAdeM: float | None
    ballFdeM: float | None
    simulatedCoverage: float | None


class ModelCard(Contract):
    protocol: Literal["metrica-forecast-1"]
    engine: str
    configHash: HexDigest
    elapsedMs: float
    matches: list[MatchCard] = Field(min_length=1, max_length=6)
    scores: list[Score] = Field(max_length=27)
    seeds: list[int] = Field(min_length=1, max_length=16)
    heldOut: bool
    fitted: Literal[False] = False
    eventScoring: Literal[False] = False


@dataclass
class Window:
    scenario: Scenario
    truth: np.ndarray
    ball: np.ndarray


def read_source(path):
    with path.open("rb") as handle:
        data = handle.read(MAX_RAW + 1)
    if len(data) > MAX_RAW:
        raise ValueError(f"{path.name} exceeds the 40 MiB source limit")
    return data.decode("utf-8-sig"), sha256(data).hexdigest()


def load_team(path, side, prefix, args):
    digest = sha256()
    total = 0
    with path.open("rb") as handle:
        while chunk := handle.read(256 * 1024):
            total += len(chunk)
            if total > MAX_RAW:
                raise ValueError(f"{path.name} exceeds the 40 MiB source limit")
            digest.update(chunk)
    with path.open(encoding="utf-8-sig", newline="") as handle:
        samples = team_samples(handle, side, prefix, **args)
    return samples, digest.hexdigest()


def take_window(frame, event, home, away, match):
    schedule = [frame - 5, *(frame + offset for offset in OFFSETS)]
    samples = []
    expected = None
    for index in schedule:
        if index not in home or index not in away:
            return "missing synchronized frame"
        a_time, a, a_ball = home[index]
        b_time, b, b_ball = away[index]
        if abs(a_time - b_time) > .001 or (samples and abs(a_time - samples[0][0] - (index - schedule[0]) / FPS) > .012):
            return "time alignment"
        if len(a) != 11 or len(b) != 11 or (expected is not None and expected != set(a) | set(b)):
            return "partial or changed lineup"
        expected = set(a) | set(b)
        if a_ball is not None and b_ball is not None and a_ball != b_ball:
            return "conflicting ball coordinates"
        samples.append((a_time, a | b, a_ball if a_ball is not None else b_ball))
    prev, start, *future = samples
    owner = event["player"]
    if owner not in start[1] or start[2] is None or np.linalg.norm(np.subtract(start[1][owner], start[2])) > 2.5:
        return "no aligned possession"
    if match.homeKeeper not in start[1] or match.awayKeeper not in start[1]:
        return "missing declared keeper"
    home_x, away_x = start[1][match.homeKeeper][0] / LENGTH, start[1][match.awayKeeper][0] / LENGTH
    if min(home_x, away_x) > .30 or max(home_x, away_x) < .70:
        return "unconfirmed attack direction"
    direction = 1 if home_x < away_x else -1

    ids = sorted(expected)
    players = []
    for id_ in ids:
        x, y = start[1][id_]
        speed = np.subtract(start[1][id_], prev[1][id_]) / (start[0] - prev[0])
        speed *= min(1, 6.5 / max(1e-9, np.linalg.norm(speed)))
        players.append(Player(id=id_, number=int(id_[1:]), name=id_, team=id_[0],
                              role="Keeper" if id_ in (match.homeKeeper, match.awayKeeper) else "Midfield",
                              x=x, y=y, vx=speed[0], vy=speed[1]))
    x, y = start[1][owner]
    scenario = Scenario(version=1, id=f"eval-{frame}", name=match.id, description="Recorded start. Assumed roles and profiles.",
                        pitch=Pitch(length=LENGTH, width=WIDTH, goalWidth=7.32), direction=direction, policy="balanced",
                        seed=SEEDS[0], players=players, ball=Ball(x=x, y=y, owner=owner), synthetic=False)
    actual = np.array([[positions[id_] for id_ in ids] for _, positions, _ in future])
    ball = np.array([point if point is not None else (np.nan, np.nan) for _, _, point in future])
    return Window(scenario, actual, ball)


def match_windows(match, directory):
    events_content, event_hash = read_source(directory / match.events)
    events = [event for event in recorded_events(events_content, 1, 6, MAX_SOURCE_FRAME, limit=None)
              if event["team"] == "A" and event["type"] == "PASS"][:160]
    wanted = {event["sourceFrame"] + offset for event in events for offset in (-5, *OFFSETS)}
    first, last = (min(wanted), max(wanted)) if wanted else (0, 0)
    args = dict(period=1, first=first, last=last, wanted=wanted, omit_outside=True)
    home, home_hash = load_team(directory / match.home, "Home", "A", args)
    away, away_hash = load_team(directory / match.away, "Away", "B", args)
    hashes = {"home": home_hash, "away": away_hash, "events": event_hash}
    windows, selected = [], []
    skipped = Counter() if events else Counter({"no eligible event labels": 1})
    screened = 0
    for event in events:
        frame = event["sourceFrame"]
        screened += 1
        if selected and frame - selected[-1] < 100:
            skipped["overlapping or nearby window"] += 1
            continue
        window = take_window(frame, event, home, away, match)
        if isinstance(window, str):
            skipped[window] += 1
            continue
        windows.append(window)
        selected.append(frame)
        if len(windows) == WINDOWS:
            break
    return windows, selected, screened, dict(skipped), hashes


def forecast(window):
    scenario = window.scenario
    ts = np.array(OFFSETS[1:]) / FPS
    starts = np.array([[player.x, player.y] for player in scenario.players])
    motion = np.array([[player.vx, player.vy] for player in scenario.players])
    ball = np.array([scenario.ball.x, scenario.ball.y])
    speed = motion[next(index for index, p in enumerate(scenario.players) if p.id == scenario.ball.owner)]
    stop = np.array([scenario.pitch.length, scenario.pitch.width])
    forecasts = {
        "constant-position": (np.broadcast_to(starts, (len(ts), *starts.shape)), np.broadcast_to(ball, (len(ts), 2)), None),
        "constant-velocity": (np.clip(starts + ts[:, None, None] * motion, 0, stop), np.clip(ball + ts[:, None] * speed, 0, stop), None),
    }
    predictions, balls, coverage = [], [], []
    for seed in SEEDS:
        trace = rollouts(scenario, seed=seed, trials=1, horizon=3, trace=True).trace
        timestamps = np.array([frame.t for frame in trace.frames])
        indices = np.clip(np.searchsorted(timestamps, ts - 1e-9), 0, len(timestamps) - 1)
        predictions.append(np.array([[(p.x, p.y) for p in trace.frames[i].players] for i in indices]))
        balls.append(np.array([(trace.frames[i].ball.x, trace.frames[i].ball.y) for i in indices]))
        coverage.append(ts <= timestamps[-1] + 1e-9)
    # Expected Euclidean errors over predeclared seeds, never selected trajectories.
    forecasts["default-engine"] = np.array(predictions), np.array(balls), np.mean(coverage, axis=0)
    return forecasts


def score_distances(prediction, actual):
    measured = np.isfinite(actual).all(axis=-1)
    distance = np.linalg.norm(prediction - actual, axis=-1)
    if prediction.ndim > actual.ndim:
        distance = distance.mean(axis=0)
    return np.where(measured, distance, 0), measured


def group_scores(windows, split):
    if not windows:
        return []
    buckets = {model: [] for model in MODELS}
    for window in windows:
        for model, (players, ball, coverage) in forecast(window).items():
            buckets[model].append((*score_distances(players, window.truth), *score_distances(ball, window.ball), coverage))
    result = []
    for horizon in HORIZONS:
        frames = horizon * 5
        for model, data in buckets.items():
            players, points, ball, ball_points, coverage = zip(*data)
            p, n, b, m = (np.array(values)[:, :frames] for values in (players, points, ball, ball_points))
            count, endpoints = int(m.sum()), int(m[:, -1].sum())
            result.append(Score(split=split, horizon=horizon, model=model, windows=len(data), playerPoints=int(n.sum()),
                                playerEndpoints=int(n[:, -1].sum()), adeM=float(p.sum() / n.sum()), fdeM=float(p[:, -1].sum() / n[:, -1].sum()),
                                ballPoints=count, ballEndpoints=endpoints, ballAdeM=float(b.sum() / count) if count else None,
                                ballFdeM=float(b[:, -1].sum() / endpoints) if endpoints else None,
                                simulatedCoverage=float(np.array(coverage)[:, :frames].mean()) if model == "default-engine" else None))
    return result


def evaluate(manifest_path):
    started = perf_counter()
    manifest = EvaluationInput.model_validate_json(manifest_path.read_bytes())
    inventory, groups_by_split, seen = [], {"development": [], "holdout": []}, set()
    for match in manifest.matches:
        windows, selected, screened, exclusions, hashes = match_windows(match, manifest_path.parent)
        fingerprint = {hashes["home"], hashes["away"]}
        if seen & fingerprint or len(fingerprint) != 2:
            raise ValueError("Duplicate tracking source across match groups")
        seen |= fingerprint
        groups_by_split[match.split].extend(windows)
        inventory.append(MatchCard(id=match.id, split=match.split, revision=match.revision, source=SOURCE,
                                   hashes=hashes, selected=selected, screened=screened, exclusions=exclusions))
    held_out = all(groups_by_split.values())
    groups = groups_by_split if held_out else {"exploratory": [*groups_by_split["development"], *groups_by_split["holdout"]]}
    config = [PROTOCOL, MODEL, SEEDS, WINDOWS, OFFSETS, [item.model_dump(mode="json") for item in inventory]]
    digest = sha256(json.dumps(config, sort_keys=True).encode()).hexdigest()
    scores = [item for split, windows in groups.items() for item in group_scores(windows, split)]
    return ModelCard(protocol=PROTOCOL, engine=MODEL, configHash=digest, elapsedMs=(perf_counter() - started) * 1000,
                     matches=inventory, scores=scores, seeds=list(SEEDS), heldOut=held_out)
