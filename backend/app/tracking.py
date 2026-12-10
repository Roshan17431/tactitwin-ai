"""Parse bounded local tracking clips while preserving the source coordinates and timeline."""
import csv
import json
from hashlib import sha256
from io import StringIO
from math import hypot
from pathlib import Path
from typing import Annotated, Literal

from pydantic import Field, StringConstraints, ValidationError

from .schemas import Ball, Contract, Pitch, Player, PlayerFrame, Point, Role, Team, TrackingLineage, VideoLineage

MAX_FILE_BYTES = 1024 * 1024
MAX_FRAMES = 180
MAX_ROWS = MAX_FRAMES * 23
MAX_VELOCITY_GAP = 1.0
SAMPLE = Path(__file__).resolve().parents[2] / "data" / "tracking" / "synthetic-channel.csv"
LOCAL_MATCH = SAMPLE.parents[2] / ".tactitwin-local" / "metrica-episode.json"
REQUIRED_COLUMNS = {"timestamp_s", "player_id", "team", "role", "x_m", "y_m"}
OPTIONAL_COLUMNS = {"owner_id", "number", "name"}
TrackingId = Annotated[str, Field(pattern=r"^[A-Za-z0-9][A-Za-z0-9_-]{0,23}$")]


class TrackingMetadata(Contract):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
    kind: Literal["synthetic", "observed"]
    source: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=180)]
    license: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    units: Literal["m"]
    coordinateOrigin: Literal["top-left", "center"]
    attackDirection: Literal[1, -1] | None = None
    pitch: Pitch
    lineage: TrackingLineage | None = None
    video: VideoLineage | None = None


class TrackingRow(Contract):
    timestamp_s: float = Field(ge=0, le=86400)
    player_id: TrackingId
    team: Team | None = None
    role: Role | None = None
    x_m: float
    y_m: float
    owner_id: TrackingId | None = None
    number: int | None = Field(default=None, ge=1, le=99)
    name: str | None = Field(default=None, min_length=1, max_length=40)


class RecordedEvent(Contract):
    sourceFrame: int = Field(ge=0)
    t: float = Field(ge=0)
    team: Team
    type: str = Field(min_length=1, max_length=30)
    subtype: str = Field(default="", max_length=50)
    player: TrackingId | None = None
    start: Point | None = Field(default=None, exclude_if=lambda value: value is None)
    end: Point | None = Field(default=None, exclude_if=lambda value: value is None)


class TrackingDocument(Contract):
    version: Literal[1]
    metadata: TrackingMetadata
    events: list[RecordedEvent] = Field(default_factory=list, max_length=80)
    rows: list[TrackingRow] = Field(min_length=4, max_length=MAX_ROWS)


class TrackingUpload(Contract):
    format: Literal["json", "csv"]
    content: str = Field(min_length=1, max_length=MAX_FILE_BYTES)


class SourceFrame(Contract):
    t: float
    players: list[PlayerFrame]
    ball: Ball | None
    ownerKnown: bool
    sourceFrame: int | None = None


class TrackingClip(Contract):
    id: str
    metadata: TrackingMetadata
    lineup: list[Player]
    frames: list[SourceFrame]
    events: list[RecordedEvent] = Field(default_factory=list)


class TrackingImport(Contract):
    clip: TrackingClip
    normalized: dict


