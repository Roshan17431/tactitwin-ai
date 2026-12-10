import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Activity, ArrowRight, ChevronDown, CircleAlert, ClipboardList, LoaderCircle, LocateFixed, Maximize, Play, RotateCcw, Route, ScanSearch, Split, Swords } from 'lucide-react'
import { request } from './api'
import { useStudio } from './store'
import { PlaybackClock } from './playback'
import { PitchView } from './components/PitchView'
import type { View } from './components/PitchView'
import { Inspector, Results } from './components/Inspector'
import { AssistantPanel } from './components/AssistantPanel'
import { BranchExplorer } from './components/BranchExplorer'
import { CoachingReport } from './components/CoachingReport'
import { StrategyLab } from './components/StrategyLab'
import { TrackingPanel } from './components/TrackingPanel'
import { CoachPanel } from './components/CoachPanel'
import { ComparisonResults, ReplayTracks, RunOverview } from './components/Comparison'
import { EventLog, ReplayControls } from './components/Replay'
import type { Scenario, TrackingClip } from './types'

const Arena = lazy(() => import('./arena/Arena').then(module => ({ default: module.Arena })))
const RobustPanel = lazy(() => import('./components/RobustPanel').then(module => ({ default: module.RobustPanel })))
const TrainingStudio = lazy(() => import('./components/TrainingStudio').then(module => ({ default: module.TrainingStudio })))
const ModelCard = lazy(() => import('./components/ModelCard').then(module => ({ default: module.ModelCard })))
const ThreatPanel = lazy(() => import('./components/ThreatPanel').then(module => ({ default: module.ThreatPanel })))
const VideoDesk = lazy(() => import('./components/VideoDesk').then(module => ({ default: module.VideoDesk })))

