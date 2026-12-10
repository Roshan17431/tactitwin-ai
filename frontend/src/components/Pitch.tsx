import { useId, useRef } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { useStudio } from '../store'
import { frameAt } from '../playback'
import { Ghosts, PitchOverlays } from './Overlays'
import type { OverlayLayers } from './Overlays'
import type { Analytics, Pitch as Dimensions, Point, Scenario, SourceFrame, Track } from '../types'

interface Drag { id: string; offset: Point; pointerId: number }

export const teamColor = { A: '#92f4aa', B: '#8db5ff' }
export const apron = 3

export function markingDimensions({ length, width, goalWidth }: Dimensions) {
  return {
    centerRadius: Math.min(9.15, width / 6),
    penaltyDepth: Math.min(16.5, length * .16),
    penaltyHalfWidth: Math.min(goalWidth / 2 + 16.5, width * .33),
    goalAreaDepth: Math.min(5.5, length * .055),
    goalAreaHalfWidth: Math.min(goalWidth / 2 + 5.5, width * .18),
    spot: Math.min(11, length * .11),
  }
}

export function PitchMarkings({ length, width, goalWidth }: Dimensions) {
  const mid = width / 2
  const { centerRadius, penaltyDepth, penaltyHalfWidth, goalAreaDepth, goalAreaHalfWidth, spot } = markingDimensions({ length, width, goalWidth })
  const arcHalf = Math.sqrt(Math.max(0, centerRadius ** 2 - (penaltyDepth - spot) ** 2))
  return <g className="pitch-lines" fill="none" strokeWidth=".15">
    <rect x="0" y="0" width={length} height={width} rx=".24" />
    <path d={`M ${length / 2} 0 V ${width}`} />
    <circle cx={length / 2} cy={mid} r={centerRadius} />
    <circle cx={length / 2} cy={mid} r=".19" fill="currentColor" />
    {[false, true].map(right => <g key={String(right)} transform={right ? `translate(${length} 0) scale(-1 1)` : undefined}>
      <path d={`M 0 ${mid - penaltyHalfWidth} H ${penaltyDepth} V ${mid + penaltyHalfWidth} H 0 M 0 ${mid - goalAreaHalfWidth} H ${goalAreaDepth} V ${mid + goalAreaHalfWidth} H 0`} />
      <path d={`M ${penaltyDepth} ${mid - arcHalf} A ${centerRadius} ${centerRadius} 0 0 1 ${penaltyDepth} ${mid + arcHalf}`} />
      <rect x="-1.65" y={mid - goalWidth / 2} width="1.65" height={goalWidth} rx=".2" className="goal-lines" />
      <circle cx={spot} cy={mid} r=".18" fill="currentColor" />
      <path d={`M 0 .8 Q .8 .8 .8 0 M 0 ${width - .8} Q .8 ${width - .8} .8 ${width}`} />
    </g>)}
  </g>
}

interface PitchProps {
  scenario: Scenario
  analytics?: Analytics
  layers?: OverlayLayers
  opacity?: number
  ghosts?: boolean
  label?: string
  sourceFrame?: Pick<SourceFrame, 't' | 'players' | 'ball'>
}

export function Pitch({ fixedTrack, sourceFrame, ...props }: PitchProps & { fixedTrack?: Track }) {
  const selected = useStudio(state => sourceFrame ? '' : state.selected)
  const select = useStudio(state => state.select)
  const move = useStudio(state => state.move)
  const time = useStudio(state => sourceFrame ? 0 : state.time)
  const replay = useStudio(state => !sourceFrame && state.replay)
  const trace = useStudio(state => sourceFrame ? undefined : state.runs[fixedTrack ?? state.track]?.trace)
  const readOnly = !!fixedTrack || !!sourceFrame
  const frame = sourceFrame ?? ((replay || readOnly) && trace ? frameAt(trace.frames, time) : undefined)
  return <PitchSurface {...props} sourceFrame={frame} selected={selected} select={select} move={move} readOnly={readOnly} replay={replay} />
}

