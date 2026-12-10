import { useEffect, useState } from 'react'
import { ChartNoAxesCombined } from 'lucide-react'
import { request } from '../api'

type Split = 'development' | 'holdout' | 'exploratory'
type Score = {
  split: Split; horizon: number; model: string; windows: number; playerPoints: number; playerEndpoints: number
  adeM: number; fdeM: number; ballPoints: number; ballEndpoints: number
  ballAdeM: number | null; ballFdeM: number | null; simulatedCoverage: number | null
}
interface Result {
  protocol: string; engine: string; configHash: string; elapsedMs: number; heldOut: boolean; seeds: number[]; scores: Score[]
  matches: { id: string; split: Split; revision: string; hashes: Record<string, string>; selected: number[]; screened: number; exclusions: Record<string, number> }[]
}

const splitNames: Record<Split, string> = { holdout: 'Held-out match', development: 'Development match', exploratory: 'Exploratory only' }
const modelNames: Record<string, string> = {
  'constant-position': 'Constant position', 'constant-velocity': 'Constant velocity', 'default-engine': 'Default simulator',
}

function metre(value: number | null) {
  return value === null ? '—' : `${value.toFixed(2)} m`
}

export function ModelCard() {
  const [open, setOpen] = useState(false)
  const [data, setData] = useState<Result | null>()
  const [split, setSplit] = useState<Split>('holdout')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    setData(undefined)
    setError('')
    void request<Result | null>('/model-card', undefined, controller.signal).then(result => {
      if (controller.signal.aborted) return
      setData(result)
      if (result) setSplit(result.heldOut ? 'holdout' : 'exploratory')
    }).catch(cause => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not read local results.')
    })
    return () => controller.abort()
  }, [open, attempt])

  return <section className="panel tracking-panel" aria-labelledby="model-card-title">
    <div className="panel-title desk-heading">
      <div><h2 id="model-card-title"><ChartNoAxesCombined size={16} /> Model card</h2><p className="desk-purpose">Compare simulated movement with held-out tracking and two simple motion baselines.</p></div>
      <button className="button compact" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide model card' : 'Open model card'}
      </button>
    </div>
    {open && <div className="tracking-content">
      {error && <p className="alert" role="alert">{error}</p>}
      {data === undefined && !error && <p role="status" className="hint">Loading local evaluation…</p>}
      {data === null && <p className="hint">No local evaluation artifact. Run the offline evaluator with permitted Metrica data to populate this card. Goal calibration is unavailable.</p>}
      {(error || data === null) && <button className="button compact" onClick={() => setAttempt(attempt + 1)}>Reload model card</button>}
      {data && <>
        <div className="tracking-actions">
          <span className="tag">{data.heldOut ? 'Match-level holdout' : 'Exploratory evaluation'}</span>
          <label>Split <select className="entity-select" aria-label="Evaluation split" value={split} onChange={event => setSplit(event.target.value as Split)}>
            {(data.heldOut ? ['holdout', 'development'] as const : ['exploratory'] as const).map(group =>
              <option key={group} value={group}>{splitNames[group]}</option>)}
          </select></label>
        </div>
        <p className="hint">Observed tracking comparison. ADE is average position error and FDE is endpoint error. Lower values indicate closer positions. Ball errors use available ground-plane samples.</p>
        {data.scores.length ? <div className="table-scroll" tabIndex={0} role="region" aria-label="Recorded trajectory error table"><table className="report-table" aria-label="Trajectory evaluation results">
          <thead><tr><th>Horizon</th><th>Model</th><th>Player ADE / FDE</th><th>Ball ADE / FDE</th><th>Windows</th><th>Live coverage</th></tr></thead>
          <tbody>{data.scores.filter(row => row.split === split).map(row => <tr key={row.model + row.horizon}>
            <td>{row.horizon} s</td><th scope="row">{modelNames[row.model] ?? row.model}</th>
            <td>{metre(row.adeM)} / {metre(row.fdeM)}<small className="table-note">{row.playerPoints} samples · {row.playerEndpoints} endpoints</small></td>
            <td>{metre(row.ballAdeM)} / {metre(row.ballFdeM)}<small className="table-note">{row.ballPoints} samples · {row.ballEndpoints} endpoints</small></td>
            <td>{row.windows}</td><td>{row.simulatedCoverage === null ? '—' : `${(100 * row.simulatedCoverage).toFixed(1)}%`}</td>
          </tr>)}</tbody>
        </table></div> : <p role="status">No windows met the predeclared quality rules.</p>}
        <details className="model-details"><summary>Source, split and exclusions</summary>
          <p>Metrica Sports sample data · {data.protocol} · {data.engine} · config {data.configHash.slice(0, 16)}</p>
          <p>Seeds {data.seeds.join(', ')} · local runtime {(data.elapsedMs / 1000).toFixed(2)} s.</p>
          <ul>{data.matches.map(match => <li key={match.id}>{match.id} · {splitNames[match.split]} · {match.selected.length}/{match.screened} eligible windows ·
            {' '}revision {match.revision.slice(0, 12)} · tracking SHA {match.hashes.home.slice(0, 12)} / {match.hashes.away.slice(0, 12)}.
            {' '}{Object.entries(match.exclusions).map(([label, count]) => `${count} ${label}`).join(' · ')}
          </li>)}</ul>
        </details>
        <p className="hint">The default engine holds its last pose after a terminal event. Live coverage gives the fraction of samples reached without that hold. No model fitting or event-probability calibration was performed.</p>
      </>}
    </div>}
  </section>
}
