import { useEffect, useRef } from 'react'
import { Printer, X } from 'lucide-react'
import { buildCoach } from '../coach'
import { metricRows, points, rate } from '../format'
import { profileFields } from '../profiles'
import { policyNames } from '../saved'
import { useStudio } from '../store'
import { Pitch } from './Pitch'

export function CoachingReport({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const comparison = useStudio(state => state.comparison)
  const optimization = useStudio(state => state.optimization)
  const draft = useStudio(state => state.draft)
  const threat = useStudio(state => state.threat)
  const branches = useStudio(state => state.branches)
  const sensitivity = useStudio(state => state.sensitivity)
  const pair = useStudio(state => state.pair)
  const baseline = useStudio(state => state.baseline)
  const evaluation = optimization?.validation ?? comparison

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  if (!draft || !evaluation) return null
  const model = evaluation.original.model
  const source = draft.tracking
  const shape = optimization?.recommended ?? draft
  const reportedSetup = optimization ? optimization.accepted ? 'Recommended' : 'Retained' : 'Edited'
  const assessment = buildCoach({
    reference: evaluation.original.metrics,
    variant: optimization?.attemptedMetrics ?? evaluation.edited.metrics,
    delta: optimization?.attemptedDelta ?? evaluation.delta,
    seed: model.seed, trials: model.trials, scenario: draft,
    validation: optimization ? { accepted: optimization.accepted, moves: optimization.moves } : undefined,
  })
  const editedPlayers = !optimization && baseline ? draft.players.flatMap((player, index) => {
    const original = (pair?.original ?? baseline).players[index]
    const distance = Math.hypot(player.x - original.x, player.y - original.y)
    return distance >= .05 ? [{ ...player, distance }] : []
  }) : []
  const moves = optimization?.moves ?? []
  const preview = evaluation.edited.trace.frames[0]

  return <dialog ref={dialog} className="report-dialog" aria-labelledby="report-title" onClose={onClose}>
    <div className="report-actions">
      <button className="button" onClick={() => window.print()}><Printer size={16} /> Print or save PDF</button>
      <button className="button" autoFocus aria-label="Close report" onClick={() => dialog.current?.close()}><X size={16} /></button>
    </div>
    <article className="report-paper">
      <header className="report-header">
        <span className="report-brand"><img src="/tactitwin.svg" width="19" height="19" alt="" /> TactiTwin AI</span>
        <h2 id="report-title">Coaching report</h2>
        <p>{draft.name} · {draft.pitch.length} × {draft.pitch.width} m · {policyNames[model.policy]}</p>
      </header>
      <section className="report-section" aria-label="Recommendation">
        <h3>Recommendation</h3>
        <p>{assessment.recommendation}</p>
        {moves.length > 0 && <ul className="report-moves">{moves.map(move => <li key={move.id}>
          {draft.players.find(player => player.id === move.id)?.name ?? move.id} · ({move.origin.x.toFixed(1)}, {move.origin.y.toFixed(1)}) m → ({move.to.x.toFixed(1)}, {move.to.y.toFixed(1)}) m
        </li>)}</ul>}
        {editedPlayers.length > 0 && <p>{editedPlayers.length} player starting {editedPlayers.length === 1 ? 'position edited' : 'positions edited'} in the comparison.</p>}
      </section>
      <div className="report-meta">
        <p>{source ? `${source.kind === 'observed' ? 'Observed' : 'Synthetic'} tracking source · ${source.sourceTime.toFixed(2)} s${source.sourceFrame == null ? '' : ` · frame ${source.sourceFrame}`} · ${source.source} · ${source.license}`
          : 'Synthetic scenario · Simulated outcomes'}</p>
        {sensitivity && <p>Player sensitivity · {draft.players.find(player => player.id === sensitivity.id)?.name ?? sensitivity.id} ·
          {profileFields[sensitivity.key].label} {sensitivity.from} → {sensitivity.to} · Remaining inputs held fixed</p>}
        {source?.lineage && <p>Period {source.lineage.period} · source revision {source.lineage.revision} · local-use clip</p>}
        {source?.video && <p>Manual video snapshot · {source.video.annotated} marked players · centre check {source.video.checkErrorM.toFixed(2)} m · local use</p>}
        <p>{optimization ? 'Independent validation' : 'Matched comparison'} · Seed {model.seed} · {model.trials} paired trials · {model.horizon} s horizon</p>
        {model.evidenceId && <p>Evidence {model.evidenceId} · {evaluation.edited.model.evidenceId}</p>}
        {optimization && <p>Search seed {optimization.searchSeed} · {optimization.searchTrials} trials per policy · {optimization.candidates.length} candidates screened</p>}
      </div>
      <section className="report-section" aria-label="Paired outcomes">
        <h3>Paired outcomes</h3>
        <table className="report-table">
          <thead><tr><th scope="col">Simulated estimate</th>
            <th scope="col">{optimization ? 'Edited setup' : 'Original setup'}</th>
            <th scope="col">{reportedSetup} setup</th></tr></thead>
          <tbody>{metricRows.map(row => <tr key={row.label}>
            <th scope="row">{row.label}</th>
            <td>{row.value(evaluation.original.metrics)}</td><td>{row.value(evaluation.edited.metrics)}</td>
          </tr>)}</tbody>
        </table>
        <p>Goal-rate difference {points(evaluation.delta.goalRate)} · Paired 95% interval {points(evaluation.delta.interval[0])} to {points(evaluation.delta.interval[1])}</p>
        {optimization && !optimization.accepted && optimization.attemptedMoves.length > 0 && <p>
          Search leader validation {optimization.attemptedMetrics.outcomes.goal}/{model.trials} goals ({rate(optimization.attemptedMetrics.goalRate)}) · {points(optimization.attemptedDelta.goalRate)} ·
          Paired 95% interval {points(optimization.attemptedDelta.interval[0])} to {points(optimization.attemptedDelta.interval[1])}
        </p>}
      </section>

      {branches && <section className="report-section" aria-label="Simulated path evidence">
        <h3>Simulated paths</h3>
        <p>Evidence {branches.edited.model.evidenceId} · {branches.edited.model.trials} paired trials · Seed {branches.edited.model.seed}</p>
        <p>{branches.edited.groups.slice(0, 3).map(group => `${group.outcome}, ${group.action.toLowerCase()} (${group.count})`).join(' · ')}</p>
      </section>}
      {threat?.current.threat && <section className="report-section" aria-label="Spatial threat evidence">
        <h3>Threat and space</h3>
        <p>{threat.label} · Evidence {threat.current.evidenceId} · Attacker-controlled area {threat.current.threat.attackArea.toFixed(1)} m²</p>
      </section>}
      <figure className="report-pitch">
        <figcaption>{reportedSetup} starting positions</figcaption>
        <Pitch scenario={shape} sourceFrame={preview} label="Reported starting positions" />
      </figure>
      <footer className="report-footer">Uncalibrated tactical model. The paired interval describes sampling variability for the simulated setups.</footer>
    </article>
  </dialog>
}
