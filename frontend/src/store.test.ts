import { describe, expect, it } from 'vitest'
import fixture from '../../data/scenarios/defensive-gap.json'
import type { Scenario } from './types'
import { useStudio } from './store'
import { frameAt } from './playback'

const setup = fixture as Scenario

describe('tactical setup', () => {
  it('clamps an edited defender without changing the baseline, then resets', () => {
    useStudio.getState().load(setup)
    useStudio.getState().move('B4', { x: -5, y: 100 })
    expect(useStudio.getState().draft?.players.find(p => p.id === 'B4')).toMatchObject({ x: 0, y: 38 })
    expect(useStudio.getState().baseline?.players.find(p => p.id === 'B4')).toMatchObject({ x: 43, y: 12 })
    expect(useStudio.getState().dirty).toBe(true)
    useStudio.getState().reset()
    expect(useStudio.getState().draft).toEqual(setup)
    expect(useStudio.getState().dirty).toBe(false)
  })

  it('moves an owned ball with its player and releases it when repositioned directly', () => {
    useStudio.getState().load(setup)
    useStudio.getState().move('A8', { x: 21, y: 17 })
    expect(useStudio.getState().draft?.ball).toEqual({ x: 21, y: 17, owner: 'A8' })
    useStudio.getState().move('ball', { x: 22, y: 18 })
    expect(useStudio.getState().draft?.ball).toEqual({ x: 22, y: 18, owner: null })
  })

  it('interpolates positions and holds the last frame when the replay is shorter', () => {
    const a = { t: 0, players: [{ id: 'B4', x: 40, y: 12, vx: 0, vy: 0 }], ball: { x: 20, y: 20, owner: 'A8' } }
    const b = { t: 0.1, players: [{ id: 'B4', x: 40.5, y: 12, vx: 1, vy: 0 }], ball: { x: 21, y: 20, owner: null } }
    expect(frameAt([a, b], 0.05)).toMatchObject({ players: [{ x: 40.25 }], ball: { x: 20.5, owner: 'A8' } })
    expect(frameAt([a, b], 2)).toBe(b)
  })
})