def csv_document(content):
    stream = StringIO(content, newline="")
    metadata_line = stream.readline().lstrip("\ufeff").strip()
    if not metadata_line.startswith("#"):
        raise ValueError("CSV must start with a # line containing the JSON pitch and source metadata")
    try:
        metadata = json.loads(metadata_line[1:])
    except json.JSONDecodeError as error:
        raise ValueError("Invalid JSON in the CSV metadata line") from error
    reader = csv.DictReader(stream, strict=True)
    columns = reader.fieldnames or []
    if len(columns) != len(set(columns)) or not REQUIRED_COLUMNS <= set(columns) <= REQUIRED_COLUMNS | OPTIONAL_COLUMNS:
        raise ValueError("CSV columns must include timestamp_s, player_id, team, role, x_m and y_m, with unique headers")
    rows = []
    try:
        for raw in reader:
            if None in raw or any(value is None for value in raw.values()):
                raise ValueError(f"CSV line {reader.line_num + 1} has a missing or extra column")
            clean = {key: value.strip() for key, value in raw.items()}
            owner = clean.pop("owner_id", "")
            row = {key: value for key, value in clean.items() if key in ("timestamp_s", "player_id", "x_m", "y_m") or value}
            if owner:
                row["owner_id"] = None if owner == "-" else owner
            rows.append(row)
            if len(rows) > MAX_ROWS:
                raise ValueError(f"Tracking clips support up to {MAX_ROWS} rows")
    except csv.Error as error:
        raise ValueError(f"Invalid CSV near line {reader.line_num + 1}") from error
    return {"version": 1, "metadata": metadata, "rows": rows}


def group_rows(document):
    grouped = {}
    previous = -1.0
    pitch = document.metadata.pitch
    centered = document.metadata.coordinateOrigin == "center"
    for index, row in enumerate(document.rows, start=1):
        t = row.timestamp_s
        if t < previous:
            raise ValueError(f"Row {index} has an out-of-order timestamp")
        previous = t
        entries = grouped.setdefault(t, {})
        if row.player_id in entries:
            raise ValueError(f"Duplicate row for {row.player_id} at {t:g} seconds")
        x = row.x_m + (pitch.length / 2 if centered else 0)
        y = row.y_m + (pitch.width / 2 if centered else 0)
        if not (0 <= x <= pitch.length and 0 <= y <= pitch.width):
            raise ValueError(f"Row {index} lies outside the declared pitch")
        if row.player_id == "ball":
            if row.team or row.role or row.number or row.name:
                raise ValueError(f"Ball row {index} must leave player team, role, number and name empty")
        elif row.team is None or row.role is None or "owner_id" in row.model_fields_set:
            raise ValueError(f"Player row {index} requires team A or B and a valid role")
        entries[row.player_id] = row.model_copy(update={"x_m": x, "y_m": y})
    if document.metadata.video is None and not 2 <= len(grouped) <= MAX_FRAMES:
        raise ValueError(f"Tracking clips require 2–{MAX_FRAMES} distinct timestamps")
    if document.metadata.video and (document.metadata.lineage or len(grouped) > MAX_FRAMES
                                    or previous >= document.metadata.video.duration):
        raise ValueError("Video annotations must match a single video and its presentation duration")
    return grouped


def read_lineup(entries):
    lineup = []
    counts = {"A": 0, "B": 0}
    for id_, row in entries.items():
        if id_ == "ball":
            continue
        counts[row.team] += 1
        lineup.append(Player(
            id=id_, name=row.name or id_, number=row.number or counts[row.team],
            team=row.team, role=row.role, x=row.x_m, y=row.y_m,
        ))
    if not all(1 <= count <= 11 for count in counts.values()):
        raise ValueError("Tracking frames require one to eleven players on each team")
    keepers = [sum(p.team == team and p.role == "Keeper" for p in lineup) for team in counts]
    if max(keepers) != 1 or (len(lineup) == 22 and keepers != [1, 1]):
        raise ValueError("Provide at least one goalkeeper, with one per team in a full 11v11 clip")
    return lineup


def player_velocity(player, index, times, rows):
    first = index
    last = index
    if index > 0 and times[index] - times[index - 1] <= MAX_VELOCITY_GAP:
        first -= 1
    if index + 1 < len(times) and times[index + 1] - times[index] <= MAX_VELOCITY_GAP:
        last += 1
    if first == last:
        return 0.0, 0.0
    older, newer = rows[first][player.id], rows[last][player.id]
    dx = newer.x_m - older.x_m
    dy = newer.y_m - older.y_m
    distance = hypot(dx, dy)
    if distance == 0:
        return 0.0, 0.0
    speed = min(distance / (times[last] - times[first]), player.maxSpeed)
    return (dx / distance) * speed, (dy / distance) * speed


