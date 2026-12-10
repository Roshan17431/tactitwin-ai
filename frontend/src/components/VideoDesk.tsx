import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { Film, Upload } from 'lucide-react'
import { request } from '../api'
import { initializeTracking } from '../tracking'
import type { Pitch, Point, Role, Scenario, Team, TrackingClip, TrackingImport } from '../types'
import { calibrateGround, cornerNames, eligibleVideoFrame, groundError, inBounds, maxVideoBytes, maxVideoSeconds } from '../video'
import type { VideoFrameMarks, VideoTrack } from '../video'

const smallPitch: Pitch = { length: 60, width: 38, goalWidth: 5 }
const fullPitch: Pitch = { length: 105, width: 68, goalWidth: 7.32 }
const roles: Role[] = ['Keeper', 'Centre Back', 'Fullback', 'Midfield', 'Wing', 'Striker']
const empty: VideoFrameMarks = { marks: {} }
type Initialize = (scenario: Scenario, clip: TrackingClip) => void
type Media = { width: number; height: number; duration: number }
type Selection = `corner-${number}` | 'check' | 'ball' | string
type Loaded = { file: File; synthetic: boolean }

export function VideoDesk({ onInitialize }: { onInitialize: Initialize }) {
  const [open, setOpen] = useState(false)
  return <section className="panel tracking-panel" aria-labelledby="video-title">
    <div className="panel-title"><h2 id="video-title"><Film size={16} /> Video Desk</h2>
      <button className="button compact" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Close video desk' : 'Open video desk'}
      </button>
    </div>
    {open && <VideoSession onInitialize={onInitialize} />}
  </section>
}

function VideoSession({ onInitialize }: { onInitialize: Initialize }) {
  const [source, setSource] = useState<Loaded>()
  const [error, setError] = useState('')
  const loading = useRef<AbortController | null>(null)
  useEffect(() => () => loading.current?.abort(), [])

  async function sample() {
    loading.current?.abort()
    const controller = new AbortController()
    loading.current = controller
    setError('')
    try {
      const response = await fetch('/synthetic-fixed-camera.mp4', { signal: controller.signal })
      if (!response.ok) throw new Error('The synthetic clip is not available.')
      const file = new File([await response.blob()], 'synthetic-fixed-camera.mp4', { type: 'video/mp4' })
      if (!controller.signal.aborted) setSource({ file, synthetic: true })
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not load the synthetic clip.')
    }
  }

  return <div className="tracking-content">
    <div className="tracking-actions">
      <label className="tracking-file"><Upload size={15} /> Local video
        <input type="file" accept="video/mp4,video/webm,video/quicktime,.mov" aria-label="Local video" onChange={event => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (!file) return
          loading.current?.abort()
          setError('')
          setSource(undefined)
          if (!file.size || file.size > maxVideoBytes) {
            setError('Choose a video between 1 byte and 40 MiB.')
            return
          }
          setSource({ file, synthetic: false })
        }} />
      </label>
      <button className="button compact" onClick={() => void sample()}>Load synthetic video</button>
      {source && <button className="button compact" onClick={() => {
        loading.current?.abort()
        setSource(undefined)
      }}>Unload video</button>}
    </div>
    <p className="hint">Fixed camera · 5–30 s · up to 1080p and 40 MiB · manual ground points. Video stays in this browser.</p>
    {error && <p className="alert" role="alert">{error}</p>}
    {source && <VideoAnnotation key={source.file.name + source.file.lastModified} source={source} onInitialize={onInitialize} />}
  </div>
}

