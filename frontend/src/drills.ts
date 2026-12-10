import { points, rate } from './format'
import type { Analytics, Point, RobustResult, Scenario } from './types'

export type Issue = 'central' | 'wide' | 'press' | 'general'
export type DrillChoice = Issue | 'auto'
export type DrillCount = 4 | 6 | 8
export type DrillMarker = Point & { id: string; kind: 'attack' | 'defence' | 'cone' | 'ball' }

const templates = {
  central: {
    name: 'Protect the central gate',
    goal: 'Close the forward lane by moving the pressure and cover defenders together.',
    instructions: ['Place the central gate cones on the receiving line.', 'Start from the ball marker and try to pass through the gate.',
      'The nearest defender steps toward the ball. The partner covers the gate from behind.', 'Rotate roles after each attack and record the gate result.'],
    cue: 'Pressure the ball only when the partner can protect the pass inside.',
    easier: 'Narrow the gate or start the first defender closer to the ball.',
    harder: 'Allow the attack to use either side before attempting the central pass.',
    observation: 'Count blocked central gate entries out of ten attempts.',
  },
  wide: {
    name: 'Shift and recover',
    goal: 'Move as a pair to protect the wide passing lane while covering the inside return.',
    instructions: ['Use the cones to mark the wide entry gate.', 'Start centrally and let the attack attempt a pass through the wide gate.',
      'The nearest defender shifts out. The partner protects the return pass inside.', 'Switch sides and compare the two sets of attempts.'],
    cue: 'Keep a staggered shape. Call the shift before the ball travels.',
    easier: 'Use one predictable side and give the defenders a closer start.',
    harder: 'Let the server switch the entry side before the first pass.',
    observation: 'Count wide entries that end with a blocked or intercepted return pass.',
  },
  press: {
    name: 'Press on the pass trigger',
    goal: 'Pair the first defender’s pressure with a covering teammate before the forward pass.',
    instructions: ['Start the receiver behind the cone gate and put the ball at the service point.',
      'The attacker takes a touch and looks to play forward.', 'The nearest defender closes on the first touch. Their partner covers the receiver.',
      'Restart from the same positions and switch roles.'],
    cue: 'Time the first step from the touch. Keep cover as the receiver moves.',
    easier: 'Call the trigger aloud before the attacker takes the first touch.',
    harder: 'Let the attacker vary the first touch and choose either receiver lane.',
    observation: 'Count forward passes stopped after both defenders reacted on the trigger.',
  },
  general: {
    name: 'Pass and cover',
    goal: 'Practice pressure and cover in a short directional passing game.',
    instructions: ['Set up the two cone gates and mark the starting positions.', 'Start from the ball marker. The attack can use either gate.',
      'One defender pressures and the other protects the next pass.', 'Rotate roles and repeat from both sides.'],
    cue: 'Call who pressures and who covers before stepping forward.',
    easier: 'Give the defenders a closer start and let them protect one gate.',
    harder: 'Allow the attack to switch gates after a backward pass.',
    observation: 'Count controlled gate entries and interceptions out of ten starts.',
  },
} as const

export function buildDrill(scenario: Scenario, available: DrillCount, choice: DrillChoice, spatial?: Analytics, robust?: RobustResult) {
  const lane = spatial?.threat?.lane
  const gap = spatial?.gaps[0]
  const centre = scenario.pitch.width / 2
  const high = lane && lane.margin >= .15
  const location = high ? lane.end : gap?.center
  const lateral = location && Math.abs(location.y - centre) > scenario.pitch.width * .23
  const picked: Issue = high && lane.margin >= .80 ? 'press'
    : location ? lateral ? 'wide' : 'central' : 'general'
  const selection = choice === 'auto' ? picked : choice
  const supports = picked === selection && picked !== 'general' && Boolean(spatial?.evidenceId)
  const finding = supports && high
    ? `Forward lane to ${lane.target} · estimated defender arrival margin ${lane.margin.toFixed(2)} s.`
    : supports && gap ? `Highlighted attacker-controlled gap ${gap.area.toFixed(1)} m² near (${gap.center.x.toFixed(1)}, ${gap.center.y.toFixed(1)}) m.`
      : 'General coaching drill. The current setup provides no matching evidence for this selection.'
  const count = available / 2
  const length = 16 + available * 2
  const width = (selection === 'wide' ? 12 : 8) + available * 2
  const gate = selection === 'wide' && location && location.y < centre ? width * .24
    : selection === 'wide' ? width * .76 : width / 2
  const ballY = selection === 'wide' ? width * .48 : width / 2
  const markers: DrillMarker[] = [
    { id: 'Ball', kind: 'ball', x: .22 * length, y: ballY },
    { id: 'Cone 1', kind: 'cone', x: .76 * length, y: gate - 2 },
    { id: 'Cone 2', kind: 'cone', x: .76 * length, y: gate + 2 },
    { id: 'Cone 3', kind: 'cone', x: .92 * length, y: width * .2 },
    { id: 'Cone 4', kind: 'cone', x: .92 * length, y: width * .8 },
  ]
  for (let index = 0; index < count; index++) {
    const offset = (index - (count - 1) / 2) * width / (count + 1)
    const receiver = index === count - 1
    markers.push({ id: `A${index + 1}`, kind: 'attack',
      x: length * (receiver ? .87 : .18 + .15 * (index % 2)), y: receiver ? gate : ballY + offset })
    markers.push({ id: `B${index + 1}`, kind: 'defence', x: length * (.49 + .12 * (index % 2)), y: gate + offset * .64 })
  }
  const validation = robust
    ? `${robust.accepted ? 'Fresh validation supported the move' : 'Fresh validation kept the current setup'} · worst-case ${rate(robust.unchangedWorst)} → ${rate(robust.candidateWorst)} · 95% interval ${points(robust.worstInterval[0])} to ${points(robust.worstInterval[1])} · evidence ${robust.evidenceId}.`
    : 'No robust validation result for this setup.'
  return {
    templateId: `drill-v1-${selection}`, evidenceId: supports ? spatial?.evidenceId : undefined,
    ...templates[selection], finding, validation, markers, length, width,
    scenario: scenario.name, source: scenario.tracking
      ? `${scenario.tracking.kind === 'observed' ? 'Observed' : 'Synthetic'} source ${scenario.tracking.sourceTime.toFixed(2)} s${scenario.tracking.sourceFrame == null ? '' : ` · frame ${scenario.tracking.sourceFrame}`}`
      : 'Synthetic setup',
    count: available,
  }
}

export type Drill = ReturnType<typeof buildDrill>
