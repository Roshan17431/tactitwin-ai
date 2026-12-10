import { Component, lazy, Suspense, useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Box, Grid2X2, Layers2, LoaderCircle, PanelsTopLeft, Route, Waypoints } from 'lucide-react'
import { request } from '../api'
import { useStudio } from '../store'
import type { Analytics, Scenario } from '../types'
import { Pitch } from './Pitch'
import { trackLabels } from './Comparison'

const ThreeReplay = lazy(() => import('./ThreeReplay'))

export type CameraPreset = 'Isometric' | 'Overhead' | 'Broadcast'
export type View = '2D' | '3D'

const webglMessage = 'WebGL is unavailable. 2D playback remains available.'

class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onError() }
  render() { return this.state.failed ? null : this.props.children }
}

export function PitchView({ scenario, view, setView }: { scenario: Scenario; view: View; setView: (view: View) => void }) {
  const [preset, setPreset] = useState<CameraPreset>('Isometric')
  const [failure, setFailure] = useState(false)
  const [control, setControl] = useState(false)
  const [lanes, setLanes] = useState(false)
  const [ghosts, setGhosts] = useState(true)
  const [split, setSplit] = useState(false)
  const [layer, setLayer] = useState<{ forScenario: Scenario; data?: Analytics; error?: string }>()
  const replay = useStudio(state => state.replay)
  const comparisonAvailable = useStudio(state => Boolean(state.runs.original && state.runs.edited))
  const optimized = useStudio(state => Boolean(state.runs.optimized))
  const track = useStudio(state => state.track)
  const setTrack = useStudio(state => state.setTrack)
  const dual = split && replay && comparisonAvailable
  const secondTrack = optimized && track !== 'edited' ? 'optimized' : 'edited'
  const enabled = view === '2D' && !replay && (control || lanes)
  const currentLayer = layer?.forScenario === scenario ? layer : undefined

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const timeout = window.setTimeout(async () => {
      try {
        const data = await request<Analytics>('/analytics', { scenario }, controller.signal)
        if (!controller.signal.aborted) setLayer({ forScenario: scenario, data })
      } catch {
        if (!controller.signal.aborted) setLayer({ forScenario: scenario, error: 'Overlays unavailable. Toggle the layer to retry.' })
      }
    }, 130)
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [enabled, scenario])

  const fallback = useCallback(() => {
    setFailure(true)
    setView('2D')
  }, [setView])

  return <>
    <div className="viewport-bar">
      <div className="segmented" role="group" aria-label="Pitch renderer">
        <button aria-label="2D view" aria-pressed={view === '2D'} onClick={() => setView('2D')}><Layers2 size={13} /> 2D</button>
        <button aria-label="3D view" aria-pressed={view === '3D'} onClick={() => {
          if (view === '3D') return
          const probe = document.createElement('canvas').getContext('webgl2')
          if (!probe) {
            fallback()
            return
          }
          probe.getExtension('WEBGL_lose_context')?.loseContext()
          setFailure(false)
          setView('3D')
        }}><Box size={13} /> 3D</button>
      </div>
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
      {view === '2D' && !dual && <div className="segmented overlay-controls" role="group" aria-label="Tactical overlays">
        <button aria-pressed={control && !replay} disabled={replay} title={replay ? 'Edit setup to show pitch control' : 'Starting pitch control'}
          onClick={() => setControl(!control)}><Grid2X2 size={13} /> Pitch control</button>
        <button aria-pressed={lanes && !replay} disabled={replay} title={replay ? 'Edit setup to show passing risk' : 'Starting passing lanes'}
          onClick={() => setLanes(!lanes)}><Waypoints size={13} /> Pass risk</button>
        <button aria-pressed={comparisonAvailable && ghosts} disabled={!comparisonAvailable} onClick={() => setGhosts(!ghosts)}><Route size={13} /> Ghost paths</button>
      </div>}
      {failure && <span className="hint" role="status">{webglMessage}</span>}
    </div>
    <div className="pitch-stage">
      {view === '3D' ? <SceneBoundary onError={fallback}>
        <Suspense fallback={<div className="three-stage scene-loading" role="status"><LoaderCircle className="spinner" size={16} /> Loading 3D view…</div>}>
          <ThreeReplay scenario={scenario} preset={preset} onError={fallback} />
        </Suspense>
      </SceneBoundary> : dual ? <div className="split-pitch">
        {(['original', secondTrack] as const).map(key => <figure key={key}>
          <figcaption>{trackLabels[key]}</figcaption>
          <Pitch scenario={scenario} fixedTrack={key} label={`${trackLabels[key]} tactical replay`} />
        </figure>)}
      </div> : <Pitch scenario={scenario} analytics={enabled ? currentLayer?.data : undefined}
        control={control} lanes={lanes} ghosts={ghosts && comparisonAvailable} />}
    </div>
    {view === '2D' && !dual && ((ghosts && comparisonAvailable) || enabled) && <div className="overlay-legend">
      {enabled && currentLayer?.error ? <span role="status">{currentLayer.error}</span> : null}
      {enabled && !currentLayer ? <span role="status">Computing setup overlays…</span> : null}
      {enabled && control && currentLayer?.data && <span>Pitch control <b className="coverage-swatch" /> Attack ↔ Defence</span>}
      {enabled && lanes && currentLayer?.data && <span>Pass risk <b className="risk-swatch" /> Lower ↔ Higher</span>}
      {ghosts && comparisonAvailable && <span className="ghost-legend">
        Selected path <i className="original-path" /> Original <i className="edited-path" /> Edited
        {optimized && <><i className="optimized-path" /> Optimized</>}
      </span>}
    </div>}
  </>
}
