import { useEffect, useMemo, useState } from 'react'
import { Crosshair, MessageSquareText } from 'lucide-react'
import { request } from '../api'
import { buildCoach } from '../coach'
import { useStudio } from '../store'
import type { Analytics, Scenario } from '../types'

type Sources = { before: Scenario; after: Scenario }

export function CoachPanel({ onFocus }: { onFocus: () => void }) {
  const comparison = useStudio(state => state.comparison)
  const optimization = useStudio(state => state.optimization)
  const pair = useStudio(state => state.pair)
  const baseline = useStudio(state => state.baseline)
  const draft = useStudio(state => state.draft)
  const select = useStudio(state => state.select)
  const setTrack = useStudio(state => state.setTrack)
  const evaluation = optimization?.validation ?? comparison
  const [spatial, setSpatial] = useState<{ sources: Sources; before: Analytics; after?: Analytics }>()
  const sources = useMemo<Sources | undefined>(() => {
    if (!evaluation || !baseline || !draft) return undefined
    if (pair) return { before: pair.original, after: pair.edited }
    return optimization ? { before: draft, after: optimization.recommended }
      : { before: { ...baseline, policy: draft.policy }, after: draft }
  }, [evaluation, baseline, draft, optimization, pair])
  useEffect(() => {
    if (!sources) return
    const controller = new AbortController()
    const before = request<Analytics>('/analytics', { scenario: sources.before }, controller.signal)
    const after = request<Analytics>('/analytics', { scenario: sources.after }, controller.signal)
    void Promise.all([before, after]).then(([reference, variant]) => {
      if (controller.signal.aborted) return
      setSpatial({ sources, before: reference, after: variant })
    }).catch(() => undefined)
    return () => controller.abort()
  }, [sources])
  const matched = spatial?.sources === sources ? spatial : undefined
  const model = evaluation?.original.model
  const report = buildCoach(evaluation && model ? {
    reference: evaluation.original.metrics,
    variant: optimization?.attemptedMetrics ?? evaluation.edited.metrics,
    delta: optimization?.attemptedDelta ?? evaluation.delta,
    seed: model.seed,
    trials: model.trials,
    validation: optimization ? { accepted: optimization.accepted, moves: optimization.moves } : undefined,
    scenario: draft,
    before: matched?.before,
    after: optimization && !optimization.accepted && optimization.attemptedMoves.length ? undefined : matched?.after,
  } : undefined)

  return <section className="panel results coach" aria-labelledby="coach-title">
    <div className="panel-title"><h2 id="coach-title"><MessageSquareText size={17} /> Tactical coach</h2></div>
    {report.observation && <div className="coach-item"><strong>Observation</strong><p>{report.observation}</p></div>}
    <div className="coach-item"><strong>Recommendation</strong><p>{report.recommendation}</p></div>
    {report.evidence && <div className="coach-item"><strong>Evidence</strong><p>{report.evidence}</p></div>}
    {report.uncertainty && <div className="coach-item"><strong>Uncertainty</strong><p>{report.uncertainty}</p></div>}
    {report.tradeoffs && <div className="coach-item"><strong>Tradeoffs</strong><p>{report.tradeoffs}</p></div>}
    {report.focus && <button className="button compact" onClick={() => {
      if (!report.focus) return
      select(report.focus.id)
      setTrack(report.focus.track)
      onFocus()
      document.getElementById('pitch-title')?.scrollIntoView({ block: 'center' })
    }}><Crosshair size={14} /> Focus on pitch</button>}
  </section>
}