export default function App() {
  const [arena, setArena] = useState(() => window.location.hash === '#arena')
  const [arenaVisited, setArenaVisited] = useState(arena)
  useEffect(() => {
    function navigate() {
      const next = window.location.hash === '#arena'
      setArena(next)
      if (next) {
        setArenaVisited(true)
        const studio = useStudio.getState()
        if (studio.playing) studio.toggle()
        window.scrollTo(0, 0)
      }
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  const [judge, setJudge] = useState(false)
  const [report, setReport] = useState(false)
  const [view, setView] = useState<View>('2D')
  const [sourceClips, setSourceClips] = useState<Record<string, TrackingClip>>({})
  const [scenarios, setScenarios] = useState<Scenario[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const load = useStudio(state => state.load)
  const draft = useStudio(state => state.draft)
  const busy = useStudio(state => state.busy)
  const dirty = useStudio(state => state.dirty)
  const error = useStudio(state => state.error)
  const simulate = useStudio(state => state.simulate)
  const compare = useStudio(state => state.compare)
  const optimize = useStudio(state => state.optimize)
  const cancel = useStudio(state => state.cancel)
  const hasComparison = useStudio(state => Boolean(state.comparison || state.optimization))
  const reset = useStudio(state => state.reset)
  const replay = useStudio(state => state.replay)
  const edit = useStudio(state => state.edit)
  const loadScenarios = useCallback(async () => {
    setLoadError(null)
    try {
      const fixtures = await request<Scenario[]>('/scenarios')
      const first = fixtures.find(scenario => scenario.id === 'defensive-gap') ?? fixtures[0]
      if (!first) throw new Error('No local scenarios found.')
      setScenarios(fixtures)
      load(first)
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : 'Could not load local scenarios.')
    }
  }, [load])

  useEffect(() => { void loadScenarios() }, [loadScenarios])

  function chooseFixture(id: string) {
    const fixture = scenarios.find(item => item.id === id)
    if (fixture) {
      load(fixture)
      setView('2D')
    }
  }

  function initialize(scenario: Scenario, clip: TrackingClip) {
    setSourceClips(current => Object.fromEntries([...Object.entries(current).filter(([id]) => id !== scenario.id).slice(-7), [scenario.id, clip]]))
    setScenarios(current => [...current.filter(item => item.id !== scenario.id && !item.tracking), ...current.filter(item => item.id !== scenario.id && item.tracking).slice(-7), scenario])
    load(scenario)
    setView('2D')
  }

  return <>
    <PlaybackClock />
    <header className="app-header">
      <div className="header-inner">
        <div className="brand"><span className="brand-mark"><LocateFixed size={22} strokeWidth={2.2} /></span>
          <span>TactiTwin<span className="brand-ai"> AI</span></span></div>
        <div className="header-actions"><span className="header-status"><span className={`status-dot ${draft && !error ? 'online' : ''}`} />
          {error ? 'Engine request failed' : draft ? 'Local engine ready' : loadError ? 'Engine unavailable' : 'Connecting…'}
        </span>
          <a className="button compact arena-entry" href={arena ? '#studio' : '#arena'}>
            <Swords size={15} /> {arena ? 'Tactical Sandbox' : 'Challenge Arena'}
          </a>
          {!arena && <button className="button compact judge-button" aria-pressed={judge} onClick={() => setJudge(!judge)}><Maximize size={14} /> Judge mode</button>}
        </div>
      </div>
    </header>
    <main hidden={arena} className={`workspace ${judge ? 'judge-mode' : ''}`}>
      <div className="workspace-intro">
        <div><h1>Tactical Sandbox</h1><p>Test how positioning changes the next phase of play.</p></div>
        <div className="actions">
          <button className="button" disabled={!draft} onClick={reset}><RotateCcw size={15} /> Reset setup</button>
          <button className="button" disabled={!draft || !!busy} onClick={() => void simulate()}><Play size={15} /> Run simulation</button>
          <button className="button" disabled={!draft || !!busy} onClick={() => void compare()}><Split size={15} /> Compare setups</button>
          {hasComparison && <button className="button" onClick={() => setReport(true)}><ClipboardList size={15} /> Coaching report</button>}
          <button className="button primary" disabled={!draft || !!busy} onClick={() => void optimize()}><ScanSearch size={16} /> Optimize defence</button>
        </div>
      </div>
      {busy && <div className="busy-banner" role="status"><LoaderCircle size={15} className="spinner" />{busy}
        <button className="button compact" onClick={cancel}>Cancel run</button>
      </div>}
      {(loadError || error) && <div className="alert" role="alert"><CircleAlert size={17} />
        <span>{loadError ?? error}</span>
        {loadError && <button className="button" onClick={() => void loadScenarios()}>Retry connection</button>}
      </div>}
      {judge && draft && <nav className="panel judge-scenarios" aria-label="Demo scenarios">
        <a className="button compact" href="#video-title">Video Desk</a>
        <a className="button compact" href="#tracking-title">Match library</a>
        <a className="button compact" href="#threat-title">Threat</a>
        <a className="button compact" href="#robust-title">Robust defence</a>
        <a className="button compact" href="#model-card-title">Model card</a>
        <a className="button compact" href="#drill-title">Training</a>
        <button className="button compact" onClick={() => chooseFixture('full-pitch-channel')}>Load 11v11 demo</button>
        <button className="button compact" onClick={() => chooseFixture('defensive-gap')}>Load 5v5 fallback</button>
      </nav>}
      {draft && <>
        <TrackingPanel onInitialize={initialize} />
        <Suspense fallback={null}><VideoDesk onInitialize={initialize} /></Suspense>
      </>}
      {draft ? <div className="dashboard">
        <div className="main-column">
          <section className="panel pitch-panel" aria-labelledby="pitch-title">
            <div className="pitch-toolbar">
              <div className="pitch-heading">
                <Route size={19} className="pitch-icon" />
                <div><h2 id="pitch-title">Scenario</h2>
                  <label className="scenario-select"><span className="sr-only">Scenario</span>
                    <select value={draft.id} onChange={event => chooseFixture(event.target.value)}>{scenarios.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
                    <ChevronDown size={14} aria-hidden="true" />
                  </label>
                </div>
              </div>
              <div className="pitch-toolbar-right">
                {replay && <button className="button compact" onClick={() => { edit(); setView('2D') }}>Edit setup</button>}
                <span className={`tag ${dirty ? 'edited' : ''}`}>{dirty ? 'Edited setup' : 'Original setup'}</span>
              </div>
            </div>
            <PitchView scenario={draft} view={view} setView={setView} />
            <div className="pitch-caption">
              <span className="legend"><i className="attack-dot" /> Attack</span>
              <span className="legend"><i className="defence-dot" /> Defence</span>
              <span className="legend attack-direction">Attack direction <ArrowRight size={14} style={{ transform: draft.direction === -1 ? 'rotate(180deg)' : undefined }} /></span>
              <span className="pitch-size">{draft.pitch.length} × {draft.pitch.width} m</span>
            </div>
            <ReplayTracks />
            <ReplayControls />
          </section>
          {hasComparison ? <ComparisonResults /> : <Results />}
          <Suspense fallback={null}><ThreatPanel clip={sourceClips[draft.id]} /></Suspense>
          <StrategyLab />
          <Suspense fallback={null}><RobustPanel /></Suspense>
          <BranchExplorer />
          <AssistantPanel clip={sourceClips[draft.id]} />
          <Suspense fallback={null}><ModelCard /><TrainingStudio /></Suspense>
          <CoachPanel onFocus={() => setView('2D')} />
          <EventLog scenario={draft} />
        </div>
        <aside className="side-column">
          <section className="panel scenario-panel"><div className="panel-title"><h2><Activity size={16} /> Match context</h2>
            <span className="tag">{draft.tracking ? 'Simulated continuation' : 'Synthetic'}</span></div>
            <p>{draft.description}</p>
            {draft.tracking && <p>{draft.tracking.kind === 'observed' ? 'Observed source' : 'Synthetic source'} · {draft.tracking.source} · {draft.tracking.license}</p>}
          </section>
          <RunOverview />
          <Inspector scenario={draft} onEdit={() => { edit(); setView('2D') }} />
        </aside>
      </div> : !loadError && <p className="loading" role="status"><LoaderCircle size={17} className="spinner" /> Loading local scenarios…</p>}
      <footer className="workspace-footer">TactiTwin AI <span>·</span> Uncalibrated simulation model</footer>
    </main>
    {arenaVisited && <div hidden={!arena}>
      <Suspense fallback={<p className="loading" role="status">Loading Tactical Challenge Arena…</p>}>
        <Arena active={arena} fixture={scenarios.find(item => item.id === 'defensive-gap')} openFallback={() => {
          chooseFixture('full-pitch-channel')
          setJudge(true)
          window.location.hash = 'studio'
        }} />
      </Suspense>
    </div>}
    {!arena && report && hasComparison && <CoachingReport onClose={() => setReport(false)} />}
  </>
}
