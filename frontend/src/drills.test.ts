import { expect, it } from 'vitest'
import { buildDrill } from './drills'
import type { Analytics, RobustResult, Scenario } from './types'

const scenario = {
  name: 'Example', pitch: { length: 105, width: 68, goalWidth: 7.32 },
  tracking: { kind: 'observed', sourceTime: 20, sourceFrame: 500 },
} as Scenario

it('chooses the matching evidence-backed lane and builds a legal diagram', () => {
  const spatial = {
    evidenceId: 'measured123', gaps: [],
    threat: { lane: { target: 'A7', margin: .4, end: { x: 82, y: 12 } } },
  } as unknown as Analytics
  const drill = buildDrill(scenario, 8, 'auto', spatial)
  expect(drill).toMatchObject({ templateId: 'drill-v1-wide', evidenceId: 'measured123', source: 'Observed source 20.00 s · frame 500' })
  expect(drill.finding).toContain('0.40 s')
  expect(drill.markers.filter(marker => marker.kind === 'cone')).toHaveLength(4)
  expect(drill.markers.filter(marker => marker.kind === 'attack' || marker.kind === 'defence')).toHaveLength(8)
  expect(drill.markers.every(marker => marker.x > 0 && marker.x < drill.length && marker.y > 0 && marker.y < drill.width)).toBe(true)
  expect(drill.markers.find(marker => marker.id === 'A4')!.x).toBeGreaterThan(drill.markers.find(marker => marker.id === 'Cone 1')!.x)
})

it('labels generic drills and preserves the solver decision when a move lacked evidence', () => {
  const robust = { evidenceId: 'validation', accepted: false, unchangedWorst: .2, candidateWorst: .21, worstInterval: [-.03, .05] } as RobustResult
  const drill = buildDrill(scenario, 4, 'auto', undefined, robust)
  expect(drill.templateId).toBe('drill-v1-general')
  expect(drill.evidenceId).toBeUndefined()
  expect(drill.finding).toContain('General coaching drill')
  expect(drill.validation).toContain('Fresh validation kept the current setup')
  expect(drill.validation).toContain('evidence validation')
})
