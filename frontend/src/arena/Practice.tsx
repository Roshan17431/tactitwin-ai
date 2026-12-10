import { useEffect, useMemo, useState } from 'react'
import { request } from '../api'
import { Diagram } from '../components/TrainingStudio'
import { buildDrill } from '../drills'
import type { Drill } from '../drills'
import type { Analytics, Scenario } from '../types'
import { place } from './contract'
import type { Submission } from './contract'

export function Practice({ scenario, entry }: { scenario: Scenario; entry: Submission }) {
  const [open, setOpen] = useState(false)
  const [result, setResult] = useState<Drill | null>()
  const setup = useMemo(() => place(scenario, entry.moves), [scenario, entry.moves])
  useEffect(() => {
    if (!open || result !== undefined) return
    const controller = new AbortController()
    void request<Analytics>('/analytics', { scenario: setup, includeThreat: true }, controller.signal).then(analysis => {
      if (controller.signal.aborted) return
      const drill = buildDrill(setup, 6, 'auto', analysis)
      setResult(drill.evidenceId === entry.spatialEvidence ? drill : null)
    }).catch(() => { if (!controller.signal.aborted) setResult(null) })
    return () => controller.abort()
  }, [entry.spatialEvidence, open, result, setup])
  return <details className="arena-panel arena-practice" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Practice your defence</summary>
    {open && (result === undefined ? <p role="status">Checking tactical evidence…</p>
      : result ? <div className="arena-practice-body">
        <figure className="drill-figure"><Diagram drill={result} markers={result.markers} /></figure>
        <section>
          <h3>{result.name}</h3>
          <p>{result.finding}</p>
          <p>{result.cue}</p>
          <p><strong>Measure</strong> · {result.observation}</p>
          <p className="arena-hint">Training Studio · setup evidence {result.evidenceId}</p>
        </section>
      </div> : <p>There is no matching evidence-linked drill for this placement.</p>)}
  </details>
}
