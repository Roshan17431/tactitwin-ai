from math import hypot
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

Formation = Literal["4-3-3", "4-4-2", "3-5-2", "4-2-3-1"]
Policy = Literal["balanced", "press", "low-block", "zonal", "man-marking"]
AttackStyle = Literal["standard", "direct", "possession"]
Role = Literal["Wing", "Midfield", "Striker", "Keeper", "Fullback", "Centre Back"]
Team = Literal["A", "B"]
PlayerId = Annotated[str, Field(min_length=1, max_length=24)]


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class Point(Contract):
    x: float
    y: float


class Pitch(Contract):
    length: float = Field(ge=24, le=110)
    width: float = Field(ge=16, le=75)
    goalWidth: float = Field(ge=2, le=8)


class Player(Point):
    id: PlayerId
    number: int = Field(ge=1, le=99)
    name: str = Field(min_length=1, max_length=40)
    team: Team
    role: Role
    vx: float = Field(default=0, ge=-9, le=9)
    vy: float = Field(default=0, ge=-9, le=9)
    maxSpeed: float = Field(default=6.5, ge=1, le=9)
    acceleration: float = Field(default=4.5, ge=1, le=10)
    reactionTime: float = Field(default=0.28, ge=0, le=1.5)
    passAccuracy: float = Field(default=0.76, ge=0, le=1)
    shotError: float = Field(default=1, ge=0.55, le=1.6)
    profileSource: Literal["assumed", "archetype", "manual"] = "assumed"


class Ball(Point):
    owner: PlayerId | None = None


class Formations(Contract):
    A: Formation
    B: Formation


class TrackingLineage(Contract):
    provider: Literal["Metrica Sports"]
    revision: str = Field(min_length=1, max_length=80)
    match: str = Field(min_length=1, max_length=80)
    period: int = Field(ge=1, le=4)
    sourceFrames: list[int] = Field(min_length=2, max_length=180)
    droppedFrames: int = Field(ge=0, le=1000)
    ballFrames: int = Field(ge=0, le=180)
    sourceHz: float = Field(gt=0, le=100)
    stride: int = Field(ge=1, le=25)
    homeSha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    awaySha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    eventsSha256: str | None = Field(default=None, pattern=r"^[0-9a-f]{64}$")
    homeKeeper: PlayerId
    awayKeeper: PlayerId


class VideoLineage(Contract):
    method: Literal["manual-ground-v1"]
    sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    width: int = Field(ge=1, le=1920)
    height: int = Field(ge=1, le=1920)
    duration: float = Field(ge=5, le=30)
    corners: list[Point] = Field(min_length=4, max_length=4)
    checkErrorM: float = Field(ge=0, le=2.5)
    checkErrorPx: float = Field(ge=0, le=67.9)
    annotated: int = Field(ge=4, le=22)

    @model_validator(mode="after")
    def bounds(self):
        if (min(self.width, self.height) > 1080 or
                self.checkErrorPx > 0.025 * hypot(self.width, self.height) or
                any(not (0 <= p.x <= 1 and 0 <= p.y <= 1) for p in self.corners)):
            raise ValueError("Video dimensions or calibration fall outside the accepted bounds")
        return self


class TrackingProvenance(Contract):
    kind: Literal["synthetic", "observed"]
    source: str = Field(min_length=1, max_length=180)
    license: str = Field(min_length=1, max_length=120)
    sourceTime: float = Field(ge=0)
    sourceFrame: int | None = Field(default=None, ge=0)
    lineage: TrackingLineage | None = None
    video: VideoLineage | None = None


