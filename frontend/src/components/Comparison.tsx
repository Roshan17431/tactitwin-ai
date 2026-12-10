import { ArrowDownRight, ArrowRight, ArrowUpRight, Gauge, Layers3 } from 'lucide-react'
import { useStudio } from '../store'
import type { Track } from '../types'
import { profileFields } from '../profiles'
import { metricRows, points, rate } from '../format'

export const trackLabels: Record<Track, string> = { original: 'Original', edited: 'Edited', optimized: 'Optimized' }

export function ReplayTracks() {
  const runs = useStudio(state => state.runs)
  const track = useStudio(state => state.track)
  const replay = useStudio(state => state.replay)
  const choose = useStudio(state => state.setTrack)
  const tracks = (Object.keys(trackLabels) as Track[]).filter(key => runs[key])
  if (tracks.length < 2) return null
  return <div className="track-bar" role="group" aria-label="Replay setup">
    <span className="mini-label"><Layers3 size={14} /> Replay setup</span>
    <div className="segmented">{tracks.map(key => <button type="button" key={key} aria-label={`${trackLabels[key]} replay`}
      aria-pressed={replay && track === key} onClick={() => choose(key)}>{trackLabels[key]}</button>)}</div>
    <span className="hint shared-clock">Shared replay clock</span>
  </div>
}

