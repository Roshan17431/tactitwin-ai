import type { Point, RecordedEvent, ReplayEvent, Scenario } from './types'

export const progressiveMetres = 5

function progressive(start: Point, end: Point, direction: Scenario['direction']) {
  return (end.x - start.x) * direction >= progressiveMetres
}

export function recordedProgress(events: RecordedEvent[], direction: Scenario['direction']) {
  const passes = events.filter(event => event.type === 'PASS' && event.team === 'A')
  const measured = passes.filter(event => event.start && event.end)
  return {
    attempts: passes.length,
    measured: measured.length,
    progressive: measured.filter(event => progressive(event.start!, event.end!, direction)).length,
  }
}

export function simulatedProgress(events: ReplayEvent[], direction: Scenario['direction']) {
  let attempts = 0
  let measured = 0
  let progressiveAttempts = 0
  let completions = 0
  let measuredCompletions = 0
  let progressiveCompletions = 0
  let origin: Point | undefined
  for (const event of events) {
    if (event.kind === 'pass') {
      attempts++
      origin = event.start
      if (origin && event.end) {
        measured++
        if (progressive(origin, event.end, direction)) progressiveAttempts++
      }
    } else if (event.kind === 'receive') {
      completions++
      if (origin && event.end) {
        measuredCompletions++
        if (progressive(origin, event.end, direction)) progressiveCompletions++
      }
      origin = undefined
    } else if (event.kind === 'interception' || event.kind === 'tackle' || event.kind === 'recovery' || event.kind === 'wide') {
      origin = undefined
    }
  }
  return { attempts, measured, progressive: progressiveAttempts, completions, measuredCompletions, progressiveCompletions }
}
