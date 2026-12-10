import { hasFullLineup } from './formations'
import type { Ball, Scenario, TrackingClip } from './types'

export function previewSetup(clip: TrackingClip): Scenario {
  const { metadata, lineup } = clip
  return {
    version: 1, id: `track-${clip.id}`, name: metadata.name, description: 'Local tracking source',
    synthetic: metadata.kind === 'synthetic', pitch: metadata.pitch, seed: 2718,
    policy: 'balanced', direction: metadata.attackDirection ?? 1,
    players: lineup, ball: { x: metadata.pitch.length / 2, y: metadata.pitch.width / 2, owner: null },
  }
}

export function initializeTracking(clip: TrackingClip, index: number, direction: Scenario['direction'], ownerId: string): Scenario {
  if (!hasFullLineup(clip.lineup)) throw new Error('Simulation needs 11 players per team, including one goalkeeper per team.')
  const frame = clip.frames[index]
  const setup = previewSetup(clip)
  const players = setup.players.map((player, i) => ({ ...player, ...frame.players[i] }))
  const ownerIndex = players.findIndex(player => player.id === ownerId)
  const owner = players[ownerIndex]
  const ball: Ball | null = owner ? { x: owner.x, y: owner.y, owner: owner.id }
    : ownerId === '-' && frame.ball ? { ...frame.ball, owner: null } : null
  if (!ball) throw new Error('Choose a ball owner, or choose loose ball when a position is recorded.')
  return {
    ...setup, id: `${setup.id}-${index}-${direction}-${ownerIndex + 1}`, direction, players, ball,
    description: `Simulated continuation from local tracking at ${frame.t.toFixed(2)} s${frame.sourceFrame == null ? '' : ` (frame ${frame.sourceFrame})`}.`,
    tracking: { kind: clip.metadata.kind, source: clip.metadata.source, license: clip.metadata.license, sourceTime: frame.t,
      sourceFrame: frame.sourceFrame, lineage: clip.metadata.lineage, video: clip.metadata.video },
  }
}
