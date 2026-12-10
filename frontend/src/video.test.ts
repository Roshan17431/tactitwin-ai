import { expect, it } from 'vitest'
import { calibrateGround, eligibleVideoFrame, groundError } from './video'
import type { VideoTrack } from './video'

const pitch = { length: 60, width: 38, goalWidth: 5 }
const corners = [{ x: .1, y: .1 }, { x: .8, y: .14 }, { x: .91, y: .82 }, { x: .15, y: .9 }]

it('maps a projective camera to metres and validates a separate point in pixels and metres', () => {
  const mapping = calibrateGround(corners, pitch)
  const target = { x: 30, y: 19 }
  const image = mapping.project(target)
  expect(mapping.map(corners[2]).x).toBeCloseTo(60)
  expect(mapping.map(corners[2]).y).toBeCloseTo(38)
  expect(groundError(mapping, image, target, 640, 360)).toMatchObject({ passed: true })
  expect(groundError(mapping, { x: image.x + .06, y: image.y }, target, 640, 360).passed).toBe(false)
})

it('rejects collinear, crossed and reversed calibration correspondences', () => {
  expect(() => calibrateGround(corners.map(p => ({ ...p, y: .5 })), pitch)).toThrow()
  expect(() => calibrateGround([corners[0], corners[2], corners[1], corners[3]], pitch)).toThrow()
  expect(() => calibrateGround([...corners].reverse(), pitch)).toThrow()
})

it('requires annotated players on both teams and never fills an occluded keeper', () => {
  const mapping = calibrateGround(corners, pitch)
  const tracks: VideoTrack[] = [
    { id: 'A1', team: 'A', role: 'Keeper' }, { id: 'A2', team: 'A', role: 'Midfield' },
    { id: 'B1', team: 'B', role: 'Keeper' }, { id: 'B2', team: 'B', role: 'Midfield' },
  ]
  const marks = Object.fromEntries(tracks.map((t, index) => [t.id, mapping.project({ x: 10 + index * 12, y: 19 })]))
  expect(eligibleVideoFrame(tracks, { marks }, mapping, pitch)?.map(p => p.id)).toEqual(tracks.map(t => t.id))
  delete marks.B1
  expect(eligibleVideoFrame(tracks, { marks }, mapping, pitch)).toBeNull()
})
