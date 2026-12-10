import { expect, it } from 'vitest'
import fixture from '../../data/scenarios/defensive-gap.json'
import { decodeSetup, encodeSetup } from './saved'
import type { Scenario } from './types'

it('restores valid edits without overwriting the fixture or restoring computed results', () => {
  const baseline = fixture as Scenario
  const draft = structuredClone(baseline)
  draft.players[6].y = 14
  draft.policy = 'press'
  const settings = { seed: 0, trials: 128, horizon: 7.5 }
  const restored = decodeSetup(encodeSetup(draft, settings), baseline)
  expect(restored).toEqual({ scenario: draft, settings })
  expect(baseline.players[6].y).toBe(12)
})

it('rejects mismatched or out-of-bounds browser data', () => {
  const baseline = fixture as Scenario
  const data = encodeSetup(baseline, { seed: 11, trials: 64, horizon: 3 })
  const broken = JSON.parse(data)
  broken.players[0].x = -99
  expect(() => decodeSetup(JSON.stringify(broken), baseline)).toThrow()
  expect(() => decodeSetup(data, { ...baseline, id: 'another' })).toThrow()
})
