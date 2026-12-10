import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Activity, ArrowRight, ChevronDown, CircleAlert, ClipboardList, LoaderCircle, ChevronRight, Layers3, PanelLeft, Timer, Hash, Maximize, Play, RotateCcw, Route, ScanSearch, Split } from 'lucide-react'
import { request } from './api'
import { hasFullLineup } from './formations'
import { useStudio } from './store'
import { PlaybackClock } from './playback'
import { PitchView } from './components/PitchView'
import type { View } from './components/PitchView'
import { WorkspaceNav } from './components/WorkspaceNav'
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
  const settings = useStudio(state => state.settings)
  const busy = useStudio(state => state.busy)
  const dirty = useStudio(state => state.dirty)
  const hasRun = useStudio(state => !!state.runs.edited)
  const error = useStudio(state => state.error)
  const simulate = useStudio(state => state.simulate)
  const compare = useStudio(state => state.compare)
  const optimize = useStudio(state => state.optimize)
  const cancel = useStudio(state => state.cancel)
  const hasComparison = useStudio(state => Boolean(state.comparison || state.optimization))
  const reset = useStudio(state => state.reset)
  const replay = useStudio(state => state.replay)
  const edit = useStudio(state => state.edit)
  const primaryAction = hasComparison ? 'optimize' : dirty ? 'compare' : 'simulate'
  const loadScenarios = useCallback(async () => {
    setLoadError(null)
    try {
      const fixtures = (await request<Scenario[]>('/scenarios')).filter(scenario => hasFullLineup(scenario.players))
      const first = fixtures.find(scenario => scenario.id === 'full-pitch-channel') ?? fixtures[0]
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
    showPitch()
  }

  function showPitch() {
    document.getElementById('pitch-title')?.scrollIntoView({ block: 'start' })
  }

  return <>
    <PlaybackClock />
    <WorkspaceNav arena={arena} ready={!!draft} results={hasComparison} />
    <header className="app-header">
      <div className="header-inner">
        <div className="breadcrumb"><PanelLeft size={16} /><span>Workspace</span><ChevronRight size={13} /><strong>{arena ? 'Challenge Arena' : 'Tactical Sandbox'}</strong></div>
        <div className="header-actions"><span className="header-status"><span className={`status-dot ${draft && !error ? 'online' : ''}`} />
          {error ? 'Engine request failed' : draft ? 'Local engine ready' : loadError ? 'Engine unavailable' : 'Connecting…'}
        </span>
          {!arena && <button className="button compact judge-button" title="Focus on the pitch and show shortcuts to the demo tools" aria-pressed={judge} onClick={() => setJudge(!judge)}><Maximize size={14} /> Judge mode</button>}
        </div>
      </div>
    </header>
    <main hidden={arena} id="studio" className={`workspace ${judge ? 'judge-mode' : ''}`}>
      <div className="workspace-intro">
        <div className="hero-copy">
          <div className="masthead-label"><i />{draft?.tracking ? '11v11 · Tracking snapshot' : '11v11 · Synthetic scenario'}</div>
          <h1>Tactical Sandbox</h1>
          <p>Can a defender close the channel? Move a player, then test both defences against the same attacks.</p>
        </div>
        <dl className="run-facts" aria-label="Current simulation settings">
          <div><dt><Layers3 />Trials</dt><dd>{settings.trials}</dd></div>
          <div><dt><Timer />Horizon</dt><dd>{settings.horizon}<small> s</small></dd></div>
          <div><dt><Hash />Seed</dt><dd>{settings.seed}</dd></div>
        </dl>
      </div>
      <div className="studio-toolbar">
        <div className="actions" role="group" aria-label="Simulation actions">
          <button aria-label="Run simulation" className={`button lab-action ${primaryAction === 'simulate' ? 'primary' : ''}`} disabled={!draft || !!busy} onClick={() => void simulate()}><Play size={15} /><span><strong>Run simulation</strong><small>Test the current setup</small></span></button>
          <button aria-label="Compare setups" className={`button lab-action ${primaryAction === 'compare' ? 'primary' : ''}`} disabled={!draft || !!busy} onClick={() => void compare()}><Split size={15} /><span><strong>Compare setups</strong><small>Pair original and edited trials</small></span></button>
          <button aria-label="Optimize defence" className={`button lab-action ${primaryAction === 'optimize' ? 'primary' : ''}`} disabled={!draft || !!busy} onClick={() => void optimize()}><ScanSearch size={16} /><span><strong>Optimize defence</strong><small>Validate a defensive adjustment</small></span></button>
          {hasComparison && <button className="button" onClick={() => setReport(true)}><ClipboardList size={15} /> Coaching report</button>}
          <button className="button studio-reset" disabled={!draft} onClick={() => { setReport(false); reset() }}><RotateCcw size={15} /> Reset setup</button>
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
      </nav>}
      {draft ? <div className="dashboard">
        <section className="panel pitch-panel" aria-labelledby="pitch-title">
          <PitchView scenario={draft} view={view} setView={setView} active={!arena} heading={<>
            <div className="pitch-heading">
              <span className="pitch-badge"><Route size={18} /></span>
              <div><h2 id="pitch-title">Scenario</h2>
                <label className="scenario-select"><span className="sr-only">Scenario</span>
                  <select value={draft.id} onChange={event => chooseFixture(event.target.value)}>{scenarios.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
                  <ChevronDown size={14} aria-hidden="true" />
                </label>
              </div>
            </div>
            <div className="pitch-toolbar-right">
              {replay && <button className="button compact" onClick={() => { edit(); setView('2D') }}>Edit setup</button>}
              <span className={`tag setup-tag ${dirty ? 'edited' : ''}`}>{dirty ? 'Edited setup' : 'Original setup'}</span>
            </div>
          </>} />
          <div className="pitch-caption">
            <span className="legend"><i className="attack-dot" /> Attack · 11</span>
            <span className="legend"><i className="defence-dot" /> Defence · 11</span>
            <span className="legend attack-direction">Attack direction <ArrowRight size={14} style={{ transform: draft.direction === -1 ? 'rotate(180deg)' : undefined }} /></span>
            <span className="pitch-size">{draft.pitch.length} × {draft.pitch.width} m</span>
          </div>
          <ReplayTracks />
          <ReplayControls />
          <p className="studio-next"><strong>{hasComparison ? 'After comparison' : dirty ? 'Edit ready' : hasRun ? 'Replay ready' : 'On the pitch'}</strong> {hasComparison ? <><a href="#comparison-title">Inspect the paired evidence</a> or search for an adjustment.</>
          : dirty ? 'Setup edited. Compare it with the original using the same draws.'
            : hasRun ? 'Drag a defender to test a different starting position.' : 'Drag a defender or edit X and Y in Selection. Compare setups to measure the change.'}</p>
        </section>
        <aside className="side-column" aria-label="Setup inspector">
          <RunOverview />
          <Inspector scenario={draft} onEdit={() => { edit(); setView('2D') }} />
          <section className="panel scenario-panel"><div className="panel-title"><h2><Activity size={16} /> Match context</h2>
            <span className="tag">{draft.tracking ? 'Simulated continuation' : 'Synthetic'}</span></div>
            <p>{draft.description}</p>
            {draft.tracking && <p>{draft.tracking.kind === 'observed' ? 'Observed source' : 'Synthetic source'} · {draft.tracking.source} · {draft.tracking.license}</p>}
          </section>
        </aside>
        <div className="main-column analysis-column">
          {hasComparison ? <ComparisonResults /> : <Results />}
          <EventLog scenario={draft} />
          <section className="tool-group" aria-labelledby="analysis-tools-title">
            <h2 id="analysis-tools-title">Tactical analysis</h2>
            <Suspense fallback={null}><ThreatPanel clip={sourceClips[draft.id]} /></Suspense>
            <StrategyLab onReplay={showPitch} />
            <Suspense fallback={null}><RobustPanel onReplay={showPitch} /></Suspense>
            <BranchExplorer />
          </section>
          <section className="tool-group" aria-labelledby="coach-tools-title">
            <h2 id="coach-tools-title">Coaching &amp; practice</h2>
            <CoachPanel onFocus={() => { setView('2D'); showPitch() }} />
            <AssistantPanel clip={sourceClips[draft.id]} />
            <Suspense fallback={null}><TrainingStudio /></Suspense>
          </section>
          <section className="tool-group" aria-labelledby="source-tools-title">
            <h2 id="source-tools-title">Sources &amp; validation</h2>
            <TrackingPanel onInitialize={initialize} />
            <Suspense fallback={null}><VideoDesk onInitialize={initialize} /><ModelCard /></Suspense>
          </section>
        </div>
      </div> : !loadError && <p className="loading" role="status"><LoaderCircle size={17} className="spinner" /> Loading local scenarios…</p>}
      <footer className="workspace-footer">TactiTwin AI <span>·</span> Uncalibrated simulation model</footer>
    </main>
    {arenaVisited && <div hidden={!arena}>
      <Suspense fallback={<p className="loading" role="status">Loading Tactical Challenge Arena…</p>}>
        <Arena active={arena} fixture={scenarios.find(item => item.id === 'full-pitch-channel')} openFallback={() => {
          chooseFixture('full-pitch-channel')
          setJudge(true)
          window.location.hash = 'studio'
        }} />
      </Suspense>
    </div>}
    {!arena && report && hasComparison && <CoachingReport onClose={() => setReport(false)} />}
  </>
}
