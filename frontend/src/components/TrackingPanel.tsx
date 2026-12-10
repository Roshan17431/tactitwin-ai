import { useEffect, useRef, useState } from 'react'
import { Download, FolderOpen, Upload } from 'lucide-react'
import { request } from '../api'
import { hasFullLineup } from '../formations'
import { initializeTracking, previewSetup } from '../tracking'
import type { Scenario, TrackingClip, TrackingImport } from '../types'
import { Pitch } from './Pitch'

const MAX_FILE_BYTES = 1024 * 1024

export function TrackingPanel({ onInitialize }: { onInitialize: (scenario: Scenario, clip: TrackingClip) => void }) {
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState<TrackingImport>()
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [direction, setDirection] = useState<Scenario['direction'] | ''>('')
  const [ballChoice, setBallChoice] = useState<{ index: number; owner: string }>()
  const [error, setError] = useState<string>()
  const [loading, setLoading] = useState(false)
  const pending = useRef<AbortController | null>(null)
  const clip = loaded?.clip
  const lineage = clip?.metadata.lineage
  const frame = clip?.frames[index]
  const playable = clip && hasFullLineup(clip.lineup)
  const ownerId = ballChoice?.index === index ? ballChoice.owner : frame?.ownerKnown ? frame.ball?.owner ?? '-' : ''

  useEffect(() => () => pending.current?.abort(), [])
  useEffect(() => {
    if (!playing || !clip) return
    const next = clip.frames[index + 1]
    if (!next) return
    const timeout = window.setTimeout(() => {
      setIndex(index + 1)
      setBallChoice(undefined)
      if (index + 1 === clip.frames.length - 1) setPlaying(false)
    }, Math.max(10, (next.t - clip.frames[index].t) * 1000))
    return () => clearTimeout(timeout)
  }, [index, playing, clip])

  async function acquire(getClip: (signal: AbortSignal) => Promise<TrackingImport>) {
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    setLoading(true)
    setPlaying(false)
    setError(undefined)
    try {
      const data = await getClip(controller.signal)
      if (controller.signal.aborted) return
      setLoaded(data)
      setDirection(data.clip.metadata.attackDirection ?? '')
      setIndex(0)
      setBallChoice(undefined)
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not read the tracking file.')
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  async function upload(file: File) {
    await acquire(async signal => {
      const format = file.name.toLowerCase().split('.').at(-1)
      if (format !== 'csv' && format !== 'json') throw new Error('Choose a tracking file with a .csv or .json extension.')
      if (file.size > MAX_FILE_BYTES) throw new Error('Tracking files may be up to 1 MiB.')
      const content = await file.text()
      if (!content.trim()) throw new Error('The tracking file is empty.')
      return request<TrackingImport>('/tracking', { format, content }, signal)
    })
  }

  function download() {
    if (!loaded) return
    const url = URL.createObjectURL(new Blob([JSON.stringify(loaded.normalized)], { type: 'application/json' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `tactitwin-tracking-${loaded.clip.id}.json`
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 500)
  }

  return <section className="panel tracking-panel" aria-labelledby="tracking-title">
    <div className="panel-title desk-heading"><div><h2 id="tracking-title"><FolderOpen size={16} /> Tracking data</h2><p className="desk-purpose">Inspect a recorded clip and choose a complete starting frame for a simulated continuation.</p></div>
      <button className="button compact" aria-expanded={open} onClick={() => { setOpen(!open); setPlaying(false) }}>
        {open ? 'Hide tracking' : 'Import tracking'}
      </button>
    </div>
    {open && <div className="tracking-content">
      <div className="tracking-actions">
        <label className="tracking-file"><Upload size={15} /> Local CSV or JSON
          <input aria-label="Tracking file" type="file" accept=".csv,.json" onChange={event => {
            const file = event.target.files?.[0]
            event.currentTarget.value = ''
            if (file) void upload(file)
          }} />
        </label>
        <button className="button" disabled={loading} onClick={() => void acquire(signal => request<TrackingImport>('/tracking/local-match', undefined, signal))}>
          Load local match
        </button>
        <button className="button" disabled={loading} onClick={() => void acquire(signal => request<TrackingImport>('/tracking/sample', undefined, signal))}>
          Load synthetic sample
        </button>
        {clip && !loading && !lineage && <button className="button" onClick={download}><Download size={15} /> Export source JSON</button>}
      </div>
      {loading && <p className="hint" role="status">Validating tracking file…</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      {clip && frame && !loading && <div className="tracking-preview">
        <div className="panel-title"><h3>{clip.metadata.kind === 'observed' ? 'Observed source replay' : 'Synthetic source replay'}</h3>
          <span className="mini-label">{clip.lineup.length} players · {clip.frames.length} frames</span></div>
        <p className="hint">{clip.metadata.name} · {clip.metadata.source} · {clip.metadata.license}</p>
        {lineage && <details className="model-details">
          <summary>Source lineage and data quality</summary>
          <ul>
            <li>{lineage.provider} · {lineage.match} · period {lineage.period} · revision {lineage.revision}</li>
            <li>{clip.frames.length} complete samples · {lineage.droppedFrames} skipped · ball in {lineage.ballFrames} of {clip.frames.length} samples</li>
            <li>{lineage.sourceHz.toFixed(1)} Hz source cadence · every {lineage.stride} source frames · normalized X/Y scaled to 105 × 68 m, top-left origin</li>
            <li>Simulation keeper assignments {lineage.homeKeeper} and {lineage.awayKeeper}. Other roles and ability defaults are modeling assumptions.</li>
          </ul>
        </details>}
        <Pitch scenario={previewSetup(clip)} sourceFrame={frame} label="Tracking source pitch" />
        <div className="tracking-timeline">
          <button className="button compact" onClick={() => {
            if (playing) { setPlaying(false); return }
            if (index === clip.frames.length - 1) { setIndex(0); setBallChoice(undefined) }
            setPlaying(true)
          }}>{playing ? 'Pause source' : 'Play source'}</button>
          <input type="range" aria-label="Source frame" min={0} max={clip.frames.length - 1} step={1} value={index}
            onChange={event => { setIndex(event.currentTarget.valueAsNumber); setPlaying(false); setBallChoice(undefined) }} />
          <output>Source time {frame.t.toFixed(2)} s{frame.sourceFrame != null && <> · Frame {frame.sourceFrame}</>}</output>
        </div>
        {!!clip.events?.length && <details className="model-details">
          <summary>Recorded events · {clip.events.length}</summary>
          <ol>{clip.events.map((event, position) => <li key={position}>
            <button className="button compact" onClick={() => {
              const sample = clip.frames.findIndex(entry => entry.t >= event.t)
              setIndex(sample < 0 ? clip.frames.length - 1 : sample)
              setPlaying(false)
              setBallChoice(undefined)
            }}>{event.t.toFixed(2)} s · {event.type}{event.subtype && ` · ${event.subtype}`} · {event.player ?? event.team}</button>
          </li>)}</ol>
        </details>}
        <div className="tracking-setup">
          <label className="number-label">Attack direction
            <select className="entity-select" value={direction} onChange={event => setDirection(event.target.value ? (Number(event.target.value) as Scenario['direction']) : '')}>
              <option value="">Choose direction</option><option value="1">Right (+X)</option><option value="-1">Left (−X)</option>
            </select>
          </label>
          <label className="number-label">Ball owner at start
            <select className="entity-select" value={ownerId} onChange={event => setBallChoice({ index, owner: event.target.value })}>
              <option value="">Choose ball owner</option>
              {!!frame.ball && <option value="-">Loose ball at recorded position</option>}
              {clip.lineup.map(player => <option key={player.id} value={player.id}>{player.name} · {player.team}</option>)}
            </select>
          </label>
          <button className="button primary" disabled={!direction || !ownerId || playing || !playable} onClick={() => {
            if (!direction || !ownerId || !playable) return
            onInitialize(initializeTracking(clip, index, direction, ownerId), clip)
            setOpen(false)
          }}>Start simulated continuation</button>
        </div>
        {!playable && <p className="hint">Source preview only. Simulation needs 11 players per team, including one goalkeeper per team.</p>}
        {!frame.ball && <p className="hint">This frame has no ball row. Choosing an owner places the simulated ball at that player.</p>}
      </div>}
      {!clip && !error && <p className="hint">The app keeps the source replay separate from simulated comparisons.</p>}
    </div>}
  </section>
}
