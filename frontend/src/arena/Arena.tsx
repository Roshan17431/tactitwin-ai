import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Fingerprint, LockKeyhole, ScanLine, ShieldCheck, Swords } from 'lucide-react'
import { request } from '../api'
import { PitchSurface } from '../components/Pitch'
import type { Analytics, Point, Scenario } from '../types'
import { ArenaReplay } from './ArenaReplay'
import { Practice } from './Practice'
import { place, styleLabels, verifyCommitment } from './contract'
import type { Pool, Receipt, Target } from './contract'
import { Evidence, PrintReceipt } from './Evidence'
import type { Verification } from './Evidence'
import { useRound } from './useRound'
import './arena.css'

function ArenaEvidence({ receipt, fingerprint, scenario, recorded, active }: {
  receipt: Receipt; fingerprint: string; scenario?: Scenario; recorded: boolean; active: boolean
}) {
  const [verification, setVerification] = useState<Verification>('pending')
  const [print, setPrint] = useState(false)
  useEffect(() => {
    let cancelled = false
    void verifyCommitment(receipt, fingerprint).then(valid => {
      if (!cancelled) setVerification(valid ? 'valid' : 'invalid')
    }).catch(() => { if (!cancelled) setVerification('invalid') })
    return () => { cancelled = true }
  }, [receipt, fingerprint])
  return <>
    <Evidence receipt={receipt} verification={verification} recorded={recorded} onPrint={() => setPrint(true)} />
    {active && scenario && <>
      <ArenaReplay receipt={receipt} scenario={scenario} />
      <Practice scenario={scenario} entry={receipt.evaluation.submissions.human} />
    </>}
    {active && print && <PrintReceipt receipt={receipt} recorded={recorded} verified={verification === 'valid'} close={() => setPrint(false)} />}
  </>
}