export function ComparisonResults() {
  const sensitivity = useStudio(state => state.sensitivity)
  const comparison = useStudio(state => state.comparison)
  const optimization = useStudio(state => state.optimization)
  const runs = useStudio(state => state.runs)
  const draft = useStudio(state => state.draft)
  const result = optimization?.validation ?? comparison
  if (!result) return null
  const tracks = (Object.keys(trackLabels) as Track[]).filter(key => runs[key])
  const model = result.original.model
  const change = optimization?.attemptedDelta ?? result.delta
  const reference = result.original.metrics
  const candidate = optimization?.attemptedMetrics ?? result.edited.metrics
  const playerName = (id: string) => draft?.players.find(player => player.id === id)?.name ?? id
  const unchanged = optimization && !optimization.candidates[0].moves.length
  const verdict = optimization ? optimization.accepted ? 'Adjustment supported' : 'Keep the current setup'
    : change.interval[0] === 0 && change.interval[1] === 0 ? 'No paired goal difference'
      : change.interval[0] <= 0 && change.interval[1] >= 0 ? 'Difference is inconclusive'
        : change.goalRate < 0 ? 'Edited setup conceded fewer goals' : 'Edited setup conceded more goals'
  const extent = Math.max(.01, ...change.interval.map(Math.abs), Math.abs(change.goalRate))
  const axisPosition = (value: number) => `${50 + 45 * value / extent}%`
  const direction = change.goalRate < 0 ? <ArrowDownRight size={18} /> : change.goalRate > 0 ? <ArrowUpRight size={18} /> : <ArrowRight size={18} />
  return <section className="panel results comparison-results" aria-labelledby="comparison-title">
    <div className="panel-title">
      <h2 id="comparison-title"><Gauge size={17} /> Simulation comparison</h2>
      <span className="mini-label">{model.trials} paired trials · {optimization ? 'Validation seed' : 'Seed'} {model.seed} · {model.horizon} s</span>
    </div>
    <div className="comparison-reading">
      <div className="comparison-heading"><h3>Simulated opponent goal rate</h3><span>{optimization ? 'Independent validation' : 'Common test draws'}</span></div>
      <div className="comparison-metrics">
        <div><span>{optimization ? 'Current setup' : 'Original setup'}</span><strong>{rate(reference.goalRate)}</strong><div className="metric-meter" aria-hidden="true"><i style={{ width: rate(reference.goalRate) }} /></div><small>{reference.outcomes.goal} / {model.trials} goals</small></div>
        <div><span>{optimization ? 'Search leader' : 'Edited setup'}</span><strong>{rate(candidate.goalRate)}</strong><div className="metric-meter edited" aria-hidden="true"><i style={{ width: rate(candidate.goalRate) }} /></div><small>{candidate.outcomes.goal} / {model.trials} goals</small></div>
        <div><span>Goal-rate difference</span><strong className="delta-value">{direction}{points(change.goalRate)}</strong>
          <div className="interval-axis" aria-hidden="true"><i style={{ left: axisPosition(change.interval[0]), right: axisPosition(-change.interval[1]) }} /><b style={{ left: axisPosition(change.goalRate) }} /></div>
          <small>Paired 95% interval {points(change.interval[0])} to {points(change.interval[1])}</small></div>
      </div>
      <div className="comparison-verdict"><strong>{verdict}</strong>
        <p>{optimization ? unchanged ? 'The unchanged setup ranked first in search.' : optimization.accepted
          ? 'The leading move met the independent validation threshold.' : 'The leading move missed the independent validation threshold.'
          : sensitivity ? `${playerName(sensitivity.id)} · ${profileFields[sensitivity.key].label} ${sensitivity.from} → ${sensitivity.to} · Remaining inputs held fixed`
            : `${change.fewerGoals} paired trials avoided a goal in the edited setup. ${change.moreGoals} conceded a goal that the original avoided.`}</p>
        {optimization?.moves.map(move => <p key={move.id}>{playerName(move.id)} moves {Math.hypot(move.to.x - move.origin.x, move.to.y - move.origin.y).toFixed(1)} m
          to ({move.to.x.toFixed(1)}, {move.to.y.toFixed(1)}) m.</p>)}
      </div>
    </div>
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Supporting simulation metrics">
      <table className="compare-table" aria-label="Setup comparison">
        <thead><tr><th scope="col">Simulated estimate</th>{tracks.map(track => <th key={track} scope="col">{trackLabels[track]}</th>)}</tr></thead>
        <tbody>{metricRows.map(row => <tr key={row.label}><th scope="row">{row.label}</th>
          {tracks.map(track => <td key={track}>{row.value(runs[track]!.metrics)}</td>)}</tr>)}</tbody>
      </table>
    </div>
    {optimization && <details className="model-details">
      <summary>Candidate ranking · {optimization.candidates.length} simulated / {optimization.generatedCount} feasible</summary>
      <p className="hint search-metadata">{optimization.searchTrials} trials per policy · {optimization.policies.join(' + ')} · Search seed {optimization.searchSeed} ·
        Up to {optimization.maxDefenders} defenders, {optimization.maxDisplacement} m each · {optimization.minSpacing} m minimum spacing</p>
      <ol className="candidate-list top-candidates" aria-label="Top three screening options">{optimization.candidates.slice(0, 3).map((candidate, index) => <li key={index}>
        <div><span>{candidate.moves.length ? candidate.moves.map(move =>
          `${playerName(move.id)} to (${move.to.x.toFixed(1)}, ${move.to.y.toFixed(1)}) m`).join(' · ') : 'Unchanged setup'}</span>
          <small>{index > 0 ? 'Exploratory' : 'Search leader'} · {candidate.totalDisplacement.toFixed(1)} m total · {rate(candidate.primaryMetrics.turnoverRate)} turnovers ·
            {' '}{rate(candidate.primaryMetrics.passCompletion)} pass completion · {candidate.primaryMetrics.interceptions} interceptions</small></div>
        <strong className="screening-rate">{rate(candidate.searchGoalRate)}</strong>
      </li>)}</ol>
    </details>}
    <details className="model-details"><summary>Model assumptions</summary>
      <ul>{model.assumptions.map(assumption => <li key={assumption}>{assumption}</li>)}</ul>
    </details>
  </section>
}

export function RunOverview() {
  const runs = useStudio(state => state.runs)
  const optimization = useStudio(state => state.optimization)
  const tracks = (Object.keys(trackLabels) as Track[]).filter(key => runs[key])
  if (!tracks.length) return null
  return <section className="panel scenario-panel run-overview" aria-labelledby="overview-title">
    <div className="panel-title"><h2 id="overview-title"><Gauge size={16} /> Simulated goal risk</h2></div>
    <div className="overview-rows">{tracks.map(track => {
      const value = runs[track]!.metrics.goalRate
      return <div className="overview-row" key={track}>
        <span>{tracks.length === 1 ? 'Current setup' : trackLabels[track]}</span>
        <div className="overview-bar"><i style={{ width: `${value * 100}%` }} className={track} /></div>
        <strong>{rate(value)}</strong>
      </div>
    })}</div>
    <p>{optimization ? optimization.accepted ? 'Independent validation supports the adjustment.' : 'Search kept the current setup.'
      : 'Simulated estimate for this setup.'}</p>
  </section>
}
