"""Convert a local Metrica Game 1/2 CSV episode without downloading or filling samples."""
import csv
import re
from hashlib import sha256
from io import StringIO
from math import isfinite
from statistics import median

SOURCE = "https://github.com/metrica-sports/sample-data"
MAX_RAW = 40 * 1024 * 1024
LENGTH, WIDTH = 105, 68


def coordinates(x, y, *, ball=False):
    if x.strip().lower() in ("", "nan") or y.strip().lower() in ("", "nan"):
        return None
    a, b = float(x), float(y)
    if not isfinite(a) or not isfinite(b):
        raise ValueError("Expected finite normalized coordinates")
    if not (0 <= a <= 1 and 0 <= b <= 1):
        if ball and -0.2 <= a <= 1.2 and -0.2 <= b <= 1.2:
            return None
        raise ValueError("Expected normalized coordinates in [0, 1]")
    return a * LENGTH, b * WIDTH


def team_samples(content, side, prefix, period, first, last, *, wanted=None, omit_outside=False):
    stream = StringIO(content.lstrip("\ufeff")) if isinstance(content, str) else content
    reader = csv.reader(stream, strict=True)
    teams, _, header = (next(reader, []) for _ in range(3))
    if header[:3] != ["Period", "Frame", "Time [s]"] or len(header) % 2 != 1:
        raise ValueError("Expected Metrica's three-row CSV header and X/Y pairs")
    players = {}
    ball_column = None
    for column in range(3, len(header) - 1, 2):
        label = header[column].strip()
        if label == "Ball" and ball_column is None:
            ball_column = column
            continue
        match = re.fullmatch(r"Player ?(\d{1,2})", label)
        if not match or column >= len(teams) or teams[column].strip() != side:
            raise ValueError(f"Invalid {side} player column: {label}")
        number = int(match[1])
        if not 1 <= number <= 99 or number in players:
            raise ValueError(f"Duplicate or invalid {side} player number")
        players[number] = column
    if ball_column is None or not players:
        raise ValueError(f"Missing players or ball in {side} CSV")
    result = {}
    for row in reader:
        if not row:
            continue
        if len(row) != len(header):
            raise ValueError(f"Malformed {side} tracking row {reader.line_num}")
        p, frame = int(row[0]), int(row[1])
        if p != period or not first <= frame <= last or (wanted is not None and frame not in wanted):
            continue
        if frame in result:
            raise ValueError(f"Duplicate {side} tracking frame {period}:{frame}")
        time = float(row[2])
        if not isfinite(time) or time < 0:
            raise ValueError(f"Invalid time at {side} frame {frame}")
        positions = {f"{prefix}{n}": coordinates(*row[i:i + 2], ball=omit_outside) for n, i in players.items()}
        result[frame] = time, {key: value for key, value in positions.items() if value is not None}, coordinates(*row[ball_column:ball_column + 2], ball=True)
    return result


def recorded_events(content, period, first, last, *, limit=80):
    if not content:
        return []
    reader = csv.DictReader(StringIO(content.lstrip("\ufeff")))
    needed = {"Team", "Type", "Subtype", "Period", "Start Frame", "Start Time [s]", "From"}
    if not needed <= set(reader.fieldnames or []):
        raise ValueError("Invalid Metrica event header")
    result = []
    for row in reader:
        frame = int(row["Start Frame"])
        if int(row["Period"]) != period or not first <= frame <= last or row["Team"] not in ("Home", "Away"):
            continue
        team = "A" if row["Team"] == "Home" else "B"
        player = re.fullmatch(r"Player(\d{1,2})", row["From"] or "")
        event = dict(sourceFrame=frame, t=float(row["Start Time [s]"]), team=team, type=row["Type"],
                     subtype=row["Subtype"] or "", player=team + player[1] if player else None)
        if event["type"] == "PASS":
            for key, label in (("start", "Start"), ("end", "End")):
                point = coordinates(row.get(f"{label} X", ""), row.get(f"{label} Y", ""), ball=True)
                if point is not None:
                    event[key] = dict(x=point[0], y=point[1])
        result.append(event)
        if limit is not None and len(result) > limit:
            raise ValueError("Select a smaller interval with at most 80 recorded events")
    return sorted(result, key=lambda item: item["sourceFrame"])


