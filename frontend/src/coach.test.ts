import { expect, it } from 'vitest'
import { buildCoach } from './coach'
import type { Metrics, PairedDelta } from './types'

function metrics(rate: number, passCompletion: number | null = .8): Metrics {
  return {
    goalRate: rate, goalInterval: [0, 1], turnoverRate: .3,
    outcomes: { goal: 1, turnover: 3, timeout: 0 }, passAttempts: 10, completedPasses: 8,
    passCompletion, interceptions: 2, shots: 4, shotQuality: null,
  }
}
function delta(goalRate: number, interval: [number, number]): PairedDelta {
  return { goalRate, interval, turnoverRate: 0, fewerGoals: 2, moreGoals: 1 }
}
const base = { seed: 831, trials: 64, reference: metrics(.4), variant: metrics(.28) }

it('reports supported reductions using returned rates, paired interval and sample settings', () => {
  const coach = buildCoach({ ...base, delta: delta(-.12, [-.18, -.06]) })
  expect(coach.recommendation).toContain('Keep the edit')
  expect(coach.evidence).toContain('40.0% → 28.0%')
  expect(coach.uncertainty).toContain('−18.0 pp to −6.0 pp')
  expect(coach.evidence).toContain('64 paired trials · seed 831')
})

it('keeps the reference for a harmful or inconclusive edit', () => {
  const neutral = buildCoach({ ...base, delta: delta(0, [-.04, .04]) })
  expect(neutral.recommendation).toContain('Keep the original')
  expect(neutral.recommendation).toContain('includes zero')
  const harmful = buildCoach({ ...base, variant: metrics(.51), delta: delta(.11, [.04, .18]) })
  expect(harmful.recommendation).toContain('increased')
})

it('omits unavailable rates and prompts for evidence when there is no result', () => {
  const coach = buildCoach({ ...base, variant: metrics(.28, null), delta: delta(-.12, [-.18, -.06]) })
  expect(coach.tradeoffs).not.toContain('Pass completion')
  expect(buildCoach()).toMatchObject({ recommendation: 'Run a comparison to get a coaching assessment.' })
})
