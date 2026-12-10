import { expect, it } from 'vitest'
import fixture from '../../data/scenarios/full-pitch-channel.json'
import { formTeam, formationNames } from './formations'
import { decodeSetup, encodeSetup } from './saved'
import type { Scenario } from './types'

const baseline = {
  ...fixture,
  players: fixture.players.map(player => ({
    vx: 0, vy: 0, maxSpeed: 6.5, acceleration: 4.5, reactionTime: 0.28, passAccuracy: 0.76, ...player,
  })),
} as Scenario

it.each(formationNames)('applies %s outfield counts and preserves the keeper, opponents, and ball owner', formation => {
  const source = formation === '4-3-3' ? formTeam(baseline, 'B', '4-4-2') : baseline
  const changed = formTeam(source, 'B', formation)
  const defenders = changed.players.filter(player => player.team === 'B' && player.role !== 'Keeper')
  const counts = new Map<number, number>()
  defenders.forEach(player => counts.set(player.x, (counts.get(player.x) ?? 0) + 1))
  expect([...counts.values()]).toEqual(formation.split('-').map(Number))
  expect(changed.players.filter(player => player.team === 'A' || player.role === 'Keeper'))
    .toEqual(baseline.players.filter(player => player.team === 'A' || player.role === 'Keeper'))
  expect(changed.ball).toEqual(baseline.ball)
  expect(new Set(changed.players.map(player => player.id)).size).toBe(22)
  expect(changed.players.every(player => player.x >= 0 && player.x <= 105 && player.y >= 0 && player.y <= 68)).toBe(true)
})

it('moves an owned ball with its released anchor and reloads formation edits', () => {
  const changed = formTeam(baseline, 'A', '4-2-3-1')
  const owner = changed.players.find(player => player.id === changed.ball.owner)!
  expect(changed.ball).toEqual({ owner: owner.id, x: owner.x, y: owner.y })
  const settings = { seed: 42, horizon: 7.4, trials: 128 }
  expect(decodeSetup(encodeSetup(changed, settings), baseline)).toEqual({ scenario: changed, settings })
})
