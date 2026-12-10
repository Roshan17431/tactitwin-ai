import { useId } from 'react'
import { CircleHelp, Crosshair, Gauge, Move, Settings2 } from 'lucide-react'
import { rate } from '../format'
import { formationNames } from '../formations'
import { clamp, useStudio } from '../store'
import { attackNames, policyNames } from '../saved'
import { SavedSetup } from './SavedSetup'
import type { AttackStyle, Formation, Policy, Scenario } from '../types'

function NumberField({ label, value, low, high, step = 1, update }: {
  label: string; value: number; low: number; high: number; step?: number; update: (value: number) => void
}) {
  return <label className="number-label">{label}
    <input key={value} inputMode={step === 1 ? 'numeric' : 'decimal'} type="number" defaultValue={value}
      min={low} max={high} step={step}
      onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }}
      onBlur={event => {
        const raw = event.currentTarget.valueAsNumber
        const clean = Number.isFinite(raw) ? clamp(Math.round(raw / step) * step, low, high) : value
        const normalized = Number(clean.toFixed(6))
        event.currentTarget.value = String(normalized)
        if (normalized !== value) update(normalized)
      }} />
  </label>
}

export function Inspector({ scenario, onEdit }: { scenario: Scenario; onEdit: () => void }) {
  const selectId = useId()
  const selected = useStudio(state => state.selected)
  const select = useStudio(state => state.select)
  const move = useStudio(state => state.move)
  const settings = useStudio(state => state.settings)
  const setSettings = useStudio(state => state.setSettings)
  const applyStrategy = useStudio(state => state.applyStrategy)
  const setPolicy = useStudio(state => state.setPolicy)
  const setFormation = useStudio(state => state.setFormation)
  const maxDefenders = useStudio(state => state.maxDefenders)
  const setMaxDefenders = useStudio(state => state.setMaxDefenders)
  const replay = useStudio(state => state.replay)
  const player = scenario.players.find(person => person.id === selected)
  const entity = player ?? scenario.ball
  const possession = scenario.players.find(person => person.id === scenario.ball.owner)
  return <div className="inspector">
    <section className="panel inspector-panel" aria-labelledby="selection-title">
      <div className="panel-title"><h2 id="selection-title"><Crosshair size={16} /> Selection</h2></div>
      <label className="sr-only" htmlFor={selectId}>Select player or ball</label>
      <select className="entity-select" id={selectId} value={selected} onChange={event => select(event.target.value)}>
        <optgroup label="Attack">{scenario.players.filter(person => person.team === 'A').map(person =>
          <option key={person.id} value={person.id}>{person.number} · {person.name}</option>)}</optgroup>
        <optgroup label="Defence">{scenario.players.filter(person => person.team === 'B').map(person =>
          <option key={person.id} value={person.id}>{person.number} · {person.name}</option>)}</optgroup>
        <option value="ball">Ball</option>
      </select>
      <div className="entity">
        <span className={`jersey team-${player?.team ?? 'ball'}`}>{player?.number ?? '●'}</span>
        <div><strong>{player?.name ?? 'Ball'}</strong><span>{player ? player.role : possession ? `Held by ${possession.name}` : 'Loose ball'}</span></div>
        {player && <span className="tag">{player.team === 'A' ? 'Attack' : 'Defence'}</span>}
      </div>
      <div className="input-row coordinates">
        <NumberField label="X (m)" value={entity.x} low={0} high={scenario.pitch.length} step={0.1} update={x => move(selected, { x, y: entity.y })} />
        <NumberField label="Y (m)" value={entity.y} low={0} high={scenario.pitch.width} step={0.1} update={y => move(selected, { x: entity.x, y })} />
      </div>
      {replay ? <button className="text-button" onClick={onEdit}><Move size={13} /> Edit setup on pitch</button>
        : <p className="hint inline"><Move size={13} /> Drag a marker or use arrow keys.</p>}
    </section>
    <section className="panel inspector-panel" aria-labelledby="settings-title">
      <div className="panel-title"><h2 id="settings-title"><Settings2 size={16} /> Simulation settings</h2></div>
      <div className="input-row settings-inputs">
        <NumberField label="Seed" value={settings.seed} low={0} high={4294967295} update={seed => setSettings({ seed })} />
        <NumberField label="Trials" value={settings.trials} low={1} high={1000} update={trials => setSettings({ trials })} />
        <NumberField label="Horizon (s)" value={settings.horizon} low={2} high={12} step={0.1} update={horizon => setSettings({ horizon })} />
      </div>
      <label className="number-label policy-select">Opponent policy
        <select className="entity-select" value={scenario.policy} onChange={event => setPolicy(event.target.value as Policy)}>
          {(Object.keys(policyNames) as Policy[]).map(policy => <option value={policy} key={policy}>{policyNames[policy]}</option>)}
        </select>
      </label>
      <label className="number-label policy-select">Attacking style
        <select className="entity-select" value={scenario.attackStyle ?? 'standard'}
          onChange={event => applyStrategy({ policy: scenario.policy, attackStyle: event.target.value as AttackStyle })}>
          {Object.entries(attackNames).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
      </label>
      {scenario.formations && <div className="input-row formation-inputs">
        {(['A', 'B'] as const).map(team => <label className="number-label" key={team}>
          {team === 'A' ? 'Attack formation' : 'Defence formation'}
          <select className="entity-select" value={scenario.formations?.[team]} onChange={event => setFormation(team, event.target.value as Formation)}>
            {formationNames.map(formation => <option key={formation}>{formation}</option>)}
          </select>
        </label>)}
      </div>}
      <label className="number-label policy-select">Defenders to optimize
        <select className="entity-select" value={maxDefenders} onChange={event => setMaxDefenders(event.target.value === '2' ? 2 : 1)}>
          <option value={1}>One defender</option>
          <option value={2}>Up to two defenders</option>
        </select>
      </label>
      <SavedSetup key={scenario.id} scenario={scenario} />
    </section>
  </div>
}

export function Results() {
  const run = useStudio(state => state.runs[state.track])
  const metrics = run?.metrics
  return <section className="panel results" aria-labelledby="results-title">
    <div className="panel-title"><h2 id="results-title"><Gauge size={17} /> Simulation results</h2>
      <span className="mini-label">{run ? `${run.model.trials} trials · Seed ${run.model.seed}` : 'Awaiting simulation'}</span>
    </div>
    <div className="metric-grid">
      <div><span>Goal probability</span><strong className="accent" data-testid="goal-rate">{rate(metrics?.goalRate)}</strong>
        <small>{metrics ? `95% interval ${rate(metrics.goalInterval[0])}–${rate(metrics.goalInterval[1])}` : 'Simulated estimate'}</small></div>
      <div><span>Turnover rate</span><strong>{rate(metrics?.turnoverRate)}</strong>
        <small>{metrics ? `${metrics.outcomes.turnover} turnovers` : 'Loss of possession'}</small></div>
      <div><span>Pass completion</span><strong>{rate(metrics?.passCompletion)}</strong>
        <small>{metrics ? `${metrics.completedPasses} / ${metrics.passAttempts} passes` : 'Across all trials'}</small></div>
      <div><span>Shot-quality proxy</span><strong>{metrics?.shotQuality?.toFixed(2) ?? '—'}</strong>
        <small>{metrics ? `${metrics.shots} shots · 0–1 scale` : 'Uncalibrated · 0–1'}</small></div>
    </div>
    <details className="model-details">
      <summary><CircleHelp size={14} /> Model assumptions</summary>
      <ul>{(run?.model.assumptions ?? [
        'Synthetic scenario and uncalibrated movement, passing and shot heuristics.',
        'Seeded rollouts estimate outcomes for this setup. Sampling intervals do not cover model error.',
      ]).map(assumption => <li key={assumption}>{assumption}</li>)}</ul>
    </details>
  </section>
}
