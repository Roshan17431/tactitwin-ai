import type { Player, PlayerProfile, ProfileAttribute } from './types'

export const profileFields: Record<ProfileAttribute, { label: string; low: number; high: number; step: number }> = {
  maxSpeed: { label: 'Top speed (m/s)', low: 1, high: 9, step: .1 },
  acceleration: { label: 'Acceleration (m/s²)', low: 1, high: 10, step: .1 },
  reactionTime: { label: 'Reaction delay (s)', low: 0, high: 1.5, step: .01 },
  passAccuracy: { label: 'Passing skill (0–1)', low: 0, high: 1, step: .01 },
  shotError: { label: 'Shot error multiplier', low: .55, high: 1.6, step: .01 },
}

export const profiles: Record<string, PlayerProfile> = {
  'Fast winger': { maxSpeed: 8.3, acceleration: 5.6, reactionTime: .24, passAccuracy: .74, shotError: .95 },
  'Ball-playing defender': { maxSpeed: 6.6, acceleration: 4.4, reactionTime: .24, passAccuracy: .9, shotError: 1.15 },
  'Defensive midfielder': { maxSpeed: 6.9, acceleration: 5, reactionTime: .18, passAccuracy: .81, shotError: 1.08 },
}

export const profileAttributes = Object.keys(profileFields) as ProfileAttribute[]

export function attribute(player: Player, key: ProfileAttribute) {
  return player[key] ?? 1
}

export function minimumFor(player: Player, key: ProfileAttribute) {
  return key === 'maxSpeed' ? Math.max(1, Math.ceil(Math.hypot(player.vx ?? 0, player.vy ?? 0) * 10 - 1e-9) / 10)
    : profileFields[key].low
}
