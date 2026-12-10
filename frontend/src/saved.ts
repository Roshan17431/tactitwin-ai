import type { Point, Policy, RunSettings, Scenario } from './types'

export const policyNames: Record<Policy, string> = { balanced: 'Balanced', press: 'High press', 'low-block': 'Low block' }
export const setupKey = (scenario: Scenario) => `tactitwin:setup:v1:${scenario.id}`

export function encodeSetup(scenario: Scenario, settings: RunSettings) {
  return JSON.stringify({
    version: 1,
    id: scenario.id,
    settings,
    policy: scenario.policy,
    players: scenario.players.map(({ id, x, y }) => ({ id, x, y })),
    ball: scenario.ball,
  })
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Saved setup has invalid data.')
  return value as Record<string, unknown>
}

function within(value: unknown, low: number, high: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= low && value <= high
}

export function decodeSetup(raw: string, baseline: Scenario): { scenario: Scenario; settings: RunSettings } {
  let saved: Record<string, unknown>
  try {
    saved = record(JSON.parse(raw))
  } catch {
    throw new Error('Saved setup could not be read.')
  }
  const { policy, players, ball, settings } = saved
  if (saved.version !== 1 || saved.id !== baseline.id || !Array.isArray(players) ||
    players.length !== baseline.players.length || typeof policy !== 'string' || !Object.hasOwn(policyNames, policy)) {
    throw new Error('Saved setup does not match this scenario.')
  }
  function point(value: Record<string, unknown>): Point {
    const { x, y } = value
    if (!within(x, 0, baseline.pitch.length) || !within(y, 0, baseline.pitch.width)) throw new Error('Saved position is outside the pitch.')
    return { x, y }
  }
  const { seed, trials, horizon } = record(settings)
  if (!within(seed, 0, 4294967295) || !Number.isInteger(seed) ||
    !within(trials, 1, 1000) || !Number.isInteger(trials) || !within(horizon, 2, 12)) {
    throw new Error('Saved simulation settings are invalid.')
  }
  const restored = baseline.players.map((player, index) => {
    const entry = record(players[index])
    if (entry.id !== player.id) throw new Error('Saved lineup does not match this scenario.')
    return { ...player, ...point(entry) }
  })
  const savedBall = record(ball)
  const ballPosition = point(savedBall)
  const owner = savedBall.owner
  if (owner !== null && (typeof owner !== 'string' ||
    !restored.some(player => player.id === owner && player.x === ballPosition.x && player.y === ballPosition.y))) {
    throw new Error('Saved ball possession is invalid.')
  }
  return {
    scenario: { ...baseline, policy: policy as Policy, players: restored, ball: { ...ballPosition, owner } },
    settings: { seed, trials, horizon },
  }
}
