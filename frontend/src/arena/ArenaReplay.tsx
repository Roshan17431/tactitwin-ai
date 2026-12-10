import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Box, Layers2, Pause, Play, RotateCcw } from 'lucide-react'
import { request } from '../api'
import { frameAt } from '../playback'
import { PitchSurface } from '../components/Pitch'
import { canRender3D, SceneBoundary, webglMessage } from '../components/PitchView'
import type { ReplaySource } from '../components/ThreeReplay'
import type { Frame, Scenario } from '../types'
import { entries, entryLabels, place, styleLabels } from './contract'
import type { Entry, Receipt, ReplayBank } from './contract'

const ThreeReplay = lazy(() => import('../components/ThreeReplay'))

export function ArenaReplay({ receipt, scenario }: { receipt: Receipt; scenario: Scenario }) {
  const [style, setStyle] = useState(receipt.manifest.opponents[0].style)
  const [left, setLeft] = useState<Entry>('human')
  const [right, setRight] = useState<Entry>('machine')
  const [focus, setFocus] = useState<'left' | 'right'>('left')
  const [view, setView] = useState<'2D' | '3D'>('2D')
  const [failure, setFailure] = useState(false)
  const [loaded, setLoaded] = useState<{ style: string; data: ReplayBank }>()
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const replay = loaded?.style === style ? loaded.data : undefined
  const duration = replay ? Math.max(...entries.map(entry => replay.traces[entry].frames.at(-1)?.t ?? 0)) : 0
  const byEntry = useMemo(() => Object.fromEntries(entries.map(entry => [entry,
    place(scenario, receipt.evaluation.submissions[entry].moves),
  ])) as Record<Entry, Scenario>, [receipt, scenario])

  useEffect(() => {
    const controller = new AbortController()
    void request<ReplayBank>(`/arena/challenges/${receipt.manifest.id}/replay/${style}`, undefined, controller.signal).then(data => {
      if (!controller.signal.aborted) setLoaded({ style, data })
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Replay is unavailable.')
    })
    return () => controller.abort()
  }, [receipt.manifest.id, style, retry])

  useEffect(() => {
    if (!playing) return
    let last: number | undefined
    let handle: number
    function next(now: number) {
      if (last !== undefined) {
        const elapsed = Math.min(.1, (now - last) / 1000)
        setTime(previous => Math.min(duration, previous + elapsed))
      }
      last = now
      handle = requestAnimationFrame(next)
    }
    handle = requestAnimationFrame(next)
    return () => cancelAnimationFrame(handle)
  }, [playing, duration])

  useEffect(() => {
    if (playing && time >= duration) setPlaying(false)
  }, [playing, time, duration])

  const focused = focus === 'left' ? left : right
  const renderFrame = replay ? frameAt(replay.traces[focused].frames, time) : undefined
  const current = useRef<Frame | undefined>(undefined)
  const listeners = useRef(new Set<() => void>())
  const source = useMemo<ReplaySource>(() => ({
    read: () => current.current,
    subscribe(listener) {
      listeners.current.add(listener)
      return () => { listeners.current.delete(listener) }
    },
  }), [])
  useLayoutEffect(() => {
    current.current = renderFrame
    listeners.current.forEach(listen => listen())
  }, [renderFrame])
  const fallback = useCallback(() => {
    setView('2D')
    setFailure(true)
  }, [])

  return <section className="arena-panel arena-replay" aria-labelledby="arena-replay-title">
    <div className="arena-panel-heading">
      <div><h2 id="arena-replay-title">Attack replay</h2><p>Trial 1 of the chosen style. Both entries use the same test draw and clock.</p></div>
      {replay && <span className="arena-pill arena-number">Seed {replay.seed}</span>}
    </div>
    <div className="arena-replay-options">
      <label>Attack style <select aria-label="Attack style" className="entity-select" value={style} onChange={event => {
        setError('')
        setPlaying(false)
        setTime(0)
        setStyle(event.target.value as typeof style)
      }}>{receipt.manifest.opponents.map(({ style }) => <option value={style} key={style}>{styleLabels[style]}</option>)}</select></label>
      <label>Left entry <select aria-label="Left entry" className="entity-select" value={left} onChange={event => setLeft(event.target.value as Entry)}>
        {entries.filter(entry => entry !== right).map(entry => <option value={entry} key={entry}>{entryLabels[entry]}</option>)}
      </select></label>
      <label>Right entry <select aria-label="Right entry" className="entity-select" value={right} onChange={event => setRight(event.target.value as Entry)}>
        {entries.filter(entry => entry !== left).map(entry => <option value={entry} key={entry}>{entryLabels[entry]}</option>)}
      </select></label>
      <div className="arena-inline">
        <button className="button compact" aria-pressed={view === '2D'} onClick={() => setView('2D')}><Layers2 size={14} />2D</button>
        <button className="button compact" aria-pressed={view === '3D'} onClick={() => {
          if (view === '3D') return
          if (!canRender3D()) return fallback()
          setFailure(false)
          setView('3D')
        }}><Box size={14} />3D</button>
      </div>
    </div>
    {failure && <p className="arena-hint" role="status">{webglMessage}</p>}
    {error ? <div className="arena-error" role="alert">{error} <button className="button compact" onClick={() => { setError(''); setRetry(n => n + 1) }}>Retry replay</button></div>
      : !replay ? <p className="arena-hint" role="status">Loading the paired replay…</p>
        : <>
          {view === '2D' ? <div className="arena-replay-grid">
            {([left, right] as const).map(entry => <figure key={entry}>
              <figcaption>{entryLabels[entry]} <span>{replay.traces[entry].outcome}</span></figcaption>
              <PitchSurface scenario={byEntry[entry]} sourceFrame={frameAt(replay.traces[entry].frames, time)} readOnly label={entryLabels[entry] + ' Arena replay'} />
            </figure>)}
          </div> : <div className="arena-three">
            <div className="arena-inline">
              <button className="button compact" aria-pressed={focus === 'left'} onClick={() => setFocus('left')}>View {entryLabels[left]}</button>
              <button className="button compact" aria-pressed={focus === 'right'} onClick={() => setFocus('right')}>View {entryLabels[right]}</button>
            </div>
            <SceneBoundary onError={fallback}><Suspense fallback={<p className="arena-hint">Loading 3D…</p>}>
              <ThreeReplay scenario={byEntry[focused]} preset="Broadcast" onError={fallback} source={source} />
            </Suspense></SceneBoundary>
          </div>}
          <div className="arena-clock">
            <button className="button compact" aria-label={playing ? 'Pause Arena replay' : 'Play Arena replay'} disabled={!duration} onClick={() => {
              if (time >= duration) setTime(0)
              setPlaying(!playing)
            }}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
            <button className="button compact" aria-label="Restart Arena replay" onClick={() => { setPlaying(false); setTime(0) }}><RotateCcw size={16} /></button>
            <input type="range" aria-label="Arena replay time" min={0} max={duration || 0.1} step={0.01} value={time}
              onChange={event => { setPlaying(false); setTime(event.currentTarget.valueAsNumber) }} />
            <span className="arena-number">{time.toFixed(1)} / {duration.toFixed(1)} s</span>
          </div>
        </>}
  </section>
}