def parse_tracking(content, format):
    raw = content.encode("utf-8")
    if len(raw) > MAX_FILE_BYTES:
        raise ValueError("Tracking files may be up to 1 MiB")
    try:
        source = csv_document(content) if format == "csv" else json.loads(content.lstrip("\ufeff"))
        document = TrackingDocument.model_validate(source)
    except json.JSONDecodeError as error:
        raise ValueError(f"Invalid tracking JSON near line {error.lineno}") from error
    except ValidationError as error:
        item = error.errors(include_url=False, include_input=False)[0]
        location = ".".join(str(part) for part in item["loc"])
        raise ValueError(f"Invalid tracking value at {location} ({item['msg']})") from error
    grouped = group_rows(document)
    times = list(grouped)
    rows = list(grouped.values())
    lineage = document.metadata.lineage
    if lineage and (len(lineage.sourceFrames) != len(times) or sorted(set(lineage.sourceFrames)) != lineage.sourceFrames
                    or lineage.ballFrames != sum("ball" in entries for entries in rows)):
        raise ValueError("The source frame lineage does not match the selected clip")
    lineup = read_lineup(rows[0])
    video = document.metadata.video
    if video and (len(lineup) != video.annotated or any(
        sum(player.team == team for player in lineup) < 2
        or sum(player.team == team and player.role == "Keeper" for player in lineup) != 1
        for team in ("A", "B")
    )):
        raise ValueError("Video snapshots require the declared annotated lineup and one goalkeeper per side")
    ids = {player.id for player in lineup}
    for t, entries in grouped.items():
        if set(entries) - {"ball"} != ids:
            raise ValueError(f"Missing or changed player lineup at {t:g} seconds")
        for player in lineup:
            row = entries[player.id]
            if (row.team != player.team or row.role != player.role
                    or (row.name is not None and row.name != player.name)
                    or (row.number is not None and row.number != player.number)):
                raise ValueError(f"Player metadata changes for {player.id} at {t:g} seconds")
        if "ball" in entries and entries["ball"].owner_id is not None and entries["ball"].owner_id not in ids:
            raise ValueError(f"Unknown ball owner at {t:g} seconds")
    frames = []
    for index, (t, entries) in enumerate(grouped.items()):
        players = []
        for player in lineup:
            row = entries[player.id]
            vx, vy = player_velocity(player, index, times, rows)
            players.append(PlayerFrame(id=player.id, x=row.x_m, y=row.y_m, vx=vx, vy=vy))
        ball = entries.get("ball")
        frames.append(SourceFrame(
            t=t, players=players, sourceFrame=lineage.sourceFrames[index] if lineage else None,
            ball=Ball(x=ball.x_m, y=ball.y_m, owner=ball.owner_id) if ball else None,
            ownerKnown=bool(ball and "owner_id" in ball.model_fields_set),
        ))
    return TrackingClip(
        id=sha256(raw).hexdigest()[:16], metadata=document.metadata.model_copy(update={"coordinateOrigin": "top-left"}),
        lineup=lineup, frames=frames, events=document.events,
    )


def tracking_document(clip):
    rows = []
    for index, frame in enumerate(clip.frames):
        for player, pose in zip(clip.lineup, frame.players):
            row = dict(timestamp_s=frame.t, player_id=player.id, team=player.team, role=player.role, x_m=pose.x, y_m=pose.y)
            if index == 0:
                row.update(number=player.number, name=player.name)
            rows.append(row)
        if frame.ball is not None:
            ball = dict(timestamp_s=frame.t, player_id="ball", x_m=frame.ball.x, y_m=frame.ball.y)
            if frame.ownerKnown:
                ball["owner_id"] = frame.ball.owner
            rows.append(ball)
    return {"version": 1, "metadata": clip.metadata.model_dump(mode="json"), "rows": rows,
            "events": [event.model_dump(mode="json") for event in clip.events]}


def import_tracking(content, format):
    clip = parse_tracking(content, format)
    return TrackingImport(clip=clip, normalized=tracking_document(clip))
