import { points, rate } from './format'
import type { Analytics, Metrics, Move, PairedDelta, Scenario, Track } from './types'

interface CoachInput {
  reference: Metrics
  variant: Metrics
  delta: PairedDelta
  seed: number
  trials: number
  validation?: { accepted: boolean; moves: Move[] }
  scenario?: Scenario
  before?: Analytics
  after?: Analytics
}
interface CoachAssessment {
  recommendation: string
  evidence?: string
  uncertainty?: string
  observation?: string
  tradeoffs?: string
  focus?: { id: string; track: Track }
}

function playerName(scenario: Scenario | undefined, id: string) {
  const player = scenario?.players.find(entry => entry.id === id)
  return player ? `${player.name}, ${player.role.toLowerCase()}` : id
}

function describeSpace(input: CoachInput) {
  const lane = input.before?.lanes
    .filter(lane => (lane.end.x - lane.start.x) * (input.scenario?.direction ?? 1) > 0)
    .sort((a, b) => a.risk - b.risk)[0]
  if (lane) {
    const after = input.after?.lanes.find(item => item.target === lane.target)
    const laneText = `The least contested forward lane in the reference setup targets ${playerName(input.scenario, lane.target)}.`
    const risk = `Its heuristic interception score is ${lane.risk.toFixed(2)}${after ? ` → ${after.risk.toFixed(2)}` : ''}.`
    return { observation: `${laneText} ${risk}`, defender: after?.interceptor ?? lane.interceptor }
  }
  const gap = input.before?.gaps[0]
  if (gap) {
    return {
      observation: `The largest highlighted reference gap covers ${Math.round(gap.area)} m² near ${playerName(input.scenario, gap.nearestDefender)}.`,
      defender: gap.nearestDefender,
    }
  }
  return {}
}

export function buildCoach(input?: CoachInput): CoachAssessment {
  if (!input) return { recommendation: 'Run a comparison to get a coaching assessment.' }
  const { reference, variant, delta, validation, scenario } = input
  const bank = validation ? 'Independent validation' : 'Matched comparison'
  const move = validation?.accepted ? validation.moves[0] : undefined
  const space = describeSpace(input)
  let recommendation: string
  let focusTrack: Track
  if (validation?.accepted) {
    recommendation = validation.moves.map(item => {
      const distance = Math.hypot(item.to.x - item.origin.x, item.to.y - item.origin.y)
      return `Move ${playerName(scenario, item.id)} ${distance.toFixed(1)} m to (${item.to.x.toFixed(1)}, ${item.to.y.toFixed(1)}) m.`
    }).join(' ')
    focusTrack = 'optimized'
  } else if (validation) {
    recommendation = 'Keep the current setup. The search leader did not meet the independent improvement threshold.'
    focusTrack = 'edited'
  } else if (delta.interval[1] < 0) {
    recommendation = 'Keep the edit for tactical review. Attack goal probability decreased in the paired runs.'
    focusTrack = 'edited'
  } else if (delta.interval[0] > 0) {
    recommendation = 'Keep the original setup. Attack goal probability increased in the paired runs.'
    focusTrack = 'original'
  } else {
    recommendation = 'Keep the original setup. The paired interval includes zero.'
    focusTrack = 'original'
  }
  const tradeoffs = [
    `Attack turnovers ${rate(reference.turnoverRate)} → ${rate(variant.turnoverRate)}`,
    `Interceptions ${reference.interceptions} → ${variant.interceptions}`,
  ]
  if (reference.passCompletion !== null && variant.passCompletion !== null) {
    tradeoffs.push(`Pass completion ${rate(reference.passCompletion)} → ${rate(variant.passCompletion)}`)
  }
  const focusId = move?.id ?? space.defender
  return {
    recommendation,
    observation: space.observation,
    evidence: `${bank} · ${input.trials} paired trials · seed ${input.seed}. Attack goal probability ${rate(reference.goalRate)} → ${rate(variant.goalRate)} (${points(delta.goalRate)}).`,
    uncertainty: `Paired 95% interval ${points(delta.interval[0])} to ${points(delta.interval[1])}. This interval describes sampling variability in an uncalibrated model.`,
    tradeoffs: tradeoffs.join(' · '),
    focus: focusId ? { id: focusId, track: focusTrack } : undefined,
  }
}
