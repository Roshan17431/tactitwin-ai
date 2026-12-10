import { useEffect } from 'react'
import { useStudio } from './store'
import type { Frame, Point } from './types'

function blend(a: Point, b: Point, amount: number) {
  return { x: a.x + (b.x - a.x) * amount, y: a.y + (b.y - a.y) * amount }
}

export function frameAt(frames: Frame[], t: number): Frame | undefined {
  const first = frames[0]
  const last = frames.at(-1)
  if (!first || !last || t <= first.t) return first
  if (t >= last.t) return last
  let low = 0
  let high = frames.length - 1
  while (high - low > 1) {
    const mid = (low + high) >>> 1
    if (frames[mid].t <= t) low = mid
    else high = mid
  }
  const a = frames[low]
  const b = frames[high]
  const fraction = (t - a.t) / (b.t - a.t)
  return {
    t,
    players: a.players.map((player, index) => ({ ...player, ...blend(player, b.players[index], fraction) })),
    ball: { ...a.ball, ...blend(a.ball, b.ball, fraction) },
  }
}

export function PlaybackClock() {
  const playing = useStudio(state => state.playing)
  useEffect(() => {
    if (!playing) return
    let lastTime: number | undefined
    let handle: number
    function pump(now: number) {
      if (lastTime !== undefined) useStudio.getState().advance(Math.min(0.1, (now - lastTime) / 1000))
      lastTime = now
      if (useStudio.getState().playing) handle = requestAnimationFrame(pump)
    }
    handle = requestAnimationFrame(pump)
    return () => cancelAnimationFrame(handle)
  }, [playing])
  return null
}
