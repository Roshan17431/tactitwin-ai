import { request } from './api'
import { points, rate } from './format'
import { attribute, profileAttributes } from './profiles'
import { attackNames, policyNames } from './saved'
import type {
  Analytics, AttackStyle, BranchAnalysis, Comparison, Optimization, Player, Policy, RecordedEvent, RunSettings,
  Scenario, SetupPair, StrategyEvaluation, TrackingClip,
} from './types'

type Intent =
  | { kind: 'strategy'; policy?: Policy; attackStyle?: AttackStyle }
  | { kind: 'profile'; query: string }
  | { kind: 'gap' | 'optimization' | 'paths' | 'source' | 'threat' }
  | { kind: 'clarify'; message: string }

export interface Answer {
  title: string
  lines: string[]
  evidence?: { id: string; anchor: string }
}

interface Context {
  draft: Scenario
  baseline: Scenario
  settings: RunSettings
  selected: string
  optimization?: Optimization
  branches?: BranchAnalysis
  pair?: SetupPair
  pairSettings?: RunSettings
  clip?: TrackingClip
}

const policies: [RegExp, Policy][] = [
  [/\b(low block|deep block|sit(?:ting)? deeper|drop deeper)\b/, 'low-block'],
  [/\b(high press|high pressing|press higher|pressing high)\b/, 'press'],
  [/\b(zonal|zone marking|mark zones)\b/, 'zonal'],
  [/\b(man marking|man to man|mark players)\b/, 'man-marking'],
  [/\b(balanced|default defence|default defense)\b/, 'balanced'],
]
const attacks: [RegExp, AttackStyle][] = [
  [/\b(counterattack|counter attack|counter more directly|direct attack)\b/, 'direct'],
  [/\b(controlled possession|keep possession|possession play)\b/, 'possession'],
]

