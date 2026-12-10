import { ArrowDownRight, ArrowRight, ArrowUpRight, Gauge, Layers3 } from 'lucide-react'
import { useStudio } from '../store'
import type { Metrics, Track } from '../types'
import { rate } from './Inspector'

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

export function points(decimal: number) {
  const signed = Math.abs(decimal) < 0.0005 ? 0 : decimal
  return `${signed > 0 ? '+' : signed < 0 ? '−' : ''}${(Math.abs(signed) * 100).toFixed(1)} pp`
}

const metricRows: { label: string; value: (metric: Metrics) => string }[] = [
  { label: 'Goal probability', value: metric => rate(metric.goalRate) },
  { label: '95% goal interval', value: metric => `${rate(metric.goalInterval[0])}–${rate(metric.goalInterval[1])}` },
  { label: 'Goals / turnovers / timeouts', value: metric => `${metric.outcomes.goal} / ${metric.outcomes.turnover} / ${metric.outcomes.timeout}` },
  { label: 'Turnover rate', value: metric => rate(metric.turnoverRate) },
  { label: 'Pass completion', value: metric => rate(metric.passCompletion) },
  { label: 'Interceptions', value: metric => String(metric.interceptions) },
  { label: 'Shot-quality proxy', value: metric => metric.shotQuality?.toFixed(2) ?? '—' },
]

export function ComparisonResults() {
  const comparison = useStudio(state => state.comparison)
  const optimization = useStudio(state => state.optimization)
  const runs = useStudio(state => state.runs)
  const draft = useStudio(state => state.draft)
  const result = optimization?.validation ?? comparison
  if (!result) return null
  const tracks = (Object.keys(trackLabels) as Track[]).filter(key => runs[key])
  const model = result.original.model
  const change = optimization?.attemptedDelta ?? result.delta
  const playerName = (id: string) => draft?.players.find(player => player.id === id)?.name ?? id
  const unchanged = optimization && !optimization.candidates[0].moves.length
  const direction = change.goalRate < 0 ? <ArrowDownRight size={18} /> : change.goalRate > 0 ? <ArrowUpRight size={18} /> : <ArrowRight size={18} />
  return <section className="panel results comparison-results" aria-labelledby="comparison-title">
    <div className="panel-title">
      <h2 id="comparison-title"><Gauge size={17} /> Simulation comparison</h2>
      <span className="mini-label">{model.trials} paired trials · {optimization ? 'Validation seed' : 'Seed'} {model.seed} · {model.horizon}s</span>
    </div>
    <div className="paired-summary">
      <div className={`delta-value ${change.goalRate < 0 ? 'accent' : change.goalRate > 0 ? 'warm' : ''}`}>{direction}{points(change.goalRate)}</div>
      <div><strong>{optimization ? optimization.accepted ? 'Recommended adjustment' : 'Keep the current setup' : 'Edited goal probability vs original'}</strong>
        <p>{optimization ? unchanged ? 'The unchanged setup ranked first in search.' : optimization.accepted
          ? 'Edited → optimized · Independent validation' : 'The leading candidate missed the independent validation threshold.'
          : 'Matched seed bank across both setups'}</p>
        <p>Paired 95% interval {points(change.interval[0])} to {points(change.interval[1])}</p>
        {optimization?.moves.map(move => <p key={move.id}>{playerName(move.id)} moves {Math.hypot(move.to.x - move.origin.x, move.to.y - move.origin.y).toFixed(1)} m
          to ({move.to.x.toFixed(1)}, {move.to.y.toFixed(1)}) m.</p>)}
        {optimization && <p>Fresh-bank goal rate {rate(result.original.metrics.goalRate)} → {rate(optimization.attemptedMetrics.goalRate)} for the search leader.</p>}
        <p>{change.fewerGoals} paired trials prevented a goal · {change.moreGoals} conceded a goal that the reference avoided.</p>
      </div>
    </div>
    <div className="table-scroll">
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
    <div className="panel-title"><h2 id="overview-title"><Gauge size={16} /> Attack goal probability</h2></div>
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