export function PitchSurface({ scenario, analytics, layers, opacity = .75, ghosts = false, label, sourceFrame: frame,
  selected = '', select = () => {}, move = () => {}, readOnly = false, replay = false, eligible,
}: PitchProps & {
  selected?: string
  select?: (id: string) => void
  move?: (id: string, point: Point) => void
  readOnly?: boolean
  replay?: boolean
  eligible?: readonly string[]
}) {
  const prefix = useId()
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<Drag | null>(null)
  const { length, width } = scenario.pitch
  const ball = frame ? frame.ball : scenario.ball
  const ballEditable = !readOnly && !eligible

  function local(event: PointerEvent) {
    const transform = svg.current?.getScreenCTM()
    return transform ? new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse()) : null
  }

  function grab(event: PointerEvent<SVGGElement>, id: string, entity: Point) {
    if (event.button !== 0 || !event.isPrimary) return
    select(id)
    const point = local(event)
    if (!point || replay) return
    drag.current = { id, offset: { x: point.x - entity.x, y: point.y - entity.y }, pointerId: event.pointerId }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function slide(event: PointerEvent) {
    const current = drag.current
    if (!current || current.pointerId !== event.pointerId) return
    const point = local(event)
    if (point) move(current.id, { x: point.x - current.offset.x, y: point.y - current.offset.y })
  }

  function keyboard(event: KeyboardEvent, id: string, current: Point) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      select(id)
      return
    }
    const offset = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
    if (!offset || replay) return
    event.preventDefault()
    const step = event.shiftKey ? 2 : 0.5
    select(id)
    move(id, { x: current.x + offset[0] * step, y: current.y + offset[1] * step })
  }

  const ballPosition = ball?.owner ? { x: ball.x + 1.25 * scenario.direction, y: ball.y + 1.28 } : ball
  return <svg
    ref={svg} className="pitch" data-testid="pitch" aria-label={label ?? 'Tactical pitch'} role={readOnly ? 'img' : undefined}
    viewBox={`${-apron} ${-apron} ${length + 2 * apron} ${width + 2 * apron}`}
    onPointerMove={slide} onPointerUp={() => { drag.current = null }}
    onPointerCancel={() => { drag.current = null }} onLostPointerCapture={() => { drag.current = null }}
  >
    <defs>
      <linearGradient id={`${prefix}-turf`} x2="1" y2="1" gradientUnits="objectBoundingBox">
        <stop stopColor="#184036" /><stop offset="1" stopColor="#122820" />
      </linearGradient>
      <pattern id={`${prefix}-grid`} width="2" height="2" patternUnits="userSpaceOnUse">
        <path d="M 2 0 H 0 V 2" stroke="#a5ebbb" opacity=".10" strokeWidth=".05" fill="none" />
      </pattern>
    </defs>
    <rect x={-apron} y={-apron} width={length + 2 * apron} height={width + 2 * apron} fill="#0f211c" />
    <rect width={length} height={width} fill={`url(#${prefix}-turf)`} />
    {Array.from({ length: 5 }, (_, index) =>
      <rect key={index} x={index * length / 5} width={length / 10} height={width} fill="#d8ffdf" opacity=".026" />)}
    <rect width={length} height={width} fill={`url(#${prefix}-grid)`} />
    <PitchOverlays analytics={analytics} scenario={scenario} layers={layers} opacity={opacity} ground />
    <PitchMarkings {...scenario.pitch} />
    <PitchOverlays analytics={analytics} scenario={scenario} layers={layers} opacity={opacity} />
    {ghosts && <Ghosts editing={!frame} />}
    {scenario.players.map((player, index) => {
      const point = frame?.players[index] ?? player
      const isSelected = selected === player.id
      const editable = !readOnly && (!eligible || eligible.includes(player.id))
      return <g
        key={player.id} transform={`translate(${point.x} ${point.y})`} data-testid={`token-${player.id}`}
        role={editable ? 'button' : undefined} tabIndex={editable ? 0 : undefined} aria-label={`${player.name}, ${player.role}, ${player.team === 'A' ? 'attack' : 'defence'}`}
        aria-pressed={editable ? isSelected : undefined} className={`token ${replay ? 'watching' : ''}${eligible ? editable ? ' arena-editable' : ' arena-fixed' : ''}`}
        onPointerDown={editable ? event => grab(event, player.id, point) : undefined} onKeyDown={editable ? event => keyboard(event, player.id, point) : undefined}
      >
        <circle r="2.52" fill="transparent" />
        <circle cy=".19" r="1.48" fill="#040b08" opacity=".48" />
        {isSelected && <circle r="1.97" fill="none" stroke="#e9fff1" strokeWidth=".15" strokeDasharray=".45 .2" />}
        <circle className="token-body" r="1.41" fill={teamColor[player.team]} stroke={player.role === 'Keeper' ? '#f4fbff' : '#0b171b'} strokeWidth=".13" />
        <text textAnchor="middle" dy=".39" className="token-number" aria-hidden="true">{player.number}</text>
      </g>
    })}
    {ball && ballPosition && <g role={ballEditable ? 'button' : undefined} tabIndex={ballEditable ? 0 : undefined} aria-label="Ball" aria-pressed={ballEditable ? selected === 'ball' : undefined} data-testid="token-ball"
      transform={`translate(${ballPosition.x} ${ballPosition.y})`} className={`token ${replay ? 'watching' : ''}`}
      onPointerDown={ballEditable ? event => grab(event, 'ball', ball) : undefined} onKeyDown={ballEditable ? event => keyboard(event, 'ball', ball) : undefined}>
      <circle r={ball.owner ? '.80' : '1.65'} fill="transparent" />
      {selected === 'ball' && <circle r="1.15" fill="none" stroke="white" strokeWidth=".12" strokeDasharray=".28 .18" />}
      <circle cy=".12" r=".61" fill="#080d0c" />
      <circle className="token-body" r=".53" fill="#fff7db" stroke="#192e26" strokeWidth=".10" />
      <circle r=".16" fill="#22322b" />
    </g>}
  </svg>
}