const normalize = (text: string) => text.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  .replace(/[‐‑–—-]/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

export function parseQuestion(text: string): Intent {
  const raw = text.trim()
  const query = normalize(raw)
  if (!query || raw.length > 180 || /https?:|<|>|\x60|\b(ignore|execute|fetch|system prompt|shell|curl)\b/i.test(raw)) {
    return { kind: 'clarify', message: 'Ask one football question using the choices below.' }
  }
  const defence = policies.filter(([pattern]) => pattern.test(query))
  const attack = attacks.filter(([pattern]) => pattern.test(query))
  if (defence.length > 1 || attack.length > 1) return { kind: 'clarify', message: 'Name one alternative to compare with the current setup.' }
  const matches: Intent[] = []
  if (defence.length || attack.length) matches.push({ kind: 'strategy', policy: defence[0]?.[1], attackStyle: attack[0]?.[1] })
  if (/\b(faster|speed|acceleration|player profile|selected player|reaction|skill)\b/.test(query)) matches.push({ kind: 'profile', query })
  if (/\b(gap|weakness|dangerous lane|open space|pitch control)\b/.test(query)) matches.push({ kind: 'gap' })
  if (/\b(optimi[sz](?:e|ed|ation|er)|recommendation|defender move|defender moved)\b/.test(query)) matches.push({ kind: 'optimization' })
  if (/\b(threat|compactness)\b/.test(query)) matches.push({ kind: 'threat' })
  if (/\b(paths?|branches|transitions)\b/.test(query)) matches.push({ kind: 'paths' })
  if (/\b(source|recorded|real clip|observed|limitations|data quality)\b/.test(query)) matches.push({ kind: 'source' })
  if (matches.length === 1) return matches[0]
  return { kind: 'clarify', message: matches.length ? 'This combines several questions. Ask about one tactic or source at a time.'
    : 'Try a question about a strategy, player profile, gap, threat, optimizer result, path or recorded clip.' }
}

export function sourceAnswer(scenario: Scenario | undefined, events: RecordedEvent[], recorded: boolean): Answer {
  const source = scenario?.tracking
  if (!source) return {
    title: 'Source and limitations',
    lines: ['This setup is synthetic. Import a local clip and select a source frame to ask about recorded observations.',
      'The short-episode model is uncalibrated. Sampling intervals do not capture measurement or model error.'],
  }
  const kind = source.kind === 'observed' ? 'Observed' : 'Synthetic'
  const marker = source.sourceFrame == null ? '' : ` · frame ${source.sourceFrame}`
  const lineage = source.lineage
  const lines = [`${kind} source · ${source.source} · ${source.sourceTime.toFixed(2)} s${marker}.`, source.license]
  if (lineage) lines.push(`Period ${lineage.period} · ${lineage.sourceFrames.length} complete samples · ${lineage.ballFrames} with ball positions · revision ${lineage.revision}.`)
  const available = events.filter(event => event.t >= source.sourceTime)
  if (recorded && available.length) {
    for (const event of available.slice(0, 4)) {
      lines.push(`${event.t.toFixed(2)} s · ${event.type}${event.subtype ? ` · ${event.subtype}` : ''} · ${event.player ?? event.team}.`)
    }
  } else {
    lines.push('No source event annotations are available from this start frame.')
  }
  lines.push('Recorded observations describe this clip. The simulated continuation runs on its own clock.')
  return { title: 'Source and limitations', lines, evidence: source.sourceFrame == null ? undefined
    : { id: `Source frame ${source.sourceFrame}`, anchor: 'tracking-title' } }
}

function comparisonAnswer(title: string, comparison: Comparison, setup: string, anchor: string): Answer {
  const { original, edited, delta } = comparison
  const { model } = original
  const interval = `${points(delta.interval[0])} to ${points(delta.interval[1])}`
  const result = delta.interval[0] <= 0 && delta.interval[1] >= 0 ? 'The paired interval includes zero.'
    : delta.goalRate < 0 ? 'The variant conceded fewer goals in these simulations.' : 'The variant conceded more goals in these simulations.'
  return {
    title,
    lines: [setup, `Simulated attack goals ${rate(original.metrics.goalRate)} → ${rate(edited.metrics.goalRate)} (${points(delta.goalRate)}).`,
      `Paired 95% interval ${interval} · ${model.trials} trials · seed ${model.seed} · ${model.horizon} s. ${result}`,
      'Sampling uncertainty is conditional on the uncalibrated model and inputs.'],
    evidence: { id: edited.model.evidenceId ?? 'Paired API result', anchor },
  }
}

function findPlayer(people: Player[], selected: string, query: string) {
  const tokens = ` ${query} `
  const named = people.filter(player => [player.id, player.name, player.name.split(' ').at(-1) ?? '']
    .some(alias => normalize(alias).length > 1 && tokens.includes(` ${normalize(alias)} `)))
  if (named.length > 1) return undefined
  if (named.length === 1) return named[0]
  if (/\b[a-b]\d{1,2}\b/.test(query)) return undefined
  return people.find(player => player.id === selected)
}

const tools = {
  async strategy(context: Context, intent: Extract<Intent, { kind: 'strategy' }>, signal: AbortSignal) {
    const choice = { policy: intent.policy ?? context.draft.policy, attackStyle: intent.attackStyle ?? context.draft.attackStyle ?? 'standard' }
    const result = await request<StrategyEvaluation>('/strategy', { ...context.settings, scenario: context.draft, variants: [choice] }, signal)
    const variant = result.variants[0]
    return comparisonAnswer('Paired strategy comparison', { original: result.original, edited: variant.simulation, delta: variant.delta },
      `${policyNames[context.draft.policy]} / ${attackNames[context.draft.attackStyle ?? 'standard']} → ${policyNames[choice.policy]} / ${attackNames[choice.attackStyle]}. Starting positions and player attributes are shared.`,
      'strategy-title')
  },
  async profile(context: Context, query: string, signal: AbortSignal): Promise<Answer> {
    const { draft, baseline, selected, settings } = context
    const player = findPlayer(draft.players, selected, query)
    if (!player) return { title: 'Choose one player', lines: ['Select a player on the pitch or name a unique player ID.'] }
    const source = baseline.players.find(item => item.id === player.id) ?? player
    const variants = profileAttributes.filter(key => attribute(source, key) !== attribute(player, key))
    const speed = /\b(faster|speed)\b/.test(query) || !variants.length
    let original = draft
    let edited = draft
    let description = ''
    if (speed) {
      const next = Math.min(9, player.maxSpeed + 1)
      if (next === player.maxSpeed) return { title: 'Speed is at the model limit', lines: [`${player.name} is already at 9 m/s.`] }
      edited = { ...draft, players: draft.players.map(item => item.id === player.id ? { ...item, maxSpeed: next } : item) }
      description = `${player.name} (${player.id}) · assumed top speed ${player.maxSpeed.toFixed(1)} → ${next.toFixed(1)} m/s.`
    } else {
      const valid = variants.filter(key => key !== 'maxSpeed' || source.maxSpeed >= Math.hypot(player.vx, player.vy))
      if (!valid.length) return { title: 'Profile needs a valid starting speed', lines: ['The reference speed is below the current starting velocity.'] }
      original = { ...draft, players: draft.players.map(item => item.id === player.id ? {
        ...item, ...Object.fromEntries(valid.map(key => [key, attribute(source, key)])),
      } : item) }
      description = `${player.name} (${player.id}) · ${valid.length} edited profile ${valid.length === 1 ? 'attribute' : 'attributes'} checked against the reference values.`
    }
    const result = await request<Comparison>('/compare', { ...settings, original, edited }, signal)
    return comparisonAnswer('Paired player-profile comparison', result, description, 'selection-title')
  },
  async gap(context: Context, signal: AbortSignal): Promise<Answer> {
    const data = await request<Analytics>('/analytics', { scenario: context.draft }, signal)
    const gap = data.gaps[0]
    const lane = data.lanes.filter(item => (item.end.x - item.start.x) * context.draft.direction > 0)
      .sort((a, b) => a.risk - b.risk)[0]
    const name = (id: string) => context.draft.players.find(player => player.id === id)?.name ?? id
    const lines = []
    if (gap) lines.push(`Largest highlighted gap: ${Math.round(gap.area)} m² near (${gap.center.x.toFixed(1)}, ${gap.center.y.toFixed(1)}) m. Nearest defender: ${name(gap.nearestDefender)}.`)
    if (lane) lines.push(`Least contested forward lane targets ${name(lane.target)} · interception score ${lane.risk.toFixed(2)} · closest interceptor ${name(lane.interceptor)}.`)
    if (!lines.length) lines.push('The current setup has no detected gap or eligible forward lane.')
    lines.push('This is a starting-snapshot arrival-time heuristic.')
    return { title: 'Defensive space', lines, evidence: { id: data.evidenceId ?? 'Spatial analysis v2', anchor: 'pitch-title' } }
  },
  async threat(context: Context, signal: AbortSignal): Promise<Answer> {
    const data = await request<Analytics>('/analytics', { scenario: context.draft, includeThreat: true }, signal)
    const reading = data.threat
    if (!reading) return { title: 'Threat evidence unavailable', lines: ['Open Threat and space to retry.'] }
    const region = reading.regions[0]
    const lane = reading.lane
    return {
      title: 'Starting threat and spacing',
      lines: [
        `Attacker-controlled area ${reading.attackArea.toFixed(1)} m². Defence outfield RMS spread ${reading.compactness.B.rms?.toFixed(1) ?? 'unavailable'} m.`,
        ...(region ? [`Largest connected high-score region ${region.area.toFixed(1)} m², mean proxy ${region.mean.toFixed(2)}.`] : []),
        ...(lane ? [`Accessible forward lane to ${lane.target} · ${lane.margin.toFixed(2)} s margin.`] : []),
        'The proxy combines geometry, control and pass access. It has no goal-probability calibration.',
      ],
      evidence: { id: data.evidenceId ?? 'Threat proxy', anchor: 'threat-title' },
    }
  },
  optimization(context: Context): Answer {
    const opt = context.optimization
    if (!opt) return { title: 'Run an optimization first', lines: ['The current setup has no independent optimizer result.'] }
    const { original } = opt.validation
    const decision = opt.accepted ? opt.moves.map(move => {
      const name = context.draft.players.find(p => p.id === move.id)?.name ?? move.id
      return `${name} (${move.id}) moves ${Math.hypot(move.to.x - move.origin.x, move.to.y - move.origin.y).toFixed(1)} m.`
    }).join(' ') : 'Keep the current setup. The leading search option did not pass the independent threshold.'
    return {
      title: 'Optimizer evidence', lines: [decision,
        `Fresh-bank attack goals ${rate(original.metrics.goalRate)} → ${rate(opt.attemptedMetrics.goalRate)} (${points(opt.attemptedDelta.goalRate)}).`,
        `Paired 95% interval ${points(opt.attemptedDelta.interval[0])} to ${points(opt.attemptedDelta.interval[1])} · ${original.model.trials} trials · validation seed ${original.model.seed}.`],
      evidence: { id: original.model.evidenceId ?? 'Independent validation', anchor: 'comparison-title' },
    }
  },
  async paths(context: Context, signal: AbortSignal): Promise<Answer> {
    const result = context.branches ?? (context.pair
      ? await request<BranchAnalysis>('/branches', { ...(context.pairSettings ?? context.settings), ...context.pair }, signal)
      : undefined)
    if (!result) return { title: 'Run a paired comparison first', lines: ['The path analysis needs a shared trial bank.'] }
    const model = result.edited.model
    const group = result.edited.groups[0]
    return {
      title: 'Sampled attack paths', lines: [
        ...(group ? [`Most frequent variant group: ${group.outcome}, ${group.action.toLowerCase()} · ${group.count} of ${model.trials} trials.`] : []),
        `Paired transitions · Goal to turnover ${result.transitions.goal.turnover} · Turnover to goal ${result.transitions.turnover.goal} · Seed ${model.seed}.`,
        'These frequencies summarize simulated paths. The replay examples represent individual trial draws.',
      ], evidence: { id: model.evidenceId ?? 'Paired path analysis', anchor: 'branches-title' },
    }
  },
}

export async function answerQuestion(intent: Intent, context: Context, signal: AbortSignal): Promise<Answer> {
  switch (intent.kind) {
    case 'clarify': return { title: 'Clarify the question', lines: [intent.message] }
    case 'strategy': return tools.strategy(context, intent, signal)
    case 'profile': return tools.profile(context, intent.query, signal)
    case 'gap': return tools.gap(context, signal)
    case 'threat': return tools.threat(context, signal)
    case 'optimization': return tools.optimization(context)
    case 'paths': return tools.paths(context, signal)
    case 'source': return sourceAnswer(context.draft, context.clip?.events ?? [], !!context.clip)
  }
}
