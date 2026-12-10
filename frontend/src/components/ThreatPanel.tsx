import { useEffect, useRef, useState } from 'react'
import { Radar } from 'lucide-react'
import { request } from '../api'
import { useStudio } from '../store'
import { previewSetup } from '../tracking'
import { recordedProgress, simulatedProgress, progressiveMetres } from '../threat'
import type { Analytics, Frame, Scenario, SourceFrame, ThreatEvidence, TrackingClip } from '../types'

type Mode = ThreatEvidence['mode']

function sourceFrame(frame: SourceFrame, fallback: Scenario['ball']): Frame {
  return { t: frame.t, players: frame.players, ball: { ...(frame.ball ?? fallback), owner: null } }
}

export function ThreatPanel({ clip }: { clip?: TrackingClip }) {
  const draft = useStudio(state => state.draft)
  const baseline = useStudio(state => state.baseline)
  const runs = useStudio(state => state.runs)
  const pair = useStudio(state => state.pair)
  const optimized = useStudio(state => state.optimization?.recommended)
  const track = useStudio(state => state.track)
  const time = useStudio(state => state.playing ? null : state.time)
  const setThreat = useStudio(state => state.setThreat)
  const data = useStudio(state => state.threat)
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<Mode>('setup')
  const [endPoint, setEndPoint] = useState<number>()
  const [error, setError] = useState('')
  const [pending, setPending] = useState<AbortController>()
  const active = useRef<AbortController>(null)
  const trace = runs[track]?.trace
  const firstIndex = Math.max(0, clip?.frames.findIndex(frame => frame.t >= (draft?.tracking?.sourceTime ?? 0)) ?? 0)
  const lastIndex = Math.max(firstIndex, Math.min(endPoint ?? (clip?.frames.length ?? 1) - 1, (clip?.frames.length ?? 1) - 1))
  const visibleMode = mode === 'source' && !clip || mode === 'replay' && !trace ? 'setup' : mode
  const scopedTime = visibleMode === 'replay' ? time : null
  const scopedTrace = visibleMode === 'replay' ? trace : undefined
  const running = pending && !pending.signal.aborted
  useEffect(() => {
    setThreat(undefined)
    return () => active.current?.abort()
  }, [draft, scopedTrace, clip, scopedTime, visibleMode, lastIndex, setThreat])

  async function inspect() {
    if (!draft || !baseline) return
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    setPending(controller)
    setError('')
    const reading = (scenario: Scenario, frame?: Frame, observed?: boolean, ballKnown?: boolean) =>
      request<Analytics>('/analytics', { scenario, frame, observed, ballKnown, includeThreat: true }, controller.signal)
    try {
      let values: Promise<Analytics>[]
      let label: string
      if (visibleMode === 'source' && clip) {
        const scenario = { ...previewSetup(clip), direction: draft.direction }
        const first = clip.frames[firstIndex]
        const last = clip.frames[lastIndex]
        values = [first, last].map(frame => reading(scenario, sourceFrame(frame, scenario.ball), clip.metadata.kind === 'observed', !!frame.ball))
        label = `${clip.metadata.kind === 'observed' ? 'Observed' : 'Synthetic'} source geometry · ${first.t.toFixed(2)}–${last.t.toFixed(2)} s`
      } else if (visibleMode === 'replay' && trace && scopedTime !== null) {
        const activeSetup = track === 'optimized' ? optimized ?? draft
          : track === 'original' ? pair?.original ?? baseline : pair?.edited ?? draft
        const frame = trace.frames.filter(value => value.t <= scopedTime).at(-1) ?? trace.frames[0]
        values = [reading(activeSetup, trace.frames[0]), reading(activeSetup, frame)]
        label = `Simulated replay · ${trace.frames[0].t.toFixed(2)}–${frame.t.toFixed(2)} s`
      } else {
        values = [reading(baseline), reading(draft)]
        label = 'Model setup · original and edited starting geometry'
      }
      const [reference, current] = await Promise.all(values)
      if (!controller.signal.aborted && useStudio.getState().draft === draft) setThreat({ mode: visibleMode, label, reference, current })
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not compute threat metrics.')
    } finally {
      if (active.current === controller) {
        active.current = null
        setPending(undefined)
      }
    }
  }

  const reference = data?.reference.threat
  const current = data?.current.threat
  const replayEvents = visibleMode === 'replay' && trace && time !== null && draft
    ? simulatedProgress(trace.events.filter(event => event.t <= time), draft.direction) : undefined
  const sourceEvents = visibleMode === 'source' && clip && draft
    ? recordedProgress(clip.events.filter(event => event.t >= clip.frames[firstIndex].t && event.t <= clip.frames[lastIndex].t), draft.direction) : undefined
  const num = (value: number | null | undefined, unit: string) => value == null ? 'Unavailable' : `${value.toFixed(1)} ${unit}`

  return <section className="panel tracking-panel" aria-labelledby="threat-title">
    <div className="panel-title"><h2 id="threat-title"><Radar size={16} /> Threat and space</h2>
      <button className="button compact" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide threat analysis' : 'Open threat analysis'}
      </button>
    </div>
    {open && <div className="tracking-content">
      <div className="tracking-actions">
        <label>Comparison <select className="entity-select" aria-label="Threat comparison" value={visibleMode} onChange={event => setMode(event.target.value as Mode)}>
          <option value="setup">Original vs edited setup</option>
          <option value="replay" disabled={!trace}>Simulated replay interval</option>
          <option value="source" disabled={!clip}>Recorded source interval</option>
        </select></label>
        {visibleMode === 'source' && clip && lastIndex >= firstIndex && <label>Source end
          <input type="range" aria-label="Threat source end frame" min={firstIndex} max={clip.frames.length - 1} value={lastIndex}
            onChange={event => setEndPoint(event.currentTarget.valueAsNumber)} />
          {clip.frames[lastIndex].t.toFixed(2)} s
        </label>}
        <button className="button primary" disabled={running || (visibleMode === 'replay' && time === null)}
          onClick={() => void inspect()}>Analyze threat and space</button>
      </div>
      <p className="hint">0–1 proxy = (70% distance + 30% opening angle) × attacking control × pass access. It describes spatial geometry. Enable Threat proxy on the 2D pitch to see the grid.</p>
      {error && <p className="alert" role="alert">{error}</p>}
      {data && reference && current && <>
        <p className="hint">{data.label} · Evidence {data.current.evidenceId}</p>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Threat comparison table"><table className="report-table" aria-label="Threat and space metrics">
          <thead><tr><th>Metric</th><th>Reference</th><th>Current</th><th>Change</th></tr></thead>
          <tbody>
            <tr><th scope="row">Attacker-controlled area</th><td>{num(reference.attackArea, 'm²')}</td><td>{num(current.attackArea, 'm²')}</td><td>{num(current.attackArea - reference.attackArea, 'm²')}</td></tr>
            <tr><th scope="row">Area with proxy ≥0.50</th><td>{num(reference.highThreatArea, 'm²')}</td><td>{num(current.highThreatArea, 'm²')}</td>
              <td>{num(current.highThreatArea == null || reference.highThreatArea == null ? null : current.highThreatArea - reference.highThreatArea, 'm²')}</td></tr>
            {(['A', 'B'] as const).flatMap(team => (['rms', 'depth', 'width'] as const).map(metric => {
              const a = reference.compactness[team][metric], b = current.compactness[team][metric]
              return <tr key={team + metric}><th scope="row">{team} outfield {metric === 'rms' ? 'centroid RMS' : metric}</th>
                <td>{num(a, 'm')}</td><td>{num(b, 'm')}</td><td>{num(a == null || b == null ? null : b - a, 'm')}</td></tr>
            }))}
          </tbody>
        </table></div>
        <p className="hint">Current outfield players A {current.compactness.A.outfield}, B {current.compactness.B.outfield}. Keepers excluded.
          {current.partial && ' Partial observations. Metrics describe the available players.'}</p>
        {current.lane && <p>Accessible forward lane to {current.lane.target} · {current.lane.margin.toFixed(2)} s interception margin.</p>}
        {current.regions[0] && <p>Largest connected region · {current.regions[0].area.toFixed(1)} m² · mean proxy {current.regions[0].mean.toFixed(2)}</p>}
      </>}
      {sourceEvents && <p className="hint">Source pass progress ≥{progressiveMetres} m · {sourceEvents.progressive}/{sourceEvents.measured} measured forward ·
        {' '}{sourceEvents.measured}/{sourceEvents.attempts} attempts with endpoints · completion labels unavailable.</p>}
      {replayEvents && <p className="hint">Simulated pass progress ≥{progressiveMetres} m · {replayEvents.progressive}/{replayEvents.measured} measured intended passes ·
        {' '}{replayEvents.progressiveCompletions}/{replayEvents.measuredCompletions} measured completions ·
        {' '}endpoint coverage {replayEvents.measured}/{replayEvents.attempts} attempts, {replayEvents.measuredCompletions}/{replayEvents.completions} completions.</p>}
    </div>}
  </section>
}
