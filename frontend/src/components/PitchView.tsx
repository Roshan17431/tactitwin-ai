import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Box, Crosshair, Grid2X2, Layers2, LoaderCircle, Radar, PanelsTopLeft, Route, ShieldAlert, Waypoints } from 'lucide-react'
import { request } from '../api'
import { useStudio } from '../store'
import type { Analytics, Frame, Scenario, Track } from '../types'
import { Pitch } from './Pitch'
import { trackLabels } from './Comparison'
import type { OverlayLayers } from './Overlays'

const ThreeReplay = lazy(() => import('./ThreeReplay'))

export type CameraPreset = 'Isometric' | 'Overhead' | 'Broadcast'
export type View = '2D' | '3D'
type SnapshotSource = { scenario: Scenario; frame?: Frame; includeThreat?: boolean }

export const webglMessage = 'WebGL is unavailable. 2D playback remains available.'
const layerButtons = [
  { key: 'control', title: 'Pitch control', icon: Grid2X2 },
  { key: 'lanes', title: 'Pass risk', icon: Waypoints },
  { key: 'gaps', title: 'Defensive gaps', icon: ShieldAlert },
  { key: 'shot', title: 'Shot opening', icon: Crosshair },
  { key: 'threat', title: 'Threat proxy', icon: Radar },
] as const

export class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onError() }
  render() { return this.state.failed ? null : this.props.children }
}

export function canRender3D() {
  const probe = document.createElement('canvas').getContext('webgl2')
  if (!probe) return false
  probe.getExtension('WEBGL_lose_context')?.loseContext()
  return true
}

function snapshotAt(frames: Frame[] | undefined, time: number) {
  if (!frames) return undefined
  for (let index = frames.length - 1; index >= 0; index -= 1) {
    if (frames[index].t <= time) return frames[index]
  }
  return frames[0]
}

