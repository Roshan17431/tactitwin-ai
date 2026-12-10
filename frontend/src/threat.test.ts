import { expect, it } from 'vitest'
import { recordedProgress, simulatedProgress } from './threat'
import type { RecordedEvent, ReplayEvent } from './types'

it('counts intended progressive passes separately from actual completed displacement', () => {
  const events: ReplayEvent[] = [
    { t: 0, kind: 'pass', player: 'A1', target: 'A2', start: { x: 30, y: 5 }, end: { x: 24, y: 5 } },
    { t: .2, kind: 'receive', player: 'A2', target: null, end: { x: 26, y: 5 } },
    { t: .4, kind: 'pass', player: 'A2', target: 'A1' },
    { t: .5, kind: 'interception', player: 'B1', target: null },
  ]
  expect(simulatedProgress(events, -1)).toEqual({
    attempts: 2, measured: 1, progressive: 1, completions: 1, measuredCompletions: 1, progressiveCompletions: 0,
  })
})

it('reports incomplete source coordinates and never invents source completions', () => {
  const pass: RecordedEvent = { t: 1, sourceFrame: 25, type: 'PASS', subtype: '', team: 'A', player: 'A1' }
  const measured = { ...pass, start: { x: 2, y: 10 }, end: { x: 7, y: 1 } }
  expect(recordedProgress([pass, measured, { ...measured, team: 'B' }], 1)).toEqual({ attempts: 2, measured: 1, progressive: 1 })
})
