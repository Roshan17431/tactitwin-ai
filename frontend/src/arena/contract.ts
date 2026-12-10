import type { AttackStyle, LaneRisk, Metrics, Outcome, PairedDelta, Point, Policy, Scenario, Trace } from '../types'

export type Entry = 'baseline' | 'human' | 'machine'
export type Pool = 'duel' | 'full'
export type Target = Point & { id: string }
export const entries = ['baseline', 'human', 'machine'] as const
export const entryLabels: Record<Entry, string> = { baseline: 'Unchanged', human: 'Your defence', machine: 'Simulator' }
export const styleLabels: Record<AttackStyle, string> = { standard: 'Standard attack', direct: 'Direct counterattack', possession: 'Controlled possession' }

interface AttackDraw { style: AttackStyle; seed: number }
export interface Manifest {
  protocol: 'arena-1'; id: string; scenarioId: string; scenarioHash: string; source: string; engine: string
  defence: Policy; eligible: string[]; maxMoves: number; maxDistanceCm: number; minSpacingCm: number
  edit: string; tests: string; opponents: { style: AttackStyle; weight: number }[]
  horizon: number; trials: number; minimumEffectBp: number; objective: string; representativeTrial: number
  design: { optimizer: string; seed: number; screeningTrials: number; validationTrials: number; screening: AttackDraw[]; validation: AttackDraw[] }
}

export interface Submission {
  moves: Target[]; positions: Target[]; totalDisplacement: number
  perPolicy: { style: AttackStyle; metrics: Metrics; sampleOutcome: Outcome }[]
  worst: number; mean: number; stressStyle: AttackStyle; spatialEvidence: string; forwardLane: LaneRisk | null
}

export interface Contrast {
  left: Entry; right: Entry; perPolicy: PairedDelta[]; worstDelta: number; meanDelta: number
  worstInterval: [number, number]; meanInterval: [number, number]
}

export interface Receipt {
  version: 1; manifest: Manifest; commitment: string; reveal: { salt: string; evaluation: AttackDraw[] }
  machineDesign: { supported: boolean; reason: string; screened: number; generated: number; durationMs: number }
  evaluation: { submissions: Record<Entry, Submission>; rank: Entry[]; contrasts: Contrast[]
    verdict: Entry | 'tie' | 'inconclusive'; reason: string; supportedVsBaseline: Entry[]; durationMs: number }
  assumptions: string[]
}

export interface RoundView {
  manifest: Manifest; scenario: Scenario; commitment: string
  state: 'locked' | 'submitted' | 'evaluating' | 'revealed' | 'cancelled' | 'error'
  humanMoves: Target[] | null; machineReady: boolean; operation: 'design' | 'evaluation' | null
  phase: string; done: number; total: number; stopping: boolean; error: string | null; receipt: Receipt | null
}

export interface ReplayBank { seed: number; trial: number; traces: Record<Entry, Trace> }

function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']'
  if (typeof value === 'object' && value !== null) {
    return '{' + Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([key, entry]) => JSON.stringify(key) + ':' + canonical(entry)).join(',') + '}'
  }
  return JSON.stringify(value)
}

export async function verifyCommitment(receipt: Receipt, locked: string) {
  const bytes = new TextEncoder().encode(canonical({ manifest: receipt.manifest, reveal: receipt.reveal }))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hash = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('')
  return hash === locked && hash === receipt.commitment
}

export function place(scenario: Scenario, moves: Target[]): Scenario {
  return { ...scenario, players: scenario.players.map(player => {
    const target = moves.find(move => move.id === player.id)
    return target ? { ...player, x: target.x, y: target.y } : player
  }) }
}
