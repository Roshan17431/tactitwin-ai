export type Team = 'A' | 'B'
export type Formation = '4-3-3' | '4-4-2' | '3-5-2' | '4-2-3-1'
export type Policy = 'balanced' | 'press' | 'low-block' | 'zonal' | 'man-marking'
export type AttackStyle = 'standard' | 'direct' | 'possession'
export type Role = 'Wing' | 'Midfield' | 'Striker' | 'Keeper' | 'Fullback' | 'Centre Back'
export interface Point { x: number; y: number }
export interface Pitch { length: number; width: number; goalWidth: number }
export interface Player extends Point {
  id: string
  number: number
  name: string
  team: Team
  role: Role
  vx: number
  vy: number
  maxSpeed: number
  acceleration: number
  reactionTime: number
  passAccuracy: number
  shotError?: number
  profileSource?: ProfileSource
}
export interface Ball extends Point { owner: string | null }
export interface Scenario {
  version: 1
  id: string
  name: string
  description: string
  synthetic: boolean
  tracking?: TrackingProvenance | null
  pitch: Pitch
  seed: number
  policy: Policy
  attackStyle?: AttackStyle
  direction: -1 | 1
  formations?: Record<Team, Formation> | null
  players: Player[]
  ball: Ball
}
export interface RunSettings { seed: number; trials: number; horizon: number }
export interface SimulateRequest extends RunSettings { scenario: Scenario }

export type Outcome = 'goal' | 'turnover' | 'timeout'
export type EventKind = 'pass' | 'receive' | 'shot' | 'interception' | 'tackle' | 'save' | 'wide' | 'goal' | 'timeout' | 'recovery'
export interface PlayerFrame extends Point { id: string; vx: number; vy: number }
export interface Frame { t: number; players: PlayerFrame[]; ball: Ball }
export interface ReplayEvent { t: number; kind: EventKind; player: string | null; target: string | null; start?: Point; end?: Point }
export interface Trace { trial: number; outcome: Outcome; frames: Frame[]; events: ReplayEvent[] }
export interface Metrics {
  outcomes: Record<Outcome, number>
  goalRate: number
  goalInterval: [number, number]
  turnoverRate: number
  passAttempts: number
  completedPasses: number
  passCompletion: number | null
  interceptions: number
  shots: number
  shotQuality: number | null
}
export interface ModelInfo extends RunSettings { version: string; step: number; policy: Policy; attackStyle?: AttackStyle; evidenceId?: string; assumptions: string[] }
export interface Simulation { metrics: Metrics; trace: Trace; model: ModelInfo }

export type Track = 'original' | 'edited' | 'optimized'
export interface PairedDelta {
  goalRate: number
  interval: [number, number]
  turnoverRate: number
  fewerGoals: number
  moreGoals: number
}
export interface Comparison { original: Simulation; edited: Simulation; delta: PairedDelta }
export interface Move { id: string; origin: Point; to: Point }
export interface RankedCandidate {
  moves: Move[]
  searchGoalRate: number
  perPolicy: Partial<Record<Policy, number>>
  primaryMetrics: Metrics
  totalDisplacement: number
}
export interface Optimization {
  reference: Simulation | null
  validation: Comparison
  attemptedDelta: PairedDelta
  attemptedMetrics: Metrics
  attemptedMoves: Move[]
  recommended: Scenario
  moves: Move[]
  accepted: boolean
  candidates: RankedCandidate[]
  generatedCount: number
  searchSeed: number
  searchTrials: number
  maxDisplacement: number
  maxDefenders: 1 | 2
  minSpacing: number
  policies: Policy[]
}

export interface LaneRisk {
  target: string
  start: Point
  end: Point
  margin: number
  risk: number
  interceptor: string
  contact: Point
}
export interface DefensiveGap { center: Point; cells: number[]; area: number; control: number; nearestDefender: string }
export interface ShotLook {
  origin: Point
  proxy: number
  distance: number
  openingDegrees: number
  nearestDefenderDistance: number
  keeperClearance: number | null
}
export interface Analytics {
  evidenceId?: string
  version: 2
  frameTime: number | null
  columns: number
  rows: number
  attackControl: number[]
  lanes: LaneRisk[]
  gaps: DefensiveGap[]
  shot: ShotLook | null
  method: string
  threat?: ThreatReading
}


