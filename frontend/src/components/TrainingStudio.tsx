import { useEffect, useId, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { ClipboardList, Printer, RotateCcw, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { request } from '../api'
import { buildDrill } from '../drills'
import type { Drill, DrillChoice, DrillCount, DrillMarker } from '../drills'
import { clamp, useStudio } from '../store'
import type { Analytics, Point, Scenario } from '../types'

const choices: Record<DrillChoice, string> = {
  auto: 'Use available evidence', central: 'Protect the centre', wide: 'Cover the wide lane', press: 'Coordinate pressure', general: 'Pass and cover',
}

export function Diagram({ drill, markers, onMove }: { drill: Drill; markers: DrillMarker[]; onMove?: (id: string, point: Point) => void }) {
  const diagram = useRef<SVGSVGElement>(null)
  const moving = useRef<string | undefined>(undefined)
  const arrow = useId()
  const ball = markers.find(marker => marker.kind === 'ball')!
  const gate = markers.filter(marker => marker.kind === 'cone').slice(0, 2)
  const centre = { x: (gate[0].x + gate[1].x) / 2, y: (gate[0].y + gate[1].y) / 2 }

  function drag(event: PointerEvent<SVGSVGElement>) {
    const matrix = diagram.current?.getScreenCTM()
    if (!moving.current || !matrix || !onMove) return
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    onMove(moving.current, point)
  }

  return <svg ref={diagram} className="drill-pitch" aria-label="Training drill pitch diagram" viewBox={`-1 -1 ${drill.length + 2} ${drill.width + 2}`}
    onPointerMove={drag} onPointerUp={() => { moving.current = undefined }} onPointerCancel={() => { moving.current = undefined }}
    onLostPointerCapture={() => { moving.current = undefined }}>
    <defs><marker id={arrow} viewBox="0 0 5 5" refX="4.5" refY="2.5" markerWidth="4" markerHeight="4" orient="auto">
      <path d="M0 0L5 2.5 0 5Z" fill="#ffdb91" />
    </marker></defs>
    <rect x="0" y="0" width={drill.length} height={drill.width} rx=".4" fill="#315739" stroke="#b4cdb0" strokeWidth=".14" />
    <path d={`M${drill.length / 2} 0V${drill.width}`} stroke="#b4cdb0" strokeWidth=".1" />
    <circle cx={drill.length / 2} cy={drill.width / 2} r={drill.width * .12} fill="none" stroke="#b4cdb0" strokeWidth=".1" />
    <line x1={ball.x} y1={ball.y} x2={centre.x} y2={centre.y} stroke="#ffdb91" strokeWidth=".31" strokeDasharray=".65 .45" markerEnd={`url(#${arrow})`} />
    {markers.map(marker => <g key={marker.id} data-testid={onMove ? `drill-marker-${marker.id}` : undefined}
      data-x={marker.x.toFixed(2)} data-y={marker.y.toFixed(2)} transform={`translate(${marker.x} ${marker.y})`}
      className={onMove ? 'drill-marker' : undefined} tabIndex={onMove ? 0 : undefined} role={onMove ? 'button' : undefined}
      aria-label={onMove ? `Move ${marker.id}, ${marker.x.toFixed(1)} by ${marker.y.toFixed(1)} metres` : undefined}
      onPointerDown={onMove ? event => {
        moving.current = marker.id
        event.currentTarget.setPointerCapture(event.pointerId)
      } : undefined}
      onKeyDown={onMove ? event => {
        const offsets: Record<string, Point> = { ArrowUp: { x: 0, y: -.5 }, ArrowDown: { x: 0, y: .5 }, ArrowLeft: { x: -.5, y: 0 }, ArrowRight: { x: .5, y: 0 } }
        const offset = offsets[event.key]
        if (!offset) return
        event.preventDefault()
        onMove(marker.id, { x: marker.x + offset.x, y: marker.y + offset.y })
      } : undefined}>
      {marker.kind === 'cone' ? <path d="M0-.55L.55.47H-.55Z" fill="#ffbe72" stroke="#533a19" strokeWidth=".10" />
        : <circle r={marker.kind === 'ball' ? '.42' : '.68'} fill={marker.kind === 'attack' ? '#d0fa6a' : marker.kind === 'defence' ? '#8cbaff' : '#fff5db'}
          stroke="#142a24" strokeWidth=".12" />}
      {(marker.kind === 'attack' || marker.kind === 'defence') && <text textAnchor="middle" y=".22" fontSize=".62" fill="#132a24" fontWeight="800">{marker.id}</text>}
    </g>)}
  </svg>
}

function DrillPrint({ drill, markers, length, onClose }: { drill: Drill; markers: DrillMarker[]; length: string; onClose: () => void }) {
  const modal = useRef<HTMLDialogElement>(null)
  useEffect(() => { modal.current?.showModal() }, [])
  return <dialog ref={modal} className="report-dialog drill-dialog" aria-labelledby="drill-report-title" onClose={onClose}>
    <div className="report-actions">
      <button className="button" onClick={() => window.print()}><Printer size={16} /> Print or save drill PDF</button>
      <button className="button" autoFocus aria-label="Close drill report" onClick={() => modal.current?.close()}><X size={16} /></button>
    </div>
    <article className="report-paper">
      <header className="report-header">
        <span className="report-brand"><img src="/tactitwin.svg" width="19" height="19" alt="" /> TactiTwin AI · Training Studio</span>
        <h2 id="drill-report-title">{drill.name}</h2>
        <p>{drill.count} players · {drill.length} × {drill.width} m · 4 cones · 1 ball · {length}</p>
      </header>
      <section className="report-section">
        <h3>Evidence and objective</h3>
        <p>{drill.scenario} · {drill.source} · {drill.templateId}{drill.evidenceId && ` · evidence ${drill.evidenceId}`}</p>
        <p>{drill.finding}</p><p>{drill.validation}</p><p>{drill.goal}</p>
      </section>
      <figure className="report-pitch drill-figure">
        <figcaption>Starting positions and pass direction · A attacks · B defends</figcaption>
        <Diagram drill={drill} markers={markers} />
      </figure>
      <section className="report-section">
        <h3>Run the drill</h3>
        <ol className="drill-steps">{drill.instructions.map(step => <li key={step}>{step}</li>)}</ol>
        <p><strong>Coach cue</strong> · {drill.cue}</p>
        <p><strong>Observe</strong> · {drill.observation}</p>
        <p><strong>Simplify</strong> · {drill.easier}</p>
        <p><strong>Progress</strong> · {drill.harder}</p>
      </section>
      <footer className="report-footer">Adapt the layout to the group and pitch. Tactical evidence motivates the session. Improvement is assessed in the drill.</footer>
    </article>
  </dialog>
}

export function TrainingStudio() {
  const draft = useStudio(state => state.draft)
  const robust = useStudio(state => state.robust)
  const [open, setOpen] = useState(false)
  const [choice, setChoice] = useState<DrillChoice>('auto')
  const [available, setAvailable] = useState<DrillCount>(6)
  const [length, setLength] = useState('Short block')
  const [generated, setGenerated] = useState<{ scenario: Scenario; robust?: typeof robust; drill: Drill }>()
  const [markers, setMarkers] = useState<DrillMarker[]>([])
  const [print, setPrint] = useState(false)
  const [pending, setPending] = useState<AbortController>()
  const [fallback, setFallback] = useState(false)
  const active = useRef<AbortController>(null)
  const drill = generated?.scenario === draft && generated?.robust === robust ? generated?.drill : undefined
  useEffect(() => () => active.current?.abort(), [draft, robust, choice, available, open])

  function reset() {
    active.current?.abort()
    setGenerated(undefined)
    setPrint(false)
  }

  async function generate() {
    if (!draft) return
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    setPending(controller)
    setPrint(false)
    setFallback(false)
    let spatial: Analytics | undefined
    try {
      if (choice !== 'general') spatial = await request<Analytics>('/analytics', { scenario: draft, includeThreat: true }, controller.signal)
    } catch {
      if (!controller.signal.aborted) setFallback(true)
    }
    if (controller.signal.aborted || useStudio.getState().draft !== draft || useStudio.getState().robust !== robust) return
    const result = buildDrill(draft, available, choice, spatial, robust)
    setMarkers(result.markers)
    setGenerated({ scenario: draft, robust, drill: result })
    setPending(undefined)
  }

  function move(id: string, point: Point) {
    if (!drill) return
    setMarkers(previous => previous.map(marker => marker.id === id
      ? { ...marker, x: clamp(point.x, .5, drill.length - .5), y: clamp(point.y, .5, drill.width - .5) } : marker))
  }

  return <>
    <section className="panel tracking-panel" aria-labelledby="drill-title">
      <div className="panel-title"><h2 id="drill-title"><ClipboardList size={16} /> Training Studio</h2>
        <button className="button compact" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Hide training studio' : 'Open training studio'}
        </button>
      </div>
      {open && <div className="tracking-content">
        <div className="tracking-actions">
          <label>Focus <select aria-label="Drill focus" className="entity-select" value={choice}
            onChange={event => { reset(); setChoice(event.target.value as DrillChoice) }}>
            {Object.entries(choices).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select></label>
          <label>Players <select aria-label="Available drill players" className="entity-select" value={available}
            onChange={event => { reset(); setAvailable(Number(event.target.value) as DrillCount) }}>
            {[4, 6, 8].map(count => <option key={count}>{count}</option>)}
          </select></label>
          <label>Block <select aria-label="Drill session block" className="entity-select" value={length} onChange={event => setLength(event.target.value)}>
            <option>Short block</option><option>Extended block</option>
          </select></label>
          <button className="button primary" disabled={!draft || Boolean(pending && !pending.signal.aborted)} onClick={() => void generate()}>Generate session drill</button>
        </div>
        {drill && <>
          <div className="drill-layout">
            <figure className="drill-figure">
              <figcaption>{drill.count} players · {drill.length} × {drill.width} m · 4 cones · 1 ball</figcaption>
              <Diagram drill={drill} markers={markers} onMove={move} />
              <p className="hint">Drag a marker or focus it and use arrow keys to adjust by 0.5 m.</p>
            </figure>
            <section className="drill-copy" aria-label="Drill guidance">
              <h3>{drill.name}</h3><p>{drill.goal}</p>
              <ol className="drill-steps">{drill.instructions.map(step => <li key={step}>{step}</li>)}</ol>
              <p><strong>Coach cue</strong> · {drill.cue}</p><p><strong>Observe</strong> · {drill.observation}</p>
            </section>
          </div>
          <p className="hint">{drill.scenario} · {drill.source} · {drill.finding}
            {drill.evidenceId && <> <a href="#threat-title">Evidence {drill.evidenceId}</a></>}</p>
          {fallback && <p className="hint">The spatial request was unavailable. This is a general coaching option.</p>}
          <p className="hint">{drill.validation} {robust && <a href="#robust-title">Review validation</a>}</p>
          <p className="hint"><strong>Simplify</strong> · {drill.easier} <strong>Progress</strong> · {drill.harder}</p>
          <div className="tracking-actions">
            <button className="button compact" onClick={() => setMarkers(drill.markers)}><RotateCcw size={14} /> Reset drill layout</button>
            <button className="button" onClick={() => setPrint(true)}><Printer size={15} /> Drill report</button>
          </div>
        </>}
      </div>}
    </section>
    {print && drill && createPortal(<DrillPrint drill={drill} markers={markers} length={length} onClose={() => setPrint(false)} />, document.getElementById('root')!)}
  </>
}
