import { useEffect, useRef, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { request } from '../api'
import { points, rate } from '../format'
import { attackNames } from '../saved'
import { useStudio } from '../store'
import type { AttackStyle, Comparison, RobustResult, SetupPair } from '../types'

type Job = { id: string; status: 'running' | 'complete' | 'cancelled' | 'failed'; phase: string; done: number; total: number; result: RobustResult | null; error: string | null }
type Session = { controller: AbortController; id?: string }
const styles: AttackStyle[] = ['standard', 'direct', 'possession']

function stop(session: Session) {
  session.controller.abort()
  if (session.id) void fetch('/api/robust/' + session.id, { method: 'DELETE' }).catch(() => undefined)
}

export function RobustPanel({ onReplay }: { onReplay: () => void }) {
  const draft = useStudio(state => state.draft)
  const settings = useStudio(state => state.settings)
  const busy = useStudio(state => state.busy)
  const data = useStudio(state => state.robust)
  const setResult = useStudio(state => state.setRobust)
  const apply = useStudio(state => state.restore)
  const preview = useStudio(state => state.previewPair)
  const active = useRef<Session>(null)
  const replay = useRef<AbortController>(null)
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<AttackStyle[]>(['standard', 'direct'])
  const [pending, setPending] = useState<Session>()
  const [job, setJob] = useState<Job>()
  const [error, setError] = useState('')
  const [replaying, setReplaying] = useState(false)

  useEffect(() => () => {
    if (active.current) stop(active.current)
    replay.current?.abort()
  }, [draft, settings])

  function cancel() {
    if (active.current) stop(active.current)
    active.current = null
    replay.current?.abort()
    setPending(undefined)
    setJob(undefined)
  }

  async function run() {
    if (!draft) return
    cancel()
    setResult(undefined)
    setError('')
    const session: Session = { controller: new AbortController() }
    active.current = session
    setPending(session)
    try {
      // Receive the job ID even if cancel was clicked during submission so the worker can stop.
      const created = await request<{ id: string }>('/robust', { ...settings, scenario: draft, styles: picked })
      session.id = created.id
      if (session.controller.signal.aborted) {
        stop(session)
        return
      }
      while (!session.controller.signal.aborted) {
        const progress = await request<Job>('/robust/' + created.id, undefined, session.controller.signal)
        if (session.controller.signal.aborted) return
        setJob(progress)
        if (progress.status === 'complete' && progress.result) {
          const current = useStudio.getState()
          if (current.draft === draft && current.settings === settings) setResult(progress.result)
          return
        }
        if (progress.status === 'failed') throw new Error(progress.error ?? 'Robust search failed.')
        if (progress.status === 'cancelled') return
        await new Promise(resolve => window.setTimeout(resolve, 180))
      }
    } catch (cause) {
      if (!session.controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Robust search failed.')
    } finally {
      if (active.current === session) {
        active.current = null
        setPending(undefined)
      }
    }
  }

  async function replayPolicy(style: AttackStyle) {
    if (!job || !data) return
    replay.current?.abort()
    const controller = new AbortController()
    replay.current = controller
    setReplaying(true)
    setError('')
    try {
      const { comparison, pair } = await request<{ comparison: Comparison; pair: SetupPair }>(
        `/robust/${job.id}/replay/${style}`, undefined, controller.signal)
      const current = useStudio.getState()
      if (!controller.signal.aborted && current.draft === draft && current.settings === settings) {
        preview(comparison.original, comparison.edited, pair)
        onReplay()
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Policy replay failed.')
    } finally {
      if (replay.current === controller) setReplaying(false)
    }
  }

  const running = Boolean(pending && !pending.controller.signal.aborted && active.current === pending)
  return <section className="panel tracking-panel" aria-labelledby="robust-title">
    <div className="panel-title"><h2 id="robust-title"><ShieldCheck size={16} /> Robust defence</h2>
      <button className="button compact" aria-expanded={open} onClick={() => {
        if (running) cancel()
        setOpen(!open)
      }}>{open ? 'Hide robust search' : 'Open robust search'}</button>
    </div>
    {open && <div className="tracking-content">
      <p className="hint">Search up to two starting moves, each ≤3 m. The screening objective minimizes the highest attack goal rate across the selected styles. The styles have equal weight for the mean tie-breaker.</p>
      <fieldset className="tracking-actions video-controls" disabled={running}>
        <legend>Opponent attack styles</legend>
        <div className="tracking-actions">{styles.map(style => <label key={style} className="video-consent">
          <input type="checkbox" checked={picked.includes(style)} onChange={event => {
            const checked = event.target.checked
            setPicked(previous => checked ? [...previous, style] : previous.filter(value => value !== style))
            setResult(undefined)
            setJob(undefined)
          }} />{attackNames[style]}
        </label>)}</div>
      </fieldset>
      <div className="tracking-actions">
        <button className="button primary" disabled={running || !!busy || picked.length < 2 || settings.trials < 16 || settings.trials > 512}
          onClick={() => void run()}>Search against selected styles</button>
        {running && <button className="button compact" onClick={cancel}>Cancel robust search</button>}
      </div>
      {running && <div className="robust-progress" role="status">
        <span>{job?.phase ?? 'Preparing'} · {job?.done ?? 0}/{job?.total ?? 1} rollout batches</span>
        <progress aria-label="Robust search progress" value={job?.done ?? 0} max={job?.total ?? 1} />
      </div>}
      {(settings.trials < 16 || settings.trials > 512) && <p className="hint">Set the simulation trial count between 16 and 512 for robust validation.</p>}
      {error && <p role="alert" className="alert">{error}</p>}
      {data && <>
        <div className="robust-finding">
          <p role="status"><strong>{data.accepted ? 'Move supported' : 'Keep the current setup'}</strong> · {data.reason}</p>
          <p className="hint">Worst-case simulated goal rate {rate(data.unchangedWorst)} → {rate(data.candidateWorst)} · {points(data.candidateWorst - data.unchangedWorst)} ·
            {' '}95% bootstrap {points(data.worstInterval[0])} to {points(data.worstInterval[1])}</p>
        </div>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Multi-policy result table"><table className="report-table" aria-label="Robust policy risk">
          <thead><tr><th>Opponent</th><th>Unchanged goals</th><th>Candidate goals</th><th>Paired difference</th><th>95% interval</th><th>Replay</th></tr></thead>
          <tbody>{data.rows.map(row => <tr key={row.style}>
            <th scope="row">{attackNames[row.style]}<small className="table-note">Validation seed {row.validationSeed}</small></th>
            <td>{row.unchangedGoals}/{row.trials} · {rate(row.unchangedGoals / row.trials)}</td>
            <td>{row.candidateGoals}/{row.trials} · {rate(row.candidateGoals / row.trials)}</td>
            <td>{points(row.delta.goalRate)}</td><td>{points(row.delta.interval[0])} to {points(row.delta.interval[1])}</td>
            <td><button className="button compact" disabled={!!busy || replaying} onClick={() => void replayPolicy(row.style)}>Replay {attackNames[row.style]}</button></td>
          </tr>)}</tbody>
        </table></div>
        <p className="hint">Highest-risk styles · unchanged {attackNames[data.unchangedWorstStyle]} · candidate {attackNames[data.candidateWorstStyle]}</p>
        <p className="hint">Equal-weight mean {rate(data.unchangedMean)} → {rate(data.candidateMean)} ·
          {' '}95% bootstrap {points(data.meanInterval[0])} to {points(data.meanInterval[1])}</p>
        <p className="hint">{data.screeningCandidates}/{data.legalCandidates} legal options screened · {data.searchTrials} screening trials per style · {data.elapsedMs.toFixed(0)} ms · Evidence {data.evidenceId}</p>
        <p className="hint">Predeclared gate: at least 1 point lower worst-case risk, bootstrap interval below zero, and no checked style over 2 points worse. Individual style intervals are exploratory.</p>
        {data.attemptedMoves.length > 0 && <ul className="report-moves">{data.attemptedMoves.map(move => <li key={move.id}>
          {draft?.players.find(player => player.id === move.id)?.name ?? move.id} ·
          {' '}{Math.hypot(move.to.x - move.origin.x, move.to.y - move.origin.y).toFixed(2)} m displacement
        </li>)}</ul>}
        {data.accepted && <button className="button" disabled={!!busy} onClick={() => apply(data.attempted, settings)}>Apply validated moves</button>}
      </>}
    </div>}
  </section>
}