export interface TrackingLineage {
  provider: 'Metrica Sports'
  revision: string
  match: string
  period: number
  sourceFrames: number[]
  droppedFrames: number
  ballFrames: number
  sourceHz: number
  stride: number
  homeSha256: string
  awaySha256: string
  eventsSha256?: string | null
  homeKeeper: string
  awayKeeper: string
}
export interface RecordedEvent { sourceFrame: number; t: number; team: Team; type: string; subtype: string; player: string | null; start?: Point; end?: Point }
export interface VideoLineage {
  method: 'manual-ground-v1'
  sha256: string
  width: number
  height: number
  duration: number
  corners: Point[]
  checkErrorM: number
  checkErrorPx: number
  annotated: number
}
export interface TrackingProvenance {
  kind: 'synthetic' | 'observed'
  source: string
  license: string
  sourceTime: number
  sourceFrame?: number | null
  lineage?: TrackingLineage | null
  video?: VideoLineage | null
}
export interface TrackingMetadata {
  name: string
  kind: TrackingProvenance['kind']
  source: string
  license: string
  units: 'm'
  lineage?: TrackingLineage | null
  video?: VideoLineage | null
  coordinateOrigin: 'top-left'
  attackDirection: Scenario['direction'] | null
  pitch: Pitch
}
export interface SourceFrame {
  t: number
  players: PlayerFrame[]
  ball: Ball | null
  ownerKnown: boolean
  sourceFrame?: number | null
}
export interface TrackingClip {
  id: string
  metadata: TrackingMetadata
  lineup: Player[]
  frames: SourceFrame[]
  events: RecordedEvent[]
}
export interface TrackingImport { clip: TrackingClip; normalized: unknown }


export interface StrategyChoice { policy: Policy; attackStyle: AttackStyle }
export interface StrategyIndicators {
  firstShotSeconds: number | null
  finalDefensiveSpread: number | null
  finalBallPressureDistance: number
  frameTime: number
}
export interface StrategyResult {
  strategy: StrategyChoice
  simulation: Simulation
  delta: PairedDelta
  indicators: StrategyIndicators
}
export interface StrategyEvaluation {
  original: Simulation
  originalIndicators: StrategyIndicators
  variants: StrategyResult[]
}

export type ProfileSource = 'assumed' | 'archetype' | 'manual'
export type ProfileAttribute = 'maxSpeed' | 'acceleration' | 'reactionTime' | 'passAccuracy' | 'shotError'
export type PlayerProfile = Record<ProfileAttribute, number>
export interface SetupPair { original: Scenario; edited: Scenario }

export interface TrialPath {
  trial: number
  outcome: Outcome
  group: string
  events: (ReplayEvent & { id: string })[]
}
export interface PathGroup {
  id: string
  outcome: Outcome
  action: string
  count: number
  interval: [number, number]
}
export interface BranchSide { model: ModelInfo; groups: PathGroup[]; trials: TrialPath[] }
export interface RepresentativePair { group: string; original: Trace; edited: Trace }
export interface BranchAnalysis {
  original: BranchSide
  edited: BranchSide
  transitions: Record<Outcome, Record<Outcome, number>>
  delta: PairedDelta
  representatives: RepresentativePair[]
  selectionRule: string
}

export interface PolicyRisk {
  style: AttackStyle
  trials: number
  searchSeed: number
  validationSeed: number
  unchangedGoals: number
  candidateGoals: number
  delta: PairedDelta
}

export interface RobustResult {
  evidenceId: string
  elapsedMs: number
  screeningCandidates: number
  legalCandidates: number
  searchTrials: number
  horizon: number
  maxDisplacement: number
  minSpacing: number
  rows: PolicyRisk[]
  attemptedMoves: Move[]
  attempted: Scenario
  accepted: boolean
  reason: string
  unchangedMean: number
  candidateMean: number
  unchangedWorst: number
  candidateWorst: number
  unchangedWorstStyle: AttackStyle
  candidateWorstStyle: AttackStyle
  worstInterval: [number, number]
  meanInterval: [number, number]
}

export interface Compactness {
  outfield: number
  centroid: Point | null
  rms: number | null
  depth: number | null
  width: number | null
}

export interface ThreatReading {
  version: 'threat-proxy-1'
  scores: number[] | null
  cellArea: number
  attackArea: number
  highThreatArea: number | null
  regions: { center: Point; cells: number[]; area: number; mean: number }[]
  lane: LaneRisk | null
  compactness: Record<Team, Compactness>
  partial: boolean
}

export interface ThreatEvidence {
  mode: 'setup' | 'replay' | 'source'
  label: string
  reference: Analytics
  current: Analytics
}
