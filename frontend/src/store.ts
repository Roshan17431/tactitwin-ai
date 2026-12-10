import { create } from 'zustand'
import { request } from './api'
import { attribute, minimumFor, profileAttributes } from './profiles'
import { formTeam } from './formations'
import type { BranchAnalysis, Comparison, Formation, Optimization, PlayerProfile, Point, Policy, ProfileAttribute, ProfileSource, RobustResult, RunSettings, Scenario, SetupPair, Simulation, StrategyChoice, Team, ThreatEvidence, Track } from './types'

export function clamp(value: number, low: number, high: number) {
  return Math.min(high, Math.max(low, value))
}

const initialSettings = { seed: 2718, trials: 256, horizon: 10 }
type Runs = Partial<Record<Track, Simulation>>
const initialReplay = { time: 0, duration: 0, playing: false, replay: false }

const clearResults = { ...initialReplay, runs: {} as Runs, track: 'edited' as Track, comparison: undefined, optimization: undefined, pair: undefined, sensitivity: undefined, branches: undefined, robust: undefined, threat: undefined }

interface Studio {
  baseline?: Scenario
  draft?: Scenario
  settings: RunSettings
  selected: string
  dirty: boolean
  busy: string | null
  maxDefenders: 1 | 2
  error: string | null
  runs: Runs
  track: Track
  comparison?: Comparison
  optimization?: Optimization
  pair?: SetupPair
  branches?: BranchAnalysis
  threat?: ThreatEvidence
  setThreat: (result: ThreatEvidence | undefined) => void
  robust?: RobustResult
  setRobust: (result: RobustResult | undefined) => void
  sensitivity?: { id: string; key: ProfileAttribute; from: number; to: number }
  time: number
  duration: number
  playing: boolean
  replay: boolean
  speed: number
  load: (scenario: Scenario) => void
  reset: () => void
  select: (id: string) => void
  move: (id: string, point: Point) => void
  setFormation: (team: Team, formation: Formation) => void
  applyStrategy: (strategy: StrategyChoice) => void
  previewPair: (original: Simulation, edited: Simulation, pair: SetupPair) => void
  exploreBranches: () => Promise<void>
  setPolicy: (policy: Policy) => void
  restore: (draft: Scenario, settings: RunSettings) => void
  setSettings: (settings: Partial<RunSettings>) => void
  simulate: () => Promise<void>
  compare: () => Promise<void>
  compareAttribute: (id: string, key: ProfileAttribute) => Promise<void>
  setProfile: (id: string, profile: Partial<PlayerProfile>, source: ProfileSource) => void
  resetProfile: (id: string) => void
  optimize: () => Promise<void>
  setMaxDefenders: (count: 1 | 2) => void
  cancel: () => void
  setTrack: (track: Track) => void
  edit: () => void
  toggle: () => void
  seek: (time: number) => void
  advance: (seconds: number) => void
  setSpeed: (value: number) => void
}

let activeRequest: AbortController | null = null

function cancelRequest() {
  activeRequest?.abort()
  activeRequest = null
}

function edited(baseline: Scenario | undefined, draft: Scenario) {
  return baseline?.formations?.A !== draft.formations?.A || baseline?.formations?.B !== draft.formations?.B ||
    baseline?.policy !== draft.policy || (baseline?.attackStyle ?? 'standard') !== (draft.attackStyle ?? 'standard') || baseline.ball.owner !== draft.ball.owner ||
    baseline.ball.x !== draft.ball.x || baseline.ball.y !== draft.ball.y ||
    draft.players.some((player, index) => {
      const original = baseline.players[index]
      return original.x !== player.x || original.y !== player.y || original.role !== player.role ||
        profileAttributes.some(key => attribute(original, key) !== attribute(player, key))
    })
}