function VideoAnnotation({ source, onInitialize }: { source: Loaded; onInitialize: Initialize }) {
  const video = useRef<HTMLVideoElement>(null)
  const capture = useRef<(time?: number) => void>(() => undefined)
  const transfer = useRef<AbortController | null>(null)
  const [media, setMedia] = useState<Media>()
  const [time, setTime] = useState<number>()
  const [target, setTarget] = useState(0)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [pitch, setPitch] = useState(smallPitch)
  const [corners, setCorners] = useState<Record<number, Point>>({})
  const [frames, setFrames] = useState<Record<number, VideoFrameMarks>>({})
  const [tracks, setTracks] = useState<VideoTrack[]>([])
  const [selection, setSelection] = useState<Selection>('corner-0')
  const [team, setTeam] = useState<Team>('A')
  const [role, setRole] = useState<Role>('Midfield')
  const [direction, setDirection] = useState<Scenario['direction'] | ''>('')
  const [owner, setOwner] = useState('')
  const [importing, setImporting] = useState(false)

  useEffect(() => {
    const element = video.current!
    const url = URL.createObjectURL(source.file)
    let frameCallback: number | undefined
    let timeout: number | undefined
    let failed = false

    function clearDecode() {
      if (frameCallback !== undefined) element.cancelVideoFrameCallback(frameCallback)
      window.clearTimeout(timeout)
    }
    function fail(message: string) {
      failed = true
      clearDecode()
      setError(message)
      setReady(false)
      setMedia(undefined)
      element.removeAttribute('src')
      element.load()
    }
    function frameAt(next?: number) {
      if (failed) return
      clearDecode()
      setReady(false)
      timeout = window.setTimeout(() => fail('No decoded frame arrived. Try a short MP4 or WebM clip.'), 8_000)
      frameCallback = element.requestVideoFrameCallback((_, frame) => {
        window.clearTimeout(timeout)
        setTime(Math.round(frame.mediaTime * 10_000) / 10_000)
        setReady(true)
      })
      if (next !== undefined) element.currentTime = next
    }
    capture.current = frameAt
    function loaded() {
      const { duration, videoHeight: height, videoWidth: width } = element
      if (!Number.isFinite(duration) || duration < 5 || duration > maxVideoSeconds ||
          !height || !width || Math.max(width, height) > 1920 || Math.min(width, height) > 1080) {
        fail('Decoded video must be 5–30 seconds with a video track up to 1080p.')
        return
      }
      setMedia({ width, height, duration })
    }
    const decodeError = () => fail('The browser could not decode this file. Try MP4 or WebM.')
    element.addEventListener('loadedmetadata', loaded)
    element.addEventListener('error', decodeError)
    if (typeof element.requestVideoFrameCallback !== 'function') {
      fail('Use a browser that supports decoded-frame timestamps, such as the installed Chrome.')
    } else {
      frameAt()
      element.src = url
    }
    return () => {
      clearDecode()
      transfer.current?.abort()
      element.removeEventListener('loadedmetadata', loaded)
      element.removeEventListener('error', decodeError)
      element.removeAttribute('src')
      element.load()
      URL.revokeObjectURL(url)
    }
  }, [source])

  const frame = time === undefined ? empty : frames[time] ?? empty
  let calibration: ReturnType<typeof calibrateGround> | undefined
  let calibrationError = ''
  if (Object.keys(corners).length === 4) {
    try {
      calibration = calibrateGround([corners[0], corners[1], corners[2], corners[3]], pitch)
    } catch (cause) {
      calibrationError = cause instanceof Error ? cause.message : 'Invalid calibration.'
    }
  }
  const centre = { x: pitch.length / 2, y: pitch.width / 2 }
  const check = media && frame.check && calibration ? groundError(calibration, frame.check, centre, media.width, media.height) : undefined
  const marked = tracks.filter(track => track.id in frame.marks)
  const positions = calibration ? eligibleVideoFrame(tracks, frame, calibration, pitch) : null
  const groundBall = frame.marks.ball && calibration?.map(frame.marks.ball)
  const validBall = groundBall && inBounds(groundBall, pitch.length, pitch.width) ? groundBall : undefined
  const selectedTrack = tracks.find(track => track.id === selection)
  const prior = time === undefined ? undefined : Object.entries(frames).filter(([t, sample]) =>
    Number(t) < time && time - Number(t) <= .6 && sample.marks[selection])
    .sort(([a], [b]) => Number(b) - Number(a))[0]?.[1].marks[selection]

  function seek(next: number) {
    if (Math.abs(next - target) < .001) return
    setTarget(next)
    setOwner('')
    capture.current(next)
  }

  function updateFrame(next: VideoFrameMarks) {
    if (time === undefined || !ready) return
    setFrames(all => ({ ...all, [time]: next }))
  }

  function setMark(point: Point) {
    if (selection.startsWith('corner-')) {
      const index = Number(selection.slice(7))
      setCorners(all => ({ ...all, [index]: point }))
      setSelection(index === 3 ? 'check' : `corner-${index + 1}`)
    } else if (selection === 'check') {
      updateFrame({ ...frame, check: point })
    } else {
      updateFrame({ ...frame, marks: { ...frame.marks, [selection]: point } })
    }
  }

  function annotate(event: PointerEvent<SVGSVGElement>) {
    if (!ready || importing) return
    const box = event.currentTarget.getBoundingClientRect()
    setMark({ x: (event.clientX - box.x) / box.width, y: (event.clientY - box.y) / box.height })
  }

  function addTrack() {
    const count = tracks.filter(track => track.team === team).length
    if (count >= 11) return
    let number = 1
    while (tracks.some(track => track.id === `${team}${number}`)) number++
    const id = `${team}${number}`
    setTracks([...tracks, { id, team, role }])
    setSelection(id)
  }

  async function importFrame() {
    if (!positions || !check?.passed || !media || time === undefined || !direction || !owner || !confirmed) return
    const controller = new AbortController()
    transfer.current = controller
    setImporting(true)
    setError('')
    try {
      const digest = await crypto.subtle.digest('SHA-256', await source.file.arrayBuffer())
      if (controller.signal.aborted) return
      const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
      const rows: object[] = positions.map(p => ({ timestamp_s: time, player_id: p.id, team: p.team, role: p.role, x_m: p.x, y_m: p.y }))
      if (validBall) rows.push({ timestamp_s: time, player_id: 'ball', x_m: validBall.x, y_m: validBall.y, owner_id: owner === '-' ? null : owner })
      const imported = await request<TrackingImport>('/tracking', { format: 'json', content: JSON.stringify({
        version: 1,
        metadata: {
          name: 'Video annotation', kind: source.synthetic ? 'synthetic' : 'observed',
          source: source.synthetic ? 'Original synthetic fixed-camera video' : 'Local fixed-camera video',
          license: source.synthetic ? 'Project-generated sample' : 'Operator confirmed local permission',
          units: 'm', coordinateOrigin: 'top-left', attackDirection: direction, pitch,
          video: { method: 'manual-ground-v1', ...media, sha256, corners: Object.values(corners),
            checkErrorM: check.metres, checkErrorPx: check.pixels, annotated: positions.length },
        },
        rows,
      }) }, controller.signal)
      if (!controller.signal.aborted) onInitialize(initializeTracking(imported.clip, 0, direction, owner), imported.clip)
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not import the frame.')
    } finally {
      if (!controller.signal.aborted) setImporting(false)
    }
  }

  return <div className="video-annotation">
    <div className="video-columns">
      <div className="video-stage" style={{ aspectRatio: media ? `${media.width}/${media.height}` : '16/9' }}>
        <video ref={video} muted playsInline preload="auto" aria-label="Local source video" />
        {media && <svg aria-label="Video annotation surface" viewBox="0 0 1000 1000" preserveAspectRatio="none" onPointerDown={annotate}>
          {Object.keys(corners).length === 4 && <polygon points={Object.values(corners).map(p => `${p.x * 1000},${p.y * 1000}`).join(' ')} className="video-ground" />}
          {Object.entries(corners).map(([id, p]) => <circle key={id} className="video-landmark" cx={p.x * 1000} cy={p.y * 1000} r="8" />)}
          {frame.check && <circle className="video-landmark" cx={frame.check.x * 1000} cy={frame.check.y * 1000} r="10" />}
          {prior && !frame.marks[selection] && <circle className="video-prior" cx={prior.x * 1000} cy={prior.y * 1000} r="14" />}
          {Object.entries(frame.marks).map(([id, p]) => <g key={id} className={id.startsWith('B') ? 'video-away' : 'video-home'}>
            <circle cx={p.x * 1000} cy={p.y * 1000} r="11" />
            <text x={p.x * 1000 + 14} y={p.y * 1000 - 8}>{id}</text>
          </g>)}
        </svg>}
      </div>
      <div className="video-map">
        <svg aria-label="Mapped ground positions" viewBox={`0 0 ${pitch.length} ${pitch.width}`}>
          <rect width={pitch.length} height={pitch.width} className="video-map-ground" />
          <path d={`M${centre.x} 0V${pitch.width}`} className="video-map-line" />
          <circle cx={centre.x} cy={centre.y} r={pitch.width * .12} className="video-map-line" />
          {calibration && Object.entries(frame.marks).map(([id, image]) => {
            const p = calibration.map(image)
            return inBounds(p, pitch.length, pitch.width) && <g key={id} className={id.startsWith('B') ? 'video-away' : 'video-home'}>
              <circle cx={p.x} cy={p.y} r={pitch.width * .025} />
              <text x={p.x + 1} y={p.y - 1}>{id}</text>
            </g>
          })}
        </svg>
        <p className="hint">{pitch.length} × {pitch.width} m · {marked.length}/{tracks.length} declared tracks marked on this frame</p>
      </div>
    </div>
    {error && <p className="alert" role="alert">{error}</p>}
    {media && <fieldset className="video-controls" disabled={importing}>
      <div className="tracking-timeline">
        <label htmlFor="video-clock">Sample video</label>
        <input id="video-clock" type="range" min={0} max={Math.floor((media.duration - .1) * 5) / 5} step={.2}
          value={target} onChange={event => seek(event.currentTarget.valueAsNumber)} />
        <output>{ready && time !== undefined ? `Frame PTS ${time.toFixed(4)} s` : 'Decoding frame…'}</output>
      </div>
      <div className="tracking-actions">
        <label>Pitch size <select aria-label="Video pitch size" className="entity-select" value={pitch.length}
          onChange={event => setPitch(event.target.value === '60' ? smallPitch : fullPitch)}>
          <option value="60">60 × 38 m</option><option value="105">105 × 68 m</option>
        </select></label>
        <label>Mark or correct <select aria-label="Annotation target" className="entity-select" value={selection} onChange={event => setSelection(event.target.value)}>
          {cornerNames.map((label, i) => <option key={label} value={`corner-${i}`}>{label}</option>)}
          <option value="check">Independent centre check</option><option value="ball">Ground ball</option>
          {tracks.map(track => <option value={track.id} key={track.id}>{track.id} · {track.role}</option>)}
        </select></label>
        <button className="button compact" disabled={!ready || selection.startsWith('corner-')}
          onClick={() => {
            const marks = { ...frame.marks }
            delete marks[selection]
            updateFrame({ marks, check: selection === 'check' ? undefined : frame.check })
            if (owner === selection) setOwner('')
          }}>Clear selected mark</button>
        {prior && !frame.marks[selection] && <button className="button compact" disabled={!ready} onClick={() => setMark(prior)}>Confirm prior point</button>}
      </div>
      <p className="hint">Click four visible corners clockwise from the video top left. Then mark the pitch centre on the current frame. If the check fails, use a stable frame or recalibrate before importing.</p>
      <form className="tracking-actions" onSubmit={event => {
        event.preventDefault()
        if (!ready) return
        const data = new FormData(event.currentTarget)
        setMark({ x: Number(data.get('x')) / media.width, y: Number(data.get('y')) / media.height })
      }}>
        <label>Image X <input name="x" type="number" min={0} max={media.width} step="any" required /></label>
        <label>Image Y <input name="y" type="number" min={0} max={media.height} step="any" required /></label>
        <button className="button compact" disabled={!ready}>Place at image pixels</button>
      </form>
      {calibrationError && <p className="alert" role="alert">{calibrationError}</p>}
      {check && <p className={check.passed ? 'hint' : 'alert'} role="status">
        Centre check {check.passed ? 'passed' : 'failed'} · {check.metres.toFixed(2)} m · {check.pixels.toFixed(1)} px</p>}
      <div className="tracking-actions">
        <label>Team <select className="entity-select" aria-label="Video track team" value={team} onChange={event => setTeam(event.target.value as Team)}>
          <option>A</option><option>B</option></select></label>
        <label>Role <select className="entity-select" aria-label="Video track role" value={role} onChange={event => setRole(event.target.value as Role)}>
          {roles.map(option => <option key={option}>{option}</option>)}</select></label>
        <button className="button compact" disabled={!ready || tracks.filter(track => track.team === team).length >= 11} onClick={addTrack}>Add track</button>
        {selectedTrack && <button className="button compact" onClick={() => setTracks(tracks.map(track => track.id === selection ? { ...track, role } : track))}>Set track role</button>}
      </div>
      <p className="hint">Mark each visible footpoint. Missing tracks stay missing. A same-ID point from the last 0.6 s is only a suggestion until you confirm it.</p>
      <div className="tracking-actions">
        <label>Direction <select className="entity-select" aria-label="Video attack direction" value={direction} onChange={event => setDirection(event.target.value ? Number(event.target.value) as Scenario['direction'] : '')}>
          <option value="">Choose direction</option><option value="1">Right (+X)</option><option value="-1">Left (−X)</option>
        </select></label>
        <label>Possession <select className="entity-select" aria-label="Video ball owner" value={owner} onChange={event => setOwner(event.target.value)}>
          <option value="">Confirm possession</option>{validBall && <option value="-">Loose ground ball</option>}
          {marked.map(track => <option value={track.id} key={track.id}>{track.id}</option>)}
        </select></label>
        <label className="video-consent"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
          Confirm fixed camera and local use permission</label>
        <button className="button primary" disabled={!ready || !positions || !check?.passed || !direction || !owner || !confirmed}
          onClick={() => void importFrame()}>{importing ? 'Validating annotations…' : 'Use reviewed snapshot'}</button>
      </div>
      <p className="hint">{positions?.length === 22 ? 'Full 11v11 snapshot.' : 'Partial mode uses visible marked players only. At least two per side and one keeper per side are required.'}
        {' '}A single snapshot starts at zero velocity. Mark a loose ball only when it is on the ground.</p>
    </fieldset>}
  </div>
}
