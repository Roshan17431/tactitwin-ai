import { profileAttributes, profileFields } from './profiles'
import { formationNames } from './formations'
import type { AttackStyle, Formation, Player, Point, Policy, Role, RunSettings, Scenario } from './types'

export const policyNames: Record<Policy, string> = { balanced: 'Balanced', press: 'High press', 'low-block': 'Low block', zonal: 'Zonal marking', 'man-marking': 'Man marking' }
export const attackNames: Record<AttackStyle, string> = { standard: 'Standard attack', direct: 'Direct counterattack', possession: 'Controlled possession' }
export const setupKey = (scenario: Scenario) => `tactitwin:setup:v1:${scenario.id}`

export function encodeSetup(scenario: Scenario, settings: RunSettings) {
  return JSON.stringify({
    version: 1,
    id: scenario.id,
    settings,
    policy: scenario.policy,
    attackStyle: scenario.attackStyle,
    formations: scenario.formations ?? undefined,
    players: scenario.players.map(player => {
      const { id, x, y, role, vx, vy, profileSource } = player
      return {
        ...(scenario.formations ? { id, x, y, role, vx, vy } : { id, x, y }),
        ...Object.fromEntries(profileAttributes.map(key => [key, player[key]])), profileSource,
      }
    }),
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
  const attackStyle = saved.attackStyle
  if (attackStyle !== undefined && (typeof attackStyle !== 'string' || !Object.hasOwn(attackNames, attackStyle))) {
    throw new Error('Saved attacking style is invalid.')
  }
  let formations = baseline.formations
  if (saved.formations !== undefined) {
    if (!formations) throw new Error('Saved formations do not match this scenario.')
    const { A, B } = record(saved.formations)
    if (!formationNames.includes(A as Formation) || !formationNames.includes(B as Formation)) {
      throw new Error('Saved formation is invalid.')
    }
    formations = { A: A as Formation, B: B as Formation }
  }
  const roles: Role[] = ['Wing', 'Midfield', 'Striker', 'Keeper', 'Fullback', 'Centre Back']
  const restored = baseline.players.map((player, index) => {
    const entry = record(players[index])
    if (entry.id !== player.id) throw new Error('Saved lineup does not match this scenario.')
    const profile: Partial<Player> = {}
    for (const key of profileAttributes) {
      const value = entry[key]
      if (value === undefined) continue
      if (!within(value, profileFields[key].low, profileFields[key].high)) throw new Error('Saved player profile is invalid.')
      profile[key] = value
    }
    if (entry.profileSource === 'assumed' || entry.profileSource === 'manual' || entry.profileSource === 'archetype') {
      profile.profileSource = entry.profileSource
    }
    const speed = profile.maxSpeed ?? player.maxSpeed
    if (saved.formations !== undefined) {
      const { role, vx, vy } = entry
      if (!roles.includes(role as Role) || (role === 'Keeper') !== (player.role === 'Keeper') ||
        !within(vx, -9, 9) || !within(vy, -9, 9) || Math.hypot(vx, vy) > speed + 1e-9) {
        throw new Error('Saved player roles or velocities are invalid.')
      }
      return { ...player, ...profile, ...point(entry), role: role as Role, vx, vy }
    }
    if (Math.hypot(player.vx, player.vy) > speed + 1e-9) throw new Error('Saved speed is below the starting velocity.')
    return { ...player, ...profile, ...point(entry) }
  })
  const savedBall = record(ball)
  const ballPosition = point(savedBall)
  const owner = savedBall.owner
  if (owner !== null && (typeof owner !== 'string' ||
    !restored.some(player => player.id === owner && player.x === ballPosition.x && player.y === ballPosition.y))) {
    throw new Error('Saved ball possession is invalid.')
  }
  return {
    scenario: { ...baseline, ...(formations ? { formations } : {}), policy: policy as Policy, ...(attackStyle ? { attackStyle: attackStyle as AttackStyle } : {}), players: restored, ball: { ...ballPosition, owner } },
    settings: { seed, trials, horizon },
  }
}