export const useStudio = create<Studio>((set, get) => {
  function present(runs: Runs, track: Track, comparison?: Comparison, optimization?: Optimization, pair?: SetupPair) {
    const duration = Math.max(0, ...Object.values(runs).map(run => run.trace.frames.at(-1)?.t ?? 0))
    set({ runs, track, comparison, optimization, pair, sensitivity: undefined, branches: undefined, duration, time: 0, replay: true, playing: false })
  }

  async function evaluate<T>(path: string, label: string, payload: unknown, onResult: (result: T) => void) {
    cancelRequest()
    const controller = new AbortController()
    activeRequest = controller
    set({ busy: label, error: null, playing: false })
    try {
      const result = await request<T>(path, payload, controller.signal)
      if (activeRequest === controller) onResult(result)
    } catch (error) {
      if (activeRequest === controller) set({ error: error instanceof Error ? error.message : 'Simulation request failed.' })
    } finally {
      if (activeRequest === controller) {
        activeRequest = null
        set({ busy: null })
      }
    }
  }

  return {
    settings: initialSettings,
    selected: 'ball',
    dirty: false,
    busy: null,
    maxDefenders: 1,
    error: null,
    ...clearResults,
    speed: 1,

    load(scenario) {
      cancelRequest()
      set({
        baseline: structuredClone(scenario), draft: structuredClone(scenario),
        selected: (scenario.players.find(player => player.role === 'Centre Back' && player.team === 'B') ??
          scenario.players.find(player => player.team === 'B'))?.id ?? 'ball',
        settings: { ...initialSettings, seed: scenario.seed }, dirty: false,
        busy: null, maxDefenders: scenario.players.length === 22 ? 2 : 1, error: null, ...clearResults,
      })
    },
    reset() {
      const { baseline, load } = get()
      if (baseline) load(baseline)
    },
    setThreat: threat => set({ threat }),
    setRobust: robust => set({ robust }),
    select: selected => set({ selected }),
    move(id, point) {
      const { draft, baseline } = get()
      if (!draft) return
      const x = clamp(Math.round(point.x * 10) / 10, 0, draft.pitch.length)
      const y = clamp(Math.round(point.y * 10) / 10, 0, draft.pitch.width)
      const entity = id === 'ball' ? draft.ball : draft.players.find(player => player.id === id)
      if (!entity || (entity.x === x && entity.y === y && (id !== 'ball' || !draft.ball.owner))) return
      const next = {
        ...draft,
        players: id === 'ball' ? draft.players : draft.players.map(player => player.id === id ? { ...player, x, y } : player),
        ball: id === 'ball' ? { x, y, owner: null } : draft.ball.owner === id ? { ...draft.ball, x, y } : draft.ball,
      }
      cancelRequest()
      set({ draft: next, dirty: edited(baseline, next), busy: null, error: null, ...clearResults })
    },
    setFormation(team, formation) {
      const { draft, baseline } = get()
      if (!draft) return
      const next = formTeam(draft, team, formation)
      if (next === draft) return
      cancelRequest()
      set({ draft: next, dirty: edited(baseline, next), busy: null, error: null, ...clearResults })
    },
    applyStrategy(strategy) {
      const { draft, baseline } = get()
      if (!draft || (draft.policy === strategy.policy && (draft.attackStyle ?? 'standard') === strategy.attackStyle)) return
      const next = { ...draft, ...strategy }
      cancelRequest()
      set({ draft: next, dirty: edited(baseline, next), busy: null, error: null, ...clearResults })
    },
    previewPair(original, edited, pair) {
      if (!get().busy) present({ original, edited }, 'edited', undefined, undefined, pair)
    },
    async exploreBranches() {
      const { pair, runs, settings, optimization } = get()
      if (!pair) return
      const model = optimization?.validation.original.model ?? runs.edited?.model
      const seed = model?.seed ?? settings.seed
      const trials = model?.trials ?? settings.trials
      const horizon = model?.horizon ?? settings.horizon
      await evaluate<BranchAnalysis>('/branches', 'Grouping paired simulation paths…', { ...pair, seed, trials, horizon },
        branches => set({ branches }))
    },
    setPolicy(policy) {
      const { draft, baseline } = get()
      if (!draft || draft.policy === policy) return
      const next = { ...draft, policy }
      cancelRequest()
      set({ draft: next, dirty: edited(baseline, next), busy: null, error: null, ...clearResults })
    },
    restore(draft, settings) {
      cancelRequest()
      set({ draft, settings, dirty: edited(get().baseline, draft), busy: null, error: null, ...clearResults })
    },
    setSettings(settings) {
      cancelRequest()
      set({ settings: { ...get().settings, ...settings }, busy: null, error: null, ...clearResults })
    },
    async simulate() {
      const { draft, settings } = get()
      if (!draft) return
      await evaluate<Simulation>('/simulate', 'Running simulation…', { scenario: draft, ...settings },
        run => present({ edited: run }, 'edited'))
    },
    setProfile(id, profile, profileSource) {
      const { draft, baseline } = get()
      const player = draft?.players.find(item => item.id === id)
      if (!draft || !player) return
      const nextProfile = { ...profile }
      if (nextProfile.maxSpeed != null && nextProfile.maxSpeed < Math.hypot(player.vx, player.vy)) {
        nextProfile.maxSpeed = minimumFor(player, 'maxSpeed')
      }
      const next = { ...draft, players: draft.players.map(item => item.id === id ? { ...item, ...nextProfile, profileSource } : item) }
      cancelRequest()
      set({ draft: next, dirty: edited(baseline, next), busy: null, error: null, ...clearResults })
    },
    resetProfile(id) {
      const player = get().baseline?.players.find(item => item.id === id)
      if (!player) return
      const profile = Object.fromEntries(profileAttributes.map(key => [key, attribute(player, key)])) as PlayerProfile
      get().setProfile(id, profile, player.profileSource ?? 'assumed')
    },
    async compareAttribute(id, key) {
      const { draft, baseline, settings } = get()
      const editedPlayer = draft?.players.find(p => p.id === id)
      const sourcePlayer = baseline?.players.find(p => p.id === id)
      if (!draft || !editedPlayer || !sourcePlayer) return
      const from = attribute(sourcePlayer, key)
      const to = attribute(editedPlayer, key)
      if (from === to) return
      const original = { ...draft, players: draft.players.map(p => p.id === id ? { ...p, [key]: from } : p) }
      await evaluate<Comparison>('/compare', 'Testing one player attribute…', { original, edited: draft, ...settings }, result => {
        present({ original: result.original, edited: result.edited }, 'edited', result, undefined, { original, edited: draft })
        set({ sensitivity: { id, key, from, to } })
      })
    },
    async compare() {
      const { draft, baseline, settings } = get()
      if (!draft || !baseline) return
      const original = { ...baseline, policy: draft.policy, attackStyle: draft.attackStyle }
      await evaluate<Comparison>('/compare', 'Comparing setups…', { original, edited: draft, ...settings },
        result => present({ original: result.original, edited: result.edited }, 'edited', result, undefined, { original, edited: draft }))
    },
    cancel() {
      cancelRequest()
      set({ busy: null, error: null })
    },
    setMaxDefenders(maxDefenders) {
      cancelRequest()
      set({ ...(get().optimization ? clearResults : {}), maxDefenders, busy: null, error: null })
    },
    async optimize() {
      const { draft, baseline, settings, maxDefenders } = get()
      if (!draft || !baseline) return
      const original = { ...baseline, policy: draft.policy, attackStyle: draft.attackStyle }
      await evaluate<Optimization>('/optimize', 'Searching defender positions…', { original, scenario: draft, maxDefenders, ...settings },
        result => present({
          original: result.reference ?? undefined, edited: result.validation.original, optimized: result.validation.edited,
        }, 'optimized', undefined, result, { original: draft, edited: result.recommended }))
    },
    setTrack(track) {
      if (get().runs[track]) set({ track, replay: true })
    },
    edit: () => set({ replay: false, playing: false }),
    toggle() {
      const { duration, playing, time } = get()
      if (duration <= 0) return
      set({ replay: true, time: time >= duration ? 0 : time, playing: !playing })
    },
    seek: time => set({ time: clamp(time, 0, get().duration), playing: false, replay: true }),
    advance(seconds) {
      const { time, duration, speed } = get()
      const next = Math.min(time + speed * seconds, duration)
      set({ time: next, playing: next < duration })
    },
    setSpeed: speed => set({ speed }),
  }
})
