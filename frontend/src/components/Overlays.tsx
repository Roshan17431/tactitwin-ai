import { memo, useId, useMemo } from 'react'
import { useStudio } from '../store'
import type { Analytics, Pitch, Track } from '../types'

const ghostStyle: Record<Track, { color: string; dash?: string }> = {
  original: { color: '#fff8dd', dash: '.52 .35' },
  edited: { color: '#8db5ff', dash: '.22 .35' },
  optimized: { color: '#c9f78a' },
}

export const PitchOverlays = memo(function PitchOverlays({ analytics, pitch, control, lanes }: {
  analytics?: Analytics; pitch: Pitch; control: boolean; lanes: boolean
}) {
  if (!analytics) return null
  const cellWidth = pitch.length / analytics.columns
  const cellHeight = pitch.width / analytics.rows
  return <>
    {control && <g data-testid="control-cells" aria-label="Pitch control estimate">
      {analytics.attackControl.map((value, index) => <rect key={index} width={cellWidth} height={cellHeight}
        x={index % analytics.columns * cellWidth} y={Math.floor(index / analytics.columns) * cellHeight}
        fill={value >= .5 ? '#91f8ae' : '#729eff'} opacity={Math.abs(value - .5) * .53} />)}
    </g>}
    {lanes && <g data-testid="passing-lanes" aria-label="Passing-lane risk estimates">
      {analytics.lanes.map(lane => {
        const color = lane.risk > .6 ? '#ffc188' : lane.risk > .29 ? '#fff2a8' : '#b7ffb2'
        return <line key={lane.target} x1={lane.start.x} y1={lane.start.y} x2={lane.end.x} y2={lane.end.y}
          stroke={color} strokeWidth=".18" strokeDasharray=".54 .37">
          <title>{lane.target} · {Math.round(lane.risk * 100)}% heuristic lane risk</title>
        </line>
      })}
    </g>}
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