export function Arena({ fixture, active, openFallback }: { fixture?: Scenario; active: boolean; openFallback: () => void }) {
  const { round, fingerprint, pending, error, create, lock, reset, design, evaluate, cancel } = useRound()
  const [pool, setPool] = useState<Pool>('full')
  const [moves, setMoves] = useState<Target[]>([])
  const [selected, setSelected] = useState('')
  const [moveMessage, setMoveMessage] = useState('')
  const [overlay, setOverlay] = useState(false)
  const [analysis, setAnalysis] = useState<{ forScenario: Scenario; value: Analytics }>()
  const [overlayError, setOverlayError] = useState('')
  const [previous, setPrevious] = useState<Receipt>()
  const [backupError, setBackupError] = useState('')
  const [loadingBackup, setLoadingBackup] = useState(false)

  const base = round?.scenario ?? fixture
  const placed = round?.humanMoves ?? moves
  const draft = useMemo(() => base && place(base, placed), [base, placed])
  const editable = Boolean(round && round.humanMoves === null)
  const manifest = round?.manifest
  const chosen = draft?.players.find(player => player.id === (selected || manifest?.eligible[0]))
  const source = base?.players.find(player => player.id === chosen?.id)
  const travel = chosen && source ? Math.hypot(chosen.x - source.x, chosen.y - source.y) : 0
  const maxMoves = manifest?.maxMoves ?? 2
  const maxDistance = (manifest?.maxDistanceCm ?? 300) / 100
  const minimumSpacing = (manifest?.minSpacingCm ?? 85) / 100
  const shownAnalysis = analysis && analysis.forScenario === draft ? analysis.value : undefined
  const stage = round?.receipt || previous ? 2 : round?.humanMoves ? 1 : 0

  useEffect(() => {
    if (!overlay || !draft || !active || !editable) return
    const controller = new AbortController()
    const handle = window.setTimeout(() => {
      void request<Analytics>('/analytics', { scenario: draft, includeThreat: true }, controller.signal).then(value => {
        if (!controller.signal.aborted) {
          setOverlayError('')
          setAnalysis({ forScenario: draft, value })
        }
      }).catch(() => {
        if (!controller.signal.aborted) setOverlayError('Setup analysis is temporarily unavailable.')
      })
    }, 150)
    return () => {
      controller.abort()
      window.clearTimeout(handle)
    }
  }, [draft, overlay, active, editable])

  function move(id: string, point: Point) {
    if (!editable || !manifest || !base || !manifest.eligible.includes(id) || pending) return
    const origin = base.players.find(player => player.id === id)!
    const x = Math.round(point.x * 100) / 100, y = Math.round(point.y * 100) / 100
    const d = Math.hypot(x - origin.x, y - origin.y)
    const replacement = moves.filter(item => item.id !== id)
    const reject = x < 0 || y < 0 || x > base.pitch.length || y > base.pitch.width ? 'Place the defender inside the pitch.'
      : d > maxDistance + 1e-9 ? `${origin.name} can move up to ${maxDistance} m from the start.`
        : d > 1e-9 && replacement.length >= maxMoves ? 'Two defenders have already moved. Reset one to free a position.'
          : place(base, replacement).players.some(p => p.id !== id && Math.hypot(x - p.x, y - p.y) < minimumSpacing - 1e-9)
            ? 'Leave at least 0.85 m between players.' : ''
    setMoveMessage(reject)
    if (reject) return
    setMoves(d < 1e-9 ? replacement : [...replacement, { id, x, y }])
  }

  function newRound() {
    reset()
    setMoves([])
    setSelected('')
    setMoveMessage('')
    setOverlay(false)
    setOverlayError('')
    setPrevious(undefined)
    setBackupError('')
  }

  async function openBackup() {
    setLoadingBackup(true)
    setBackupError('')
    try {
      const response = await fetch('/arena-previous.json')
      if (!response.ok) throw new Error()
      const cached = await response.json() as Receipt
      if (cached.version !== 1 || cached.manifest.scenarioId !== 'full-pitch-channel' || !await verifyCommitment(cached, cached.commitment)) throw new Error()
      setPrevious(cached)
    } catch {
      setBackupError('The recorded backup receipt is unavailable.')
    } finally {
      setLoadingBackup(false)
    }
  }

  return <main className="arena-shell">
    <div className="arena-hero">
      <div>
        <div className="masthead-label"><i /> Sealed attack bank</div>
        <h1>Tactical Challenge <em>Arena</em></h1>
        <p>Can your defence concede fewer goals than the original or the simulator’s? Lock the attacks, place your defenders and reveal the result.</p>
      </div>
      <div className="arena-hero-data">
        <span className="arena-pill">Synthetic · 11v11</span>
        <span className="arena-pill">Uncalibrated simulation</span>
      </div>
    </div>
    <div className="arena-round-bar">
      <ol className="arena-steps" aria-label="Arena round progress">
        {['Design', 'Lock', 'Reveal'].map((label, index) => <li key={label} aria-current={index === stage ? 'step' : undefined}
          data-past={index < stage}><span>{index + 1}</span>{label}</li>)}
      </ol>
      <div className="arena-fingerprint">
        <Fingerprint size={19} />
        {round ? <div><span>Round {round.manifest.id.slice(0, 8)} · locked SHA-256</span>
          <code data-testid="arena-lock" title={fingerprint}>{fingerprint}</code></div>
          : <div><span>{previous ? 'Recorded result' : 'Attack bank'}</span><strong>{previous ? 'Previous challenge receipt' : 'Awaiting lock'}</strong></div>}
      </div>
    </div>
    {(error || round?.error) && <div className="arena-error" role="alert">{error || round?.error}</div>}
    {round?.receipt ? <>
      <ArenaEvidence key={round.manifest.id} receipt={round.receipt} fingerprint={fingerprint} scenario={round.scenario} recorded={false} active={active} />
      <div className="arena-actions-row">
        <button className="button arena-primary" onClick={newRound}>Start a new round <ArrowRight size={16} /></button>
        <button className="button" onClick={openFallback}>Open Sandbox demo</button>
      </div>
    </> : previous ? <>
      <ArenaEvidence key={previous.manifest.id} receipt={previous} fingerprint={previous.commitment} recorded active={active} />
      <div className="arena-actions-row"><button className="button arena-primary" onClick={newRound}>Start a live round <ArrowRight size={16} /></button>
        <button className="button" onClick={openFallback}>Open Sandbox demo</button></div>
    </> : <div className="arena-layout">
      <section className="arena-panel arena-pitch-panel" aria-labelledby="arena-pitch-title">
        <div className="arena-panel-heading">
          <div><h2 id="arena-pitch-title">{base?.name ?? 'Defensive Channel'}</h2>
            <p>{editable ? 'Drag a highlighted defender or use its arrow keys.' : round ? 'Your submitted positions are locked.' : 'Lock the bank to start placing defenders.'}</p>
          </div>
          <span className="arena-pill">{placed.length}/{maxMoves} moved</span>
        </div>
        {editable && <div className="arena-pitch-tools">
          <button className="button compact" aria-pressed={overlay} onClick={() => { setOverlay(!overlay); setOverlayError('') }}>
            <ScanLine size={15} /> Threat &amp; pass risk
          </button>
          <span>Attack +X <ArrowRight size={16} /></span>
        </div>}
        {draft ? <PitchSurface scenario={draft} label="Arena design pitch" selected={editable ? chosen?.id : undefined}
          select={id => { setSelected(id); setMoveMessage('') }} move={move}
          eligible={editable ? manifest?.eligible : undefined} readOnly={!editable}
          analytics={editable && overlay ? shownAnalysis : undefined}
          layers={{ threat: true, lanes: true, control: false, gaps: false, shot: false }} />
          : <p className="arena-hint">The pitch loads from the local engine.</p>}
        {draft && <div className="pitch-caption arena-caption">
          <span className="legend"><i className="attack-dot" /> Attack · 11</span>
          <span className="legend"><i className="defence-dot" /> Defence · 11</span>
          {editable && <span className="legend"><i className="move-dot" /> Eligible to move</span>}
          <span className="pitch-size">{draft.pitch.length} × {draft.pitch.width} m</span>
        </div>}
        {editable && overlay && <p className="arena-hint">{overlayError || (shownAnalysis ? 'Starting positions only · uncalibrated threat and estimated pass risk' : 'Computing setup geometry…')}</p>}
        {editable && chosen && source && <div className="arena-inspector">
          <label>Defender
            <select aria-label="Arena defender" className="entity-select" value={chosen.id} onChange={event => { setSelected(event.target.value); setMoveMessage('') }}>
              {draft!.players.filter(player => manifest?.eligible.includes(player.id)).map(player =>
                <option key={player.id} value={player.id}>{player.number} · {player.name}</option>)}
            </select>
          </label>
          <form key={`${chosen.id}:${chosen.x}:${chosen.y}`} onSubmit={event => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            move(chosen.id, { x: Number(form.get('x')), y: Number(form.get('y')) })
          }}>
            <label>X (m)<input name="x" type="number" step="0.01" required defaultValue={chosen.x} /></label>
            <label>Y (m)<input name="y" type="number" step="0.01" required defaultValue={chosen.y} /></label>
            <button className="button compact" disabled={pending}>Place defender</button>
          </form>
          <div className="arena-distance"><strong className="arena-number">{travel.toFixed(2)} / {maxDistance.toFixed(0)} m</strong>
            <button className="button text-button" disabled={travel === 0 || pending} onClick={() => {
              setMoves(current => current.filter(item => item.id !== chosen.id))
              setMoveMessage('')
            }}>Reset defender</button>
          </div>
        </div>}
        {moveMessage && editable && <p className="arena-error arena-move-error" role="alert">{moveMessage}</p>}
      </section>
      <aside className="arena-panel arena-sidebar" aria-labelledby="arena-bank-title">
        <div className="arena-panel-heading"><div><h2 id="arena-bank-title">Attack bank</h2>
          <p>{round ? 'Known styles · sealed evaluation draws' : 'Choose the policy pool before locking.'}</p></div>
          {round ? <LockKeyhole size={20} /> : <Swords size={20} />}</div>
        {!round ? <fieldset className="arena-pool" disabled={pending}>
          <legend>Opponent pool</legend>
          <label><input type="radio" name="arena-pool" checked={pool === 'full'} onChange={() => setPool('full')} />
            <span><strong>Three styles</strong><small>Standard, direct and controlled possession</small></span></label>
          <label><input type="radio" name="arena-pool" checked={pool === 'duel'} onChange={() => setPool('duel')} />
            <span><strong>Two styles</strong><small>Standard and direct counterattack</small></span></label>
        </fieldset> : <ul className="arena-style-list">
          {manifest?.opponents.map(({ style }) => <li key={style}><span>{styleLabels[style]}</span><strong>{manifest.trials} trials</strong></li>)}
        </ul>}
        <dl className="arena-rules">
          <div><dt>Move budget</dt><dd>{maxMoves} defenders · {maxDistance} m each</dd></div>
          <div><dt>Shared test</dt><dd>{manifest?.trials ?? 256} trials per style · {manifest?.horizon ?? 10} s</dd></div>
          <div><dt>Objective</dt><dd>Lowest worst-case goal rate</dd></div>
        </dl>
        <p className="arena-hint">Attack styles are known. The test draws stay sealed until evaluation. The simulator searches on a separate design bank.</p>
        {round?.operation && <div className="arena-progress" role="status" aria-live="polite">
          <strong>{round.stopping ? 'Stopping after the current batch…' : round.phase}</strong>
          <progress aria-label="Arena run progress" value={round.done} max={Math.max(round.total, 1)} />
          <span>{round.total ? `${round.done} / ${round.total} batches` : 'Preparing batches'}</span>
        </div>}
        <div className="arena-controls">
          {!round ? <button className="button arena-primary" disabled={pending || loadingBackup} onClick={() => void create(pool)}>
            <LockKeyhole size={17} />{pending ? 'Locking…' : 'Lock attack bank'}
          </button>
            : round.operation ? <button className="button" disabled={pending || round.stopping} onClick={() => void cancel()}>Cancel run</button>
              : round.humanMoves === null ? <button className="button arena-primary" disabled={pending || Boolean(moveMessage)} onClick={() => void lock(moves)}>
                <LockKeyhole size={17} />Lock my defence
              </button>
                : !round.machineReady ? <button className="button arena-primary" disabled={pending} onClick={() => void design()}>
                  {round.state === 'cancelled' || round.state === 'error' ? 'Retry simulator design' : 'Submit simulator defence'}
                </button> : <button className="button arena-primary" disabled={pending} onClick={() => void evaluate()}>
                  <ShieldCheck size={17} />{round.state === 'cancelled' || round.state === 'error' ? 'Retry locked evaluation' : 'Evaluate and reveal'}
                </button>}
          {round && !round.operation && <button className="button compact" disabled={pending} onClick={newRound}>Start a new round</button>}
        </div>
        {round?.machineReady && !round.operation && <p className="arena-confirm"><ShieldCheck size={16} /> Both submissions locked</p>}
        {round?.state === 'cancelled' && <p className="arena-hint">Run stopped. The locked entries and attack bank are retained for retry.</p>}
        {!round && <div className="arena-backups">
          <button className="button text-button" disabled={loadingBackup || pending} onClick={() => void openBackup()}>Open recorded receipt</button>
          <button className="button text-button" onClick={openFallback}>Open Sandbox demo</button>
          {backupError && <span className="arena-hint" role="status">{backupError}</span>}
        </div>}
      </aside>
    </div>}
  </main>
}
