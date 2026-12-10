import { useId, useRef } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { useStudio } from '../store'
import { frameAt } from '../playback'
import { Ghosts, PitchOverlays } from './Overlays'
import type { OverlayLayers } from './Overlays'
import type { Analytics, Pitch as Dimensions, Point, Scenario, SourceFrame, Track } from '../types'
import './field.css'

interface Drag { id: string; offset: Point; pointerId: number }

export const teamColor = { A: '#d0fa6a', B: '#8cbaff' }
export const apron = 3.8

function FieldGuide({ length, width, direction }: Dimensions & { direction: Scenario['direction'] }) {
  const thirds = direction === 1 ? ['Defensive third', 'Middle third', 'Attacking third'] : ['Attacking third', 'Middle third', 'Defensive third']
  const step = 15
  return <g className="field-guide" aria-hidden="true" pointerEvents="none">
    <text className="field-axis-unit" x="0" y="-1.6">X · m</text>
    {Array.from({ length: Math.floor(length / step) }, (_, i) => (i + 1) * step).map(x =>
      <g key={x} transform={`translate(${x} 0)`}>
        <path d="M0 -1.05V-.35" /><text y="-1.6" textAnchor="middle">{x}</text>
      </g>)}
    <text className="field-axis-unit" transform={`translate(-1.3, ${width * .75}) rotate(-90)`} textAnchor="middle">Y · m</text>
    {[0, 15, 30, 45, 60].filter(y => y <= width).map(y =>
      <g key={y} transform={`translate(0 ${y})`}>
        <path d="M-1.05 0H-.35" /><text x="-1.38" dy=".37" textAnchor="end">{y}</text>
      </g>)}
    {thirds.map((third, i) => {
      const span = length / 3
      const mid = (i + .5) * span
      return <g key={third} className="field-third" transform={`translate(${mid} ${width})`}>
        <path d={`M${-span / 2 + .3} .65v1h${span / 2 - 7.3}m14 0h${span / 2 - 7.3}v-1`} />
        <text textAnchor="middle" y="2.13">{third.toUpperCase()}</text>
      </g>
    })}
  </g>
}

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
      <radialGradient id={`${prefix}-turf`} cx="57%" cy="40%" r="80%">
        <stop stopColor="#367458" /><stop offset=".66" stopColor="#2a5e47" /><stop offset="1" stopColor="#1d4738" />
      </radialGradient>
      <pattern id={`${prefix}-grass`} width="16" height="16" patternUnits="userSpaceOnUse">
        <image href="/art/turf-grain.png" width="16" height="16" />
      </pattern>
      <pattern id={`${prefix}-net`} width=".34" height=".34" patternUnits="userSpaceOnUse">
        <path d="M.34 0H0V.34" fill="none" stroke="#eff9e9" strokeWidth=".055" />
      </pattern>
    </defs>
    <rect x={-apron} y={-apron} width={length + 2 * apron} height={width + 2 * apron} fill="#142b26" />
    <rect width={length} height={width} fill={`url(#${prefix}-turf)`} />
    {Array.from({ length: 7 }, (_, index) =>
      <rect key={index} x={index * length / 7} width={length / 14} height={width} fill="#d6efae" opacity=".065" />)}
    <rect className="turf-grain" width={length} height={width} fill={`url(#${prefix}-grass)`} opacity=".17" style={{ mixBlendMode: 'soft-light' }} />
    {[-1.65, length].map(x => <rect key={x} x={x} y={(width - scenario.pitch.goalWidth) / 2}
      width="1.65" height={scenario.pitch.goalWidth} fill={`url(#${prefix}-net)`} />)}
    <FieldGuide {...scenario.pitch} direction={scenario.direction} />
    <PitchOverlays analytics={analytics} scenario={scenario} layers={layers} opacity={opacity} ground />
    <PitchMarkings {...scenario.pitch} />
    <PitchOverlays analytics={analytics} scenario={scenario} layers={layers} opacity={opacity} />
    {ghosts && <Ghosts editing={!frame} />}
    {scenario.players.map((player, index) => {
      const point = frame?.players[index] ?? player
      const isSelected = selected === player.id
      const editable = !readOnly && (!eligible || eligible.includes(player.id))
      const labelWidth = Math.max(5.6, player.name.length * .73 + 1.7)
      const labelX = Math.max(labelWidth / 2 - point.x, Math.min(0, length - labelWidth / 2 - point.x))
      return <g
        key={player.id} transform={`translate(${point.x} ${point.y})`} data-testid={`token-${player.id}`}
        role={editable ? 'button' : undefined} tabIndex={editable ? 0 : undefined} aria-label={`${player.name}, ${player.role}, ${player.team === 'A' ? 'attack' : 'defence'}`}
        aria-pressed={editable ? isSelected : undefined} className={`token ${replay ? 'watching' : ''}${eligible ? editable ? ' arena-editable' : ' arena-fixed' : ''}`}
        onPointerDown={editable ? event => grab(event, player.id, point) : undefined} onKeyDown={editable ? event => keyboard(event, player.id, point) : undefined}
      >
        <title>{player.number} · {player.name} · {player.role}{ball?.owner === player.id ? ' · On the ball' : ''}</title>
        <circle r="2.52" fill="transparent" />
        <ellipse cy=".42" rx="1.62" ry="1.42" fill="#061910" opacity=".58" />
        {isSelected && <g pointerEvents="none">
          <circle r="2.17" fill={teamColor[player.team]} fillOpacity=".24" stroke="#f1ffe9" strokeWidth=".19" />
          {!readOnly && !replay && <g transform={`translate(${labelX} ${point.y < width - 4.8 ? 3.94 : -3.16})`}>
            <rect width={labelWidth} height="2.18" x={-labelWidth / 2} y="-1.49" rx=".42" fill="#101e20" stroke="#aac4bd" strokeWidth=".10" />
            <text textAnchor="middle" fill="#fff" fontSize="1.29" fontWeight="650">{player.name}</text>
          </g>}
        </g>}
        <g fill={teamColor[player.team]} stroke={player.role === 'Keeper' ? '#f4fbff' : '#142528'} strokeWidth=".15">
          {player.team === 'A' ? <circle className="token-body" r="1.46" />
            : <path className="token-body" d="M-1.51-1.15Q0-1.69 1.51-1.15V.24Q1.45 1.15 0 1.72Q-1.45 1.15-1.51.24Z" />}
        </g>
        <text textAnchor="middle" dy=".51" className="token-number" aria-hidden="true">{player.number}</text>
      </g>
    })}
    {ball && ballPosition && <g role={ballEditable ? 'button' : undefined} tabIndex={ballEditable ? 0 : undefined} aria-label="Ball" aria-pressed={ballEditable ? selected === 'ball' : undefined} data-testid="token-ball"
      transform={`translate(${ballPosition.x} ${ballPosition.y})`} className={`token ${replay ? 'watching' : ''}`}
      onPointerDown={ballEditable ? event => grab(event, 'ball', ball) : undefined} onKeyDown={ballEditable ? event => keyboard(event, 'ball', ball) : undefined}>
      <circle r={ball.owner ? '.80' : '1.65'} fill="transparent" />
      {selected === 'ball' && <circle r="1.15" fill="none" stroke="white" strokeWidth=".12" strokeDasharray=".28 .18" />}
      <circle cy=".16" r=".78" fill="#091912" />
      <circle className="token-body" r=".69" fill="#fffbe9" stroke="#142528" strokeWidth=".11" />
      <path d="m0-.25.24.16-.09.28h-.3l-.09-.28zM-.53-.22l.16-.21.13.07-.13.22zM.39.23l.18-.05-.14.22z" fill="#23342f" />
    </g>}
  </svg>
}