class Scenario(Contract):
    version: Literal[1]
    id: str = Field(min_length=1, max_length=48)
    name: str = Field(min_length=1, max_length=80)
    description: str = Field(max_length=280)
    synthetic: bool = True
    tracking: TrackingProvenance | None = None
    pitch: Pitch
    seed: int = Field(ge=0, le=2**32 - 1)
    policy: Policy
    attackStyle: AttackStyle = "standard"
    direction: Literal[-1, 1]
    formations: Formations | None = None
    players: list[Player] = Field(min_length=2, max_length=22)
    ball: Ball

    @model_validator(mode="after")
    def validate_setup(self):
        ids = {player.id for player in self.players}
        if len(ids) != len(self.players):
            raise ValueError("Player IDs must be unique")
        if {player.team for player in self.players} != {"A", "B"}:
            raise ValueError("Include players for both sides")
        if self.formations is not None or len(self.players) == 22:
            for team in ("A", "B"):
                lineup = [player for player in self.players if player.team == team]
                if len(lineup) != 11 or sum(player.role == "Keeper" for player in lineup) != 1:
                    raise ValueError("A full lineup requires ten outfield players and one goalkeeper per team")
        if self.ball.owner is not None and self.ball.owner not in ids:
            raise ValueError("Ball owner must be a player in the setup")
        for entity in [*self.players, self.ball]:
            if not (0 <= entity.x <= self.pitch.length and 0 <= entity.y <= self.pitch.width):
                raise ValueError("Positions must be within the pitch")
        for player in self.players:
            if hypot(player.vx, player.vy) > player.maxSpeed + 1e-9:
                raise ValueError(f"Starting speed exceeds the limit for {player.id}")
        if self.ball.owner is not None:
            owner = next(player for player in self.players if player.id == self.ball.owner)
            if hypot(owner.x - self.ball.x, owner.y - self.ball.y) > 1e-6:
                raise ValueError("An owned ball must start at its owner")
        return self


class RunSettings(Contract):
    seed: int = Field(default=2718, ge=0, le=2**32 - 1)
    trials: int = Field(default=256, ge=1, le=1000)
    horizon: float = Field(default=10, ge=2, le=12)


class SimulateRequest(RunSettings):
    scenario: Scenario


Outcome = Literal["goal", "turnover", "timeout"]
EventKind = Literal["pass", "receive", "shot", "interception", "tackle", "save", "wide", "goal", "timeout", "recovery"]


class PlayerFrame(Point):
    id: PlayerId
    vx: float
    vy: float


class Frame(Contract):
    t: float
    players: list[PlayerFrame]
    ball: Ball


class Event(Contract):
    t: float
    kind: EventKind
    player: PlayerId | None = None
    target: PlayerId | None = None
    start: Point | None = Field(default=None, exclude_if=lambda value: value is None)
    end: Point | None = Field(default=None, exclude_if=lambda value: value is None)


class Trace(Contract):
    trial: int
    outcome: Outcome
    frames: list[Frame]
    events: list[Event]


class Metrics(Contract):
    outcomes: dict[Outcome, int]
    goalRate: float
    goalInterval: tuple[float, float]
    turnoverRate: float
    passAttempts: int
    completedPasses: int
    passCompletion: float | None
    interceptions: int
    shots: int
    shotQuality: float | None


class ModelInfo(RunSettings):
    version: str
    step: float
    policy: Policy
    attackStyle: AttackStyle = "standard"
    evidenceId: str = ""
    assumptions: list[str]


class Simulation(Contract):
    metrics: Metrics
    trace: Trace
    model: ModelInfo


class CompareRequest(RunSettings):
    original: Scenario
    edited: Scenario


class PairedDelta(Contract):
    goalRate: float
    interval: tuple[float, float]
    turnoverRate: float
    fewerGoals: int
    moreGoals: int


class Comparison(Contract):
    original: Simulation
    edited: Simulation
    delta: PairedDelta


class OptimizeRequest(RunSettings):
    scenario: Scenario
    original: Scenario | None = None
    allowedDefenders: list[PlayerId] | None = Field(default=None, max_length=22)
    maxDisplacement: float = Field(default=3, ge=0.5, le=6)
    maxDefenders: Literal[1, 2] = 1
    searchTrials: int | None = Field(default=None, ge=16, le=192)