def convert_episode(home, away, *, period, first, last, stride, home_keeper, away_keeper, match, revision,
                    events=None, kind="observed"):
    if period not in range(1, 5) or first < 0 or not 1 <= last - first <= 450 or not 1 <= stride <= 25:
        raise ValueError("Specify one period and an interval of 2–451 source frames, with stride 1–25")
    if (last - first) // stride + 1 > 180:
        raise ValueError("Use a larger stride to keep at most 180 replay samples")
    if any(len(value.encode()) > MAX_RAW for value in (home, away, events or "")):
        raise ValueError("A Metrica input file exceeds 40 MiB")
    left = team_samples(home, "Home", "A", period, first, last)
    right = team_samples(away, "Away", "B", period, first, last)
    shared = set(left).intersection(right)
    timestamps = sorted((f, left[f][0]) for f in shared)
    periods = [(tb - ta) / (b - a) for (a, ta), (b, tb) in zip(timestamps, timestamps[1:])]
    if not periods or min(periods) <= 0:
        raise ValueError("Shared frames require an increasing source timeline")

    ids = None
    source_frames = []
    rows = []
    missing = 0
    ball_frames = 0
    for frame in range(first, last + 1, stride):
        if frame not in shared:
            missing += 1
            continue
        time, a, ball_a = left[frame]
        other_time, b, ball_b = right[frame]
        if abs(time - other_time) > 0.001:
            raise ValueError(f"Team timestamps disagree at frame {frame}")
        if ball_a is not None and ball_b is not None and ball_a != ball_b:
            raise ValueError(f"Ball observations disagree at frame {frame}")
        poses = a | b
        if not (home_keeper in a and away_keeper in b and 1 <= len(a) <= 11 and 1 <= len(b) <= 11):
            missing += 1
            continue
        if ids is None:
            ids = set(poses)
        if ids != set(poses):
            missing += 1
            continue
        source_frames.append(frame)
        for player, (x, y) in sorted(poses.items()):
            rows.append(dict(timestamp_s=time, player_id=player, x_m=x, y_m=y, team=player[0], number=int(player[1:]),
                             role="Keeper" if player in (home_keeper, away_keeper) else "Midfield"))
        ball = ball_a if ball_a is not None else ball_b
        if ball is not None:
            rows.append(dict(timestamp_s=time, player_id="ball", x_m=ball[0], y_m=ball[1]))
            ball_frames += 1
    if len(source_frames) < 2:
        raise ValueError("Fewer than two complete samples with the selected keepers and a stable lineup")
    hashes = {f"{key}Sha256": sha256(value.encode()).hexdigest() if value is not None else None
              for key, value in (("home", home), ("away", away), ("events", events))}
    return {
        "version": 1,
        "metadata": {
            "name": match, "kind": kind, "source": f"Metrica Sports · {SOURCE}",
            "license": "Provider README · Attribution requested · Keep this clip local",
            "coordinateOrigin": "top-left", "units": "m", "pitch": dict(length=LENGTH, width=WIDTH, goalWidth=7.32),
            "lineage": dict(provider="Metrica Sports", revision=revision, match=match, period=period,
                            sourceFrames=source_frames, droppedFrames=missing, ballFrames=ball_frames,
                            sourceHz=1 / median(periods), stride=stride, homeKeeper=home_keeper, awayKeeper=away_keeper, **hashes),
        },
        "rows": rows,
        "events": recorded_events(events, period, source_frames[0], source_frames[-1]),
    }
