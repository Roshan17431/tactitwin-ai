import { useEffect, useRef, useState } from 'react'
import { GitCompareArrows } from 'lucide-react'
import { request } from '../api'
import { metricRows, points } from '../format'
import { attackNames, policyNames } from '../saved'
import { useStudio } from '../store'
import type { AttackStyle, Policy, RunSettings, Scenario, StrategyChoice, StrategyEvaluation, StrategyIndicators } from '../types'

const first: StrategyChoice = { policy: 'low-block', attackStyle: 'standard' }
const second: StrategyChoice = { policy: 'man-marking', attackStyle: 'standard' }

function indicators(data: StrategyIndicators) {
  return [
    data.firstShotSeconds == null ? '—' : `${data.firstShotSeconds.toFixed(2)} s`,
    data.finalDefensiveSpread == null ? '—' : `${data.finalDefensiveSpread.toFixed(1)} m · ${data.frameTime.toFixed(1)} s`,
    `${data.finalBallPressureDistance.toFixed(1)} m · ${data.frameTime.toFixed(1)} s`,
  ]
}

export function StrategyLab({ onReplay }: { onReplay: () => void }) {
  const draft = useStudio(state => state.draft)
  const settings = useStudio(state => state.settings)
  const apply = useStudio(state => state.applyStrategy)
  const preview = useStudio(state => state.previewPair)
  const busy = useStudio(state => state.busy)
  const [open, setOpen] = useState(false)
  const [count, setCount] = useState(1)
  const [variants, setVariants] = useState([first, second])
  const key = JSON.stringify([draft, settings, count, variants])
  const [result, setResult] = useState<{ draft: Scenario; settings: RunSettings; key: string; data: StrategyEvaluation }>()
  const [error, setError] = useState<{ key: string; message: string }>()
  const [pendingKey, setPendingKey] = useState<string>()
  const pending = pendingKey === key
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [key])
  const data = result?.draft === draft && result?.settings === settings && result?.key === key ? result?.data : undefined

  function cancel() {
    active.current?.abort()
    active.current = null
    setPendingKey(undefined)
  }

  async function run() {
    if (!draft) return
    cancel()
    const controller = new AbortController()
    active.current = controller
    setPendingKey(key)
    setError(undefined)
    try {
      const data = await request<StrategyEvaluation>('/strategy', { ...settings, scenario: draft, variants: variants.slice(0, count) }, controller.signal)
      if (!controller.signal.aborted) setResult({ key, draft, settings, data })
    } catch (cause) {
      if (!controller.signal.aborted) setError({ key, message: cause instanceof Error ? cause.message : 'Strategy comparison failed.' })
    } finally {
      if (active.current === controller) {
        active.current = null
        setPendingKey(undefined)
      }
    }
  }

  const update = (index: number, choice: Partial<StrategyChoice>) => {
    cancel()
    setVariants(variants.map((variant, position) => position === index ? { ...variant, ...choice } : variant))
  }
  const renderRows = data && [
    ...metricRows.filter(row => ['Goal probability', 'Turnover rate', 'Pass completion', 'Interceptions'].includes(row.label)).map(row => [
      row.label, row.value(data.original.metrics), ...data.variants.map(variant => row.value(variant.simulation.metrics)),
    ]),
    ...['Mean first shot (trials with a shot)', 'Replay final defensive spread', 'Replay final nearest defender to ball'].map((label, i) =>
      [label, indicators(data.originalIndicators)[i], ...data.variants.map(variant => indicators(variant.indicators)[i])]),
  ]

  if (!draft) return null
  return <section className="panel tracking-panel strategy-panel" aria-labelledby="strategy-title">
    <div className="panel-title">
      <h2 id="strategy-title"><GitCompareArrows size={16} /> Strategy Lab</h2>
      <button className="button compact" aria-expanded={open} onClick={() => { cancel(); setOpen(!open) }}>
        {open ? 'Hide strategy lab' : 'Compare strategies'}
      </button>
    </div>
    {open && <div className="tracking-content">
      <p className="hint">Shared starting positions and player attributes · Baseline {policyNames[draft.policy]} / {attackNames[draft.attackStyle ?? 'standard']}</p>
      <div className="strategy-options">
        <label className="number-label">Variants<select className="entity-select" value={count} onChange={event => { cancel(); setCount(Number(event.target.value)) }}>
          <option value="1">One</option><option value="2">Two</option>
        </select></label>
        {variants.slice(0, count).map((choice, index) => <fieldset key={index}>
          <legend>Variant {index + 1}</legend>
          <label className="number-label">Variant {index + 1} defence
            <select className="entity-select" value={choice.policy} onChange={event => update(index, { policy: event.target.value as Policy })}>
              {Object.entries(policyNames).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          <label className="number-label">Variant {index + 1} attack
            <select className="entity-select" value={choice.attackStyle} onChange={event => update(index, { attackStyle: event.target.value as AttackStyle })}>
              {Object.entries(attackNames).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
        </fieldset>)}
      </div>
      <div className="tracking-actions">
        <button className="button primary" disabled={pending || !!busy} onClick={() => void run()}>Run paired strategies</button>
        {pending && <><span role="status" className="hint">Simulating strategy variants…</span>
          <button className="button" onClick={cancel}>Cancel strategy run</button></>}
      </div>
      {error?.key === key && <p role="alert" className="alert">{error.message}</p>}
      {data && <>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Paired strategy result table"><table className="report-table" aria-label="Strategy metrics">
          <thead><tr><th>Estimate</th><th>Baseline</th>{data.variants.map((_, index) => <th key={index}>Variant {index + 1}</th>)}</tr></thead>
          <tbody>{renderRows?.map(([label, ...values]) => <tr key={label}><th scope="row">{label}</th>
            {values.map((value, index) => <td key={index}>{value}</td>)}</tr>)}</tbody>
        </table></div>
        {data.variants.map((variant, index) => <div className="strategy-result" key={index}>
          <p>Variant {index + 1} · Attack goals {points(variant.delta.goalRate)} · 95% paired interval {points(variant.delta.interval[0])} to {points(variant.delta.interval[1])}</p>
          <div className="tracking-actions">
            <button className="button compact" disabled={!!busy} onClick={() => {
              preview(data.original, variant.simulation, { original: draft, edited: { ...draft, ...variant.strategy } })
              onReplay()
            }}>Replay variant {index + 1}</button>
            <button className="button compact" onClick={() => apply(variant.strategy)}>Apply variant {index + 1} to edit</button>
          </div>
          <p className="hint">Seed {variant.simulation.model.seed} · {variant.simulation.model.trials} paired trials · Evidence {variant.simulation.model.evidenceId}</p>
        </div>)}
        <p className="hint">Exploratory comparisons. Spread is mean outfield-defender distance from their centroid at the representative trial's final frame.</p>
      </>}
    </div>}
  </section>
}
