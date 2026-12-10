import { FastForward, Pause, Play, RotateCcw } from 'lucide-react'
import { useStudio } from '../store'
import type { EventKind, Scenario } from '../types'

export const eventLabels: Record<EventKind, string> = {
  pass: 'Pass', receive: 'Reception', shot: 'Shot', interception: 'Interception',
  tackle: 'Tackle', save: 'Save', wide: 'Ball out', goal: 'Goal', timeout: 'Time limit', recovery: 'Recovery',
}

export function ReplayControls() {
  const duration = useStudio(state => state.duration)
  const time = useStudio(state => state.time)
  const speed = useStudio(state => state.speed)
  const playing = useStudio(state => state.playing)
  const toggle = useStudio(state => state.toggle)
  const seek = useStudio(state => state.seek)
  const setSpeed = useStudio(state => state.setSpeed)
  return <div className="replay-controls">
    <button className="button play-button square" aria-label={playing ? 'Pause replay' : 'Play replay'} disabled={!duration} onClick={toggle}>
      {playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
    </button>
    <button className="button square" aria-label="Restart replay" disabled={!duration} onClick={() => seek(0)}><RotateCcw size={15} /></button>
    <span className="clock">{time.toFixed(1)}s</span>
    <input type="range" aria-label="Replay time" min="0" max={duration || 1} step=".001" value={time}
      disabled={!duration} onChange={event => seek(event.currentTarget.valueAsNumber)} />
    <span className="clock duration">{duration.toFixed(1)}s</span>
    <label className="speed"><FastForward size={14} /><select aria-label="Playback speed" value={speed} onChange={event => setSpeed(Number(event.target.value))}>
      <option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option>
    </select></label>
  </div>
}

export function EventLog({ scenario }: { scenario?: Scenario }) {
  const trace = useStudio(state => state.runs[state.track]?.trace)
  const seek = useStudio(state => state.seek)
  const name = (id: string | null) => scenario?.players.find(player => player.id === id)?.name
  return <section className="panel event-panel" aria-labelledby="events-title">
    <div className="panel-title"><h2 id="events-title">Replay events</h2>{trace && <span className="mini-label">Trial {trace.trial} · One possible outcome</span>}</div>
    {trace ? <ol className="event-list">{trace.events.map((event, index) => <li key={index}>
      <button onClick={() => seek(event.t)}>
        <span className="event-time">{event.t.toFixed(1)}s</span>
        <strong>{eventLabels[event.kind]}</strong>
        <span>{[name(event.player), name(event.target)].filter(Boolean).join(' → ') || '—'}</span>
      </button>
    </li>)}</ol> : <p className="hint empty-events">Run a simulation to inspect passes, shots and defensive actions.</p>}
  </section>
}