function useAnalytics(sources: SnapshotSource[]) {
  const [layer, setLayer] = useState<{ sources: SnapshotSource[]; data?: Analytics[]; error?: string }>()
  useEffect(() => {
    if (!sources.length) return
    const controller = new AbortController()
    const timeout = window.setTimeout(async () => {
      try {
        const data = await Promise.all(sources.map(source => request<Analytics>('/analytics', source, controller.signal)))
        if (!controller.signal.aborted) setLayer({ sources, data })
      } catch {
        if (!controller.signal.aborted) setLayer({ sources, error: 'Overlays unavailable. Toggle the layer to retry.' })
      }
    }, 125)
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [sources])
  return layer?.sources === sources ? layer : undefined
}

export function PitchView({ scenario, view, setView, active, heading }: { heading: ReactNode; scenario: Scenario; view: View; setView: (view: View) => void; active: boolean }) {
  const [preset, setPreset] = useState<CameraPreset>('Isometric')
  const [failure, setFailure] = useState(false)
  const [layers, setLayers] = useState<OverlayLayers>({ control: false, lanes: false, gaps: false, shot: false, threat: false })
  const [opacity, setOpacity] = useState(.75)
  const [ghosts, setGhosts] = useState(true)
  const [split, setSplit] = useState(false)
  const replay = useStudio(state => state.replay)
  const time = useStudio(state => state.playing ? null : state.time)
  const runs = useStudio(state => state.runs)
  const original = useStudio(state => state.baseline)
  const pair = useStudio(state => state.pair)
  const recommended = useStudio(state => state.optimization?.recommended)
  const comparisonAvailable = Boolean(runs.original && runs.edited)
  const optimized = Boolean(runs.optimized)
  const track = useStudio(state => state.track)
  const setTrack = useStudio(state => state.setTrack)
  const dual = view === '2D' && split && replay && comparisonAvailable
  const secondTrack = optimized && track !== 'edited' ? 'optimized' : 'edited'
  const requested = active && view === '2D' && Object.values(layers).some(Boolean)
  const setups = useMemo<Record<Track, Scenario>>(() => ({
    original: (!optimized ? pair?.original : undefined) ?? original ?? scenario,
    edited: (!optimized ? pair?.edited : undefined) ?? scenario,
    optimized: recommended ?? scenario,
  }), [optimized, pair, original, scenario, recommended])
  const visibleSetup = replay ? setups[track] : scenario
  const sources = useMemo(() => {
    if (!requested || time === null) return []
    const tracks = dual ? ['original', secondTrack] as const : [replay ? track : 'edited'] as const
    return tracks.map(key => ({
      scenario: replay ? setups[key] : scenario,
      ...(layers.threat ? { includeThreat: true } : {}),
      frame: replay ? snapshotAt(runs[key]?.trace.frames, time) : undefined,
    }))
  }, [requested, time, scenario, setups, dual, secondTrack, replay, track, runs, layers.threat])
  const analysis = useAnalytics(sources)

  const fallback = useCallback(() => {
    setFailure(true)
    setView('2D')
  }, [setView])

  function toggleLayer(key: keyof OverlayLayers) {
    setLayers(previous => ({ ...previous, [key]: !previous[key],
      ...(key === 'control' && !previous.control ? { threat: false } : {}),
      ...(key === 'threat' && !previous.threat ? { control: false } : {}),
    }))
  }

  return <>
    <div className="pitch-toolbar">
      {heading}
      <div className="segmented" role="group" aria-label="Pitch renderer">
        <button aria-label="2D view" aria-pressed={view === '2D'} onClick={() => setView('2D')}><Layers2 size={13} /> 2D</button>
        <button aria-label="3D view" aria-pressed={view === '3D'} onClick={() => {
          if (view === '3D') return
          if (!canRender3D()) {
            fallback()
            return
          }
          setFailure(false)
          setView('3D')
        }}><Box size={13} /> 3D</button>
      </div>
    </div>
    <div className="viewport-bar">
      {view === '2D' && comparisonAvailable && <div className="segmented">
        <button aria-pressed={dual} onClick={() => {
          setSplit(!dual)
          if (!dual && !replay) setTrack(secondTrack)
        }}><PanelsTopLeft size={13} /> Side by side</button>
      </div>}
      {view === '3D' && <div className="segmented" role="group" aria-label="Camera presets">
        {(['Isometric', 'Overhead', 'Broadcast'] as const).map(camera => <button type="button" key={camera}
          aria-label={`${camera} camera`} aria-pressed={preset === camera} onClick={() => setPreset(camera)}>{camera}</button>)}
      </div>}
      {failure && <span className="hint" role="status">{webglMessage}</span>}
    </div>
    <div className="pitch-stage">
      {view === '3D' ? active && <SceneBoundary onError={fallback}>
        <Suspense fallback={<div className="three-stage scene-loading" role="status"><LoaderCircle className="spinner" size={16} /> Loading 3D view…</div>}>
          <ThreeReplay scenario={visibleSetup} preset={preset} onError={fallback} />
        </Suspense>
      </SceneBoundary> : dual ? <div className="split-pitch">
        {(['original', secondTrack] as const).map((key, index) => {
          const data = analysis?.data?.[index]
          return <figure key={key}>
            <figcaption><strong>{trackLabels[key]}</strong><span>Trial {runs[key]?.trace.trial}{data ? ` · ${data.frameTime?.toFixed(1) ?? '0.0'} s` : ''}</span></figcaption>
            <Pitch scenario={setups[key]} fixedTrack={key} label={`${trackLabels[key]} tactical replay`}
              analytics={data} layers={layers} opacity={opacity} />
          </figure>
        })}
      </div> : <Pitch scenario={visibleSetup} analytics={analysis?.data?.[0]} layers={layers} opacity={opacity} ghosts={ghosts && comparisonAvailable} />}
    </div>
      {view === '2D' && <div className="segmented overlay-controls" role="group" aria-label="Tactical overlays">
        <span className="layer-label"><Layers2 size={14} /> Pitch layers</span>
        {layerButtons.map(({ key, title, icon: Icon }) => <button key={key} aria-pressed={layers[key]}
          onClick={() => toggleLayer(key)}><Icon size={13} /> {title}</button>)}
        {!dual && <button aria-pressed={comparisonAvailable && ghosts} disabled={!comparisonAvailable} onClick={() => setGhosts(!ghosts)}>
          <Route size={13} /> Ghost paths
        </button>}
      </div>}
    {view === '2D' && (requested || (!dual && ghosts && comparisonAvailable)) && <div className="overlay-legend">
      {requested && <span>{time === null ? 'Pause to inspect overlays' : replay ? 'Replay frame' : 'Setup'} · Heuristic</span>}
      {requested && time !== null && analysis?.error && <span role="status">{analysis.error}</span>}
      {requested && time !== null && !analysis && <span role="status">Computing overlays…</span>}
      {requested && <label className="overlay-opacity">Opacity <input type="range" aria-label="Overlay opacity" min="0.15" max="1" step="0.05"
        value={opacity} onChange={event => setOpacity(event.currentTarget.valueAsNumber)} /></label>}
      {requested && layers.control && <span>Pitch control · Smoothed grid <b className="coverage-swatch" /> Attack ↔ Even ↔ Defence · Estimated first arrival</span>}
      {requested && layers.threat && <span>Threat proxy · Smoothed grid <b className="threat-swatch" /> 0 low ↔ 1 high · Goal proximity, control and pass access</span>}
      {requested && layers.lanes && <span>Pass risk <b className="risk-swatch" /> Lower ↔ Higher · Dots mark interception points</span>}
      {requested && layers.gaps && <span>Amber · Attacker-controlled space near goal (m²)</span>}
      {requested && layers.shot && analysis?.data?.map((data, index) => data.shot && <span key={index}>
        {dual ? trackLabels[index === 0 ? 'original' : secondTrack] + ' · ' : ''}Shot proxy {data.shot.proxy.toFixed(2)} · {data.shot.distance.toFixed(1)} m · {data.shot.openingDegrees.toFixed(1)}°
      </span>)}
      {!dual && ghosts && comparisonAvailable && <span className="ghost-legend">
        Selected path <i className="original-path" /> Original <i className="edited-path" /> Edited
        {optimized && <><i className="optimized-path" /> Optimized</>}
      </span>}
    </div>}
  </>
}
