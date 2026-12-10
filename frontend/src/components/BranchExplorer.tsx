import { useEffect, useState } from 'react'
import { GitFork, Play, Pause } from 'lucide-react'
import { rate } from '../format'
import { frameAt } from '../playback'
import { useStudio } from '../store'
import type { Outcome, RepresentativePair, SetupPair } from '../types'
import { Pitch } from './Pitch'
import { eventLabels } from './Replay'

const outcomes: Outcome[] = ['goal', 'turnover', 'timeout']

function BranchReplay({ pair, example }: { pair: SetupPair; example: RepresentativePair }) {
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const duration = Math.max(example.original.frames.at(-1)?.t ?? 0, example.edited.frames.at(-1)?.t ?? 0)
  useEffect(() => {
    if (!playing) return
    let previous = performance.now()
    let handle: number
    function tick(now: number) {
      const elapsed = Math.min(.1, (now - previous) / 1000)
      previous = now
      setTime(value => Math.min(duration, value + elapsed))
      handle = requestAnimationFrame(tick)
    }
    handle = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(handle)
  }, [playing, duration])
  useEffect(() => {
    if (time >= duration) setPlaying(false)
  }, [time, duration])
  return <>
    <div className="split-pitch branch-pitches">
      {(['original', 'edited'] as const).map((side, index) => {
        const trace = example[side]
        const frame = frameAt(trace.frames, time)
        const label = index === 0 ? 'Reference path' : 'Variant path'
        return <figure key={side}><figcaption>{label} · {trace.outcome}</figcaption>
          <Pitch scenario={pair[side]} sourceFrame={frame} label={label} />
        </figure>
      })}
    </div>
    <div className="tracking-timeline">
      <button className="button compact" disabled={duration === 0} onClick={() => {
        if (time >= duration) setTime(0)
        setPlaying(!playing)
      }}>{playing ? <Pause size={13} /> : <Play size={13} />}{playing ? 'Pause paths' : 'Play paths'}</button>
      <input type="range" aria-label="Paired path time" min="0" max={duration || 1} step=".001" value={time} disabled={!duration}
        onChange={event => { setPlaying(false); setTime(event.currentTarget.valueAsNumber) }} />
      <output>{time.toFixed(2)} / {duration.toFixed(2)} s</output>
    </div>
    <div className="branch-events">
      {(['original', 'edited'] as const).map(side => <div key={side}>
        <strong>{side === 'original' ? 'Reference events' : 'Variant events'}</strong>
        <ol>{example[side].events.map((event, index) => <li key={index}>
          <button className="button compact" onClick={() => { setPlaying(false); setTime(event.t) }}>
            {event.t.toFixed(1)} s · {eventLabels[event.kind]} {event.player ?? ''}{event.target && ` → ${event.target}`}
          </button>
        </li>)}</ol>
      </div>)}
    </div>
  </>
}

export function BranchExplorer() {
  const pair = useStudio(state => state.pair)
  const analysis = useStudio(state => state.branches)
  const run = useStudio(state => state.exploreBranches)
  const cancel = useStudio(state => state.cancel)
  const busy = useStudio(state => state.busy)
  const [open, setOpen] = useState(false)
  const [selection, setSelection] = useState(0)
  const example = analysis?.representatives[selection] ?? analysis?.representatives[0]

  return <section className="panel tracking-panel" aria-labelledby="branches-title">
    <div className="panel-title desk-heading"><div><h2 id="branches-title"><GitFork size={16} /> Attack paths</h2><p className="desk-purpose">See how often the simulated attack followed each path, then replay a representative trial.</p></div>
      <button className="button compact" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide paths' : 'Explore paths'}</button>
    </div>
    {open && <div className="tracking-content">
      <p className="hint">Explore simulated paths from a paired comparison, strategy replay, profile test or validated recommendation.</p>
      <div className="tracking-actions">
        <button className="button primary" disabled={!pair || !!busy} onClick={() => { setSelection(0); void run() }}>Group paired trials</button>
        {busy?.startsWith('Grouping') && <button className="button" onClick={cancel}>Cancel path analysis</button>}
      </div>
      {analysis && pair && <>
        <p className="hint">{analysis.edited.model.trials} paired simulations · Seed {analysis.edited.model.seed} · Evidence {analysis.edited.model.evidenceId}</p>
        <div className="branch-card-grid">
          {analysis.edited.groups.map(group => {
            const index = analysis.representatives.findIndex(value => value.group === group.id)
            return <div key={group.id} className="branch-card">
              <strong>{group.outcome} · {group.action}</strong>
              <span>{group.count} / {analysis.edited.model.trials} · {rate(group.count / analysis.edited.model.trials)}</span>
              <small>95% interval {rate(group.interval[0])}–{rate(group.interval[1])}</small>
              {index >= 0 && <button className="button compact" aria-pressed={example?.group === group.id} onClick={() => setSelection(index)}>
                Replay trial {analysis.representatives[index].edited.trial}
              </button>}
            </div>
          })}
        </div>
        <div className="table-scroll">
          <table className="compare-table" aria-label="Paired outcomes transition counts">
            <thead><tr><th>Reference → Variant</th>{outcomes.map(outcome => <th key={outcome}>{outcome}</th>)}</tr></thead>
            <tbody>{outcomes.map(a => <tr key={a}><th scope="row">{a}</th>
              {outcomes.map(b => <td key={b}>{analysis.transitions[a][b]}</td>)}</tr>)}</tbody>
          </table>
        </div>
        {example && <BranchReplay key={`${analysis.edited.model.evidenceId}-${example.group}`} pair={pair} example={example} />}
        <p className="hint">{analysis.selectionRule} Counts are empirical frequencies under the simulation model.</p>
      </>}
    </div>}
  </section>
}
