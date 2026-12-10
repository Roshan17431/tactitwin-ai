import { useId } from 'react'
import type { Player } from '../types'

/** Original kit silhouette. SVG text keeps imported shirt numbers legible at every size. */
export function PlayerKit({ player }: { player?: Player }) {
  const id = useId()
  if (!player) return <svg className="kit-art" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="48" cy="50" r="32" fill="#e2e6db" stroke="#79827a" strokeWidth="2" />
    <g fill="#26302c"><path d="m48 38 13 9-5 14H41l-6-14zM32 22l1 9-12 9-3-3zm32 1 11 11-3 7-12-10zm-41 39 12 3 3 13-11-6zm48 0 5-4-4 13-12 9 1-12z" /></g>
  </svg>
  const attack = player.team === 'A'
  const light = attack ? '#e2ff95' : '#9cc9ff'
  const dark = attack ? '#79a432' : '#5085cc'
  const outline = 'M35 12 20 17 5 37 18 48 24 41 23 88 Q49 94 77 88 L76 41 82 48 95 37 80 17 65 12 Q50 20 35 12Z'
  return <svg className="kit-art" viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <linearGradient id={id} x2=".85" y2="1"><stop stopColor={light} /><stop offset=".59" stopColor={dark} /><stop offset="1" stopColor={light} /></linearGradient>
      <clipPath id={id+'-cut'}><path d={outline} /></clipPath>
    </defs>
    <path d={outline} fill={`url(#${id})`} stroke={light} strokeWidth="1.3" />
    <g clipPath={`url(#${id}-cut)`}>
      {[23, 36, 49, 62, 75].map(x => <path key={x} d={`M${x} 12v81`} stroke="#fff" opacity=".12" strokeWidth="6" />)}
      <path d="m20 17 7 18-3 8-4-14M80 17l-7 18 3 8 4-14M5 35l15 11m61 0 15-11" fill="none" stroke="#102338" strokeWidth="4" opacity=".65"/>
      <path d="m33 12 16 12 18-12" fill="#24384a" stroke={light} strokeWidth="2"/>
      <path d="M24 85q24 5 52 0" fill="none" stroke="#13283a" opacity=".35"/>
    </g>
    <text x="50" y="65" textAnchor="middle" className="kit-number">{player.number}</text>
  </svg>
}
