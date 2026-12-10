import { memo, useId, useMemo } from 'react'
import { useStudio } from '../store'
import type { Analytics, Scenario, Track } from '../types'

const ghostStyle: Record<Track, { color: string; dash?: string }> = {
  original: { color: '#fff8dd', dash: '.52 .35' },
  edited: { color: '#8db5ff', dash: '.22 .35' },
  optimized: { color: '#c9f78a' },
}

export interface OverlayLayers { control: boolean; lanes: boolean; gaps: boolean; shot: boolean; threat?: boolean }

export const PitchOverlays = memo(function PitchOverlays({ analytics, scenario, layers, opacity, ground }: {
  analytics?: Analytics; scenario: Scenario; layers?: OverlayLayers; opacity: number; ground?: boolean
}) {
  const overlayId = useId()
  if (!analytics || !layers) return null
  const pitch = scenario.pitch
  const cellWidth = pitch.length / analytics.columns
  const cellHeight = pitch.width / analytics.rows
  const cell = (index: number) => ({
    x: index % analytics.columns * cellWidth, y: Math.floor(index / analytics.columns) * cellHeight,
    width: cellWidth, height: cellHeight,
  })
  const name = (id: string) => scenario.players.find(player => player.id === id)?.name ?? id
  const threat = analytics.threat
  if (ground) return <>
    {(layers.control || layers.threat) && <defs>
      <filter id={overlayId+'-blend'} x="0" y="0" width={pitch.length} height={pitch.width}
        filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feGaussianBlur stdDeviation={Math.min(cellWidth, cellHeight) * .32} edgeMode="duplicate" />
      </filter>
    </defs>}
    {layers.threat && threat?.scores && <g data-testid="threat-cells" aria-label="Uncalibrated spatial threat proxy" pointerEvents="none">
      <g filter={`url(#${overlayId}-blend)`}>
        {threat.scores.map((value, index) => <rect key={index} {...cell(index)}
          fill={`hsl(${48 - 55 * Math.sqrt(value)} 97% 60%)`} opacity={opacity * Math.sqrt(value)} />)}
      </g>
      {threat.regions.map(region => <circle key={region.cells[0]} cx={region.center.x} cy={region.center.y}
        r=".76" fill="#ffd98a"><title>{Math.round(region.area)} m² at score ≥0.50</title></circle>)}
    </g>}
    {layers.control && <g data-testid="control-cells" aria-label="Heuristic pitch control" pointerEvents="none" filter={`url(#${overlayId}-blend)`}>
      {analytics.attackControl.map((value, index) => <rect key={index} {...cell(index)}
        fill={value > .5 ? '#cef76e' : '#78afff'}
        opacity={opacity * (.035 + Math.abs(value - .5) * 1.1)} />)}
    </g>}
    {layers.gaps && <g data-testid="defensive-gaps" aria-label="Attacker-controlled space near goal">
      {analytics.gaps.map((gap, index) => <g key={index}>
        <title>{Math.round(gap.area)} m² · Nearest defender {name(gap.nearestDefender)}</title>
        {gap.cells.map(index => <rect {...cell(index)} fill="#ffc16a" opacity={opacity * .32} key={index} />)}
        <circle cx={gap.center.x} cy={gap.center.y} r=".7" fill="#ffe3a5" opacity={opacity} />
      </g>)}
    </g>}
  </>

  const shot = analytics.shot
  const line = scenario.direction === 1 ? pitch.length : 0
  return <>
    {layers.threat && threat?.lane && <line aria-label="Accessible forward threat lane"
      x1={threat.lane.start.x} y1={threat.lane.start.y} x2={threat.lane.end.x} y2={threat.lane.end.y}
      stroke="#fff0ae" strokeWidth=".32" strokeDasharray=".72 .35" />}
    {layers.lanes && <g data-testid="passing-lanes" aria-label="Heuristic passing-lane risk" opacity={opacity}>
      {analytics.lanes.map(lane => {
        const color = lane.risk > .6 ? '#ffc188' : lane.risk > .29 ? '#fff2a8' : '#b7ffb2'
        return <g key={lane.target}>
          <title>{name(lane.target)} · Lane score {lane.risk.toFixed(2)} · {name(lane.interceptor)} · {lane.margin.toFixed(2)} s margin</title>
          <line x1={lane.start.x} y1={lane.start.y} x2={lane.end.x} y2={lane.end.y}
            stroke={color} strokeWidth=".22" strokeDasharray=".65 .4" />
          <circle cx={lane.contact.x} cy={lane.contact.y} r=".40" fill={color} />
        </g>
      })}
    </g>}
    {layers.shot && shot && <polygon
      aria-label="Shot opening" points={`${shot.origin.x},${shot.origin.y} ${line},${(pitch.width - pitch.goalWidth) / 2} ${line},${(pitch.width + pitch.goalWidth) / 2}`}
      fill="#d5b9ff" fillOpacity={opacity * .18} stroke="#d5b9ff" strokeWidth=".18" strokeOpacity={opacity}>
      <title>{shot.proxy.toFixed(2)} shot-quality proxy · {shot.distance.toFixed(1)} m · {shot.openingDegrees.toFixed(1)}° opening</title>
    </polygon>}
  </>
})

export const Ghosts = memo(function Ghosts({ editing }: { editing: boolean }) {
  const runs = useStudio(state => state.runs)
  const moves = useStudio(state => state.optimization?.moves)
  const selected = useStudio(state => state.selected)
  const id = useId()
  const paths = useMemo(() => {
    if (!runs.original || !runs.edited) return []
    return (Object.keys(ghostStyle) as Track[]).flatMap(track => {
      const trace = runs[track]?.trace
      if (!trace) return []
      const index = trace.frames[0]?.players.findIndex(player => player.id === selected) ?? -1
      if (index < 0 && selected !== 'ball') return []
      const points = trace.frames
        .filter((_, index) => index % 2 === 0 || index === trace.frames.length - 1)
        .map(frame => selected === 'ball' ? frame.ball : frame.players[index])
        .map(point => `${point.x.toFixed(2)},${point.y.toFixed(2)}`)
        .join(' ')
      return [{ track, points, ...ghostStyle[track] }]
    })
  }, [selected, runs])
  return <g data-testid="ghost-paths" pointerEvents="none">
    <defs><marker id={id} markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto">
      <path d="M 0 0 L 4 2 L 0 4 Z" fill="#c9f78a" />
    </marker></defs>
    {paths.map(({ track, points, color, dash }) => <polyline key={track} className="ghost-path" points={points} fill="none"
      stroke={color} strokeWidth=".2" strokeDasharray={dash} strokeLinecap="round" strokeLinejoin="round" opacity=".93" />)}
    {editing && moves?.map(move => <g key={move.id}>
      <line x1={move.origin.x} y1={move.origin.y} x2={move.to.x} y2={move.to.y}
        stroke="#c9f78a" strokeWidth=".22" strokeDasharray=".4 .22" markerEnd={`url(#${id})`} />
      <circle cx={move.to.x} cy={move.to.y} r="1.29" fill="#c9f78a" fillOpacity=".24" stroke="#c9f78a" strokeWidth=".13" />
    </g>)}
  </g>
})
