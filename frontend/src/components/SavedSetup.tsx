import { useState } from 'react'
import { Bookmark, FolderOpen } from 'lucide-react'
import { decodeSetup, encodeSetup, setupKey } from '../saved'
import { useStudio } from '../store'
import type { Scenario } from '../types'

export function SavedSetup({ scenario }: { scenario: Scenario }) {
  const [message, setMessage] = useState<string | null>(null)
  const settings = useStudio(state => state.settings)
  const baseline = useStudio(state => state.baseline)
  const restore = useStudio(state => state.restore)
  function save() {
    try {
      localStorage.setItem(setupKey(scenario), encodeSetup(scenario, settings))
      setMessage('Setup saved on this browser.')
    } catch {
      setMessage('Browser storage is unavailable.')
    }
  }
  function load() {
    if (!baseline) return
    try {
      const saved = localStorage.getItem(setupKey(baseline))
      if (!saved) {
        setMessage('This scenario has no saved setup.')
        return
      }
      const result = decodeSetup(saved, baseline)
      restore(result.scenario, result.settings)
      setMessage('Saved setup loaded.')
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Could not load the saved setup.')
    }
  }
  return <div className="saved-setup">
    <div><button className="button compact" onClick={save}><Bookmark size={13} /> Save setup</button>
      <button className="button compact" onClick={load}><FolderOpen size={13} /> Load saved setup</button></div>
    {message && <p className="hint" role="status">{message}</p>}
  </div>
}