class Move(Contract):
    id: PlayerId
    origin: Point
    to: Point


class RankedCandidate(Contract):
    moves: list[Move]
    searchGoalRate: float
    perPolicy: dict[Policy, float]
    primaryMetrics: Metrics
    totalDisplacement: float


class Optimization(Contract):
    reference: Simulation | None
    validation: Comparison
    attemptedDelta: PairedDelta
    attemptedMetrics: Metrics
    attemptedMoves: list[Move]
    recommended: Scenario
    moves: list[Move]
    accepted: bool
    candidates: list[RankedCandidate]
    generatedCount: int
    searchSeed: int
    searchTrials: int
    maxDisplacement: float
    maxDefenders: Literal[1, 2]
    minSpacing: float
    policies: list[Policy]


class AnalyticsRequest(Contract):
    scenario: Scenario
    frame: Frame | None = None
    includeThreat: bool = False
    observed: bool = False
    ballKnown: bool = True


class LaneRisk(Contract):
    target: PlayerId
    start: Point
    end: Point
    margin: float
    risk: float
    interceptor: PlayerId
    contact: Point


class DefensiveGap(Contract):
    center: Point
    cells: list[int]
    area: float
    control: float
    nearestDefender: PlayerId


class ShotLook(Contract):
    origin: Point
    proxy: float
    distance: float
    openingDegrees: float
    nearestDefenderDistance: float
    keeperClearance: float | None


class Compactness(Contract):
    outfield: int
    centroid: Point | None
    rms: float | None
    depth: float | None
    width: float | None


class ThreatRegion(Contract):
    center: Point
    cells: list[int]
    area: float
    mean: float


class ThreatReading(Contract):
    version: Literal["threat-proxy-1"] = "threat-proxy-1"
    scores: list[float] | None
    cellArea: float
    attackArea: float
    highThreatArea: float | None
    regions: list[ThreatRegion]
    lane: LaneRisk | None
    compactness: dict[Team, Compactness]
    partial: bool


class Analytics(Contract):
    evidenceId: str
    version: Literal[2] = 2
    frameTime: float | None = None
    columns: int
    rows: int
    attackControl: list[float]
    lanes: list[LaneRisk]
    gaps: list[DefensiveGap]
    shot: ShotLook | None
    method: str
    threat: ThreatReading | None = Field(default=None, exclude_if=lambda value: value is None)


class StrategyChoice(Contract):
    policy: Policy
    attackStyle: AttackStyle = "standard"


class StrategyRequest(RunSettings):
    scenario: Scenario
    variants: list[StrategyChoice] = Field(min_length=1, max_length=2)


class StrategyIndicators(Contract):
    firstShotSeconds: float | None
    finalDefensiveSpread: float | None
    finalBallPressureDistance: float
    frameTime: float


class StrategyResult(Contract):
    strategy: StrategyChoice
    simulation: Simulation
    delta: PairedDelta
    indicators: StrategyIndicators


class StrategyLab(Contract):
    original: Simulation
    originalIndicators: StrategyIndicators
    variants: list[StrategyResult]


class TrialEvent(Event):
    id: str


class TrialPath(Contract):
    trial: int
    outcome: Outcome
    group: str
    events: list[TrialEvent]


class PathGroup(Contract):
    id: str
    outcome: Outcome
    action: str
    count: int
    interval: tuple[float, float]


class BranchSide(Contract):
    model: ModelInfo
    groups: list[PathGroup]
    trials: list[TrialPath]


class RepresentativePair(Contract):
    group: str
    original: Trace
    edited: Trace


class BranchAnalysis(Contract):
    original: BranchSide
    edited: BranchSide
    transitions: dict[Outcome, dict[Outcome, int]]
    delta: PairedDelta
    representatives: list[RepresentativePair]
    selectionRule: str
