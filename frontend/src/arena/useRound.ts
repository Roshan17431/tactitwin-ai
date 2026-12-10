import { useEffect, useRef, useState } from 'react'
import { request } from '../api'
import type { Pool, RoundView, Target } from './contract'

const route = '/arena/challenges'

export function useRound() {
  const [round, setRound] = useState<RoundView>()
  const [fingerprint, setFingerprint] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const inFlight = useRef(false)
  const activeId = useRef<string | undefined>(undefined)
  const roundId = round?.manifest.id
  const operation = round?.operation

  useEffect(() => {
    if (!roundId || !operation) return
    const controller = new AbortController()
    let timer: number
    async function poll() {
      try {
        const next = await request<RoundView>(`${route}/${roundId}`, undefined, controller.signal)
        if (controller.signal.aborted || activeId.current !== roundId) return
        // A status request may finish after the user has requested cancellation.
        setRound(current => !current?.operation || (current.stopping && next.operation && !next.stopping) ? current : next)
        if (!inFlight.current) setError('')
        if (!next.operation) return
      } catch (cause) {
        if (controller.signal.aborted || activeId.current !== roundId) return
        const message = cause instanceof Error ? cause.message : 'Cannot reach the local Arena.'
        setError(message)
        if (message.includes('expired')) {
          setRound(current => current && { ...current, operation: null, state: 'error', stopping: false })
          return
        }
      }
      timer = window.setTimeout(poll, 280)
    }
    timer = window.setTimeout(poll, 180)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [roundId, operation])

  async function transact(action: () => Promise<void>) {
    if (inFlight.current) return
    inFlight.current = true
    setPending(true)
    setError('')
    try {
      await action()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The local Arena action failed.')
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  function create(pool: Pool) {
    return transact(async () => {
      const next = await request<RoundView>(route, { pool })
      activeId.current = next.manifest.id
      setFingerprint(next.commitment)
      setRound(next)
    })
  }

  function update(path: string, payload: unknown = {}) {
    return transact(async () => {
      if (!roundId) return
      const next = await request<RoundView>(`${route}/${roundId}/${path}`, payload)
      if (activeId.current === roundId) setRound(next)
    })
  }

  function lock(moves: Target[]) {
    return transact(async () => {
      if (!roundId) return
      const next = await request<RoundView>(`${route}/${roundId}/submit-human`, { moves })
      if (activeId.current !== roundId) return
      setRound(next)
      const designing = await request<RoundView>(`${route}/${roundId}/submit-machine`, {})
      if (activeId.current === roundId) setRound(designing)
    })
  }

  function reset() {
    if (inFlight.current || operation) return
    activeId.current = undefined
    setFingerprint('')
    setError('')
    setRound(undefined)
  }

  return { round, fingerprint, pending, error, create, lock, reset,
    design: () => update('submit-machine'), evaluate: () => update('evaluate'), cancel: () => update('cancel') }
}
