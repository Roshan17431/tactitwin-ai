import { useEffect, useRef, useState } from 'react'
import { MessagesSquare, Send } from 'lucide-react'
import { answerQuestion, parseQuestion } from '../assistant'
import type { Answer } from '../assistant'
import { useStudio } from '../store'
import type { TrackingClip } from '../types'

const suggestions = [
  'Would a low block work better?',
  'Where is the defensive gap?',
  'Would a faster defender help?',
  'Why did this defender move?',
  'How did the attack paths differ?',
  'What happened in the recorded clip?',
]

export function AssistantPanel({ clip }: { clip?: TrackingClip }) {
  const draft = useStudio(state => state.draft)
  const baseline = useStudio(state => state.baseline)
  const settings = useStudio(state => state.settings)
  const selected = useStudio(state => state.selected)
  const optimization = useStudio(state => state.optimization)
  const branches = useStudio(state => state.branches)
  const pair = useStudio(state => state.pair)
  const pairModel = useStudio(state => state.optimization?.validation.original.model ?? state.runs.edited?.model)
  const adapter = optimization?.validation.original.model.evidenceId
  const scope = JSON.stringify([draft, baseline, settings, selected, pair, pairModel?.evidenceId,
    adapter, branches?.edited.model.evidenceId, clip?.id])
  const [open, setOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [result, setResult] = useState<{ scope: string; answer: Answer }>()
  const [pending, setPending] = useState<{ scope: string; signal: AbortSignal }>()
  const active = useRef<{ tag: string; controller: AbortController } | null>(null)
  const cache = useRef(new Map<string, Answer>())
  const busy = pending?.scope === scope && !pending.signal.aborted
  useEffect(() => () => {
    active.current?.controller.abort()
    active.current = null
    cache.current.clear()
  }, [scope])

  function cancel() {
    active.current?.controller.abort()
    active.current = null
    setPending(undefined)
  }

  async function ask(text: string) {
    if (!draft || !baseline || !text.trim()) return
    const intent = parseQuestion(text)
    const tag = JSON.stringify(intent)
    if (active.current?.tag === tag) return
    cancel()
    setQuestion(text)
    const stored = cache.current.get(tag)
    if (stored) {
      setResult({ scope, answer: stored })
      return
    }
    const controller = new AbortController()
    active.current = { tag, controller }
    setPending({ scope, signal: controller.signal })
    setResult(undefined)
    try {
      const answer = await answerQuestion(intent, { draft, baseline, settings, selected, optimization, branches, pair,
        pairSettings: pairModel && { seed: pairModel.seed, trials: pairModel.trials, horizon: pairModel.horizon }, clip }, controller.signal)
      if (controller.signal.aborted) return
      if (cache.current.size >= 6) {
        const oldest = cache.current.keys().next().value
        if (oldest) cache.current.delete(oldest)
      }
      cache.current.set(tag, answer)
      setResult({ scope, answer })
    } catch (error) {
      if (!controller.signal.aborted) setResult({ scope, answer: {
        title: 'Analysis unavailable', lines: [error instanceof Error ? error.message : 'Try the question again.'],
      } })
    } finally {
      if (active.current?.controller === controller) {
        active.current = null
        setPending(undefined)
      }
    }
  }

  return <section className="panel tracking-panel assistant-panel" aria-labelledby="assistant-title">
    <div className="panel-title desk-heading">
      <div><h2 id="assistant-title"><MessagesSquare size={16} /> Ask the coach</h2><p className="desk-purpose">Ask about a pass, a defensive gap or a strategy. Each answer draws on the current setup or a local run.</p></div>
      <button className="button compact" aria-expanded={open} onClick={() => { cancel(); setOpen(!open) }}>
        {open ? 'Hide assistant' : 'Open assistant'}
      </button>
    </div>
    {open && <div className="tracking-content">
      <p className="hint">Choose a question or type your own. Opening the evidence link takes you to the supporting analysis.</p>
      <div className="tracking-actions">{suggestions.map(prompt => <button className="button compact" key={prompt}
        onClick={() => void ask(prompt)}>{prompt}</button>)}</div>
      <form className="tracking-actions assistant-form" onSubmit={event => { event.preventDefault(); void ask(question) }}>
        <input type="text" aria-label="Coaching question" value={question} maxLength={180}
          onChange={event => setQuestion(event.target.value)} placeholder="Ask a tactical question" required />
        <button type="submit" className="button primary" disabled={busy || !question.trim()}><Send size={14} /> Ask</button>
        {busy && <button type="button" className="button" onClick={cancel}>Cancel question</button>}
      </form>
      {busy && <p className="hint" role="status">Checking simulator evidence…</p>}
      {result?.scope === scope && <section className="assistant-answer" role="status" aria-label="Coach answer">
        <h3>{result.answer.title}</h3>
        {result.answer.lines.map((line, index) => <p key={index}>{line}</p>)}
        {result.answer.evidence && <a href={`#${result.answer.evidence.anchor}`}>Evidence · {result.answer.evidence.id}</a>}
      </section>}
    </div>}
  </section>
}
