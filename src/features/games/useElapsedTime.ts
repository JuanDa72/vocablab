/**
 * A tiny stopwatch hook: counts elapsed milliseconds while running.
 *
 * State is updated from an interval (an event source), not derived inside an
 * effect from other state, so it doesn't trip the setState-in-effect lint rule.
 */
import { useCallback, useEffect, useRef, useState } from 'react'

export interface ElapsedTime {
  elapsedMs: number
  running: boolean
  start: () => void
  stop: () => void
  reset: () => void
}

export function useElapsedTime(): ElapsedTime {
  const [elapsedMs, setElapsedMs] = useState(0)
  const [running, setRunning] = useState(false)
  const startedAtRef = useRef<number | null>(null)
  const baseRef = useRef(0)
  const intervalRef = useRef<number | null>(null)

  const clear = () => {
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }

  const start = useCallback(() => {
    if (startedAtRef.current !== null) return
    startedAtRef.current = Date.now()
    setRunning(true)
    clear()
    intervalRef.current = window.setInterval(() => {
      if (startedAtRef.current !== null) {
        setElapsedMs(baseRef.current + (Date.now() - startedAtRef.current))
      }
    }, 200)
  }, [])

  const stop = useCallback(() => {
    if (startedAtRef.current !== null) {
      baseRef.current += Date.now() - startedAtRef.current
      setElapsedMs(baseRef.current)
      startedAtRef.current = null
    }
    setRunning(false)
    clear()
  }, [])

  const reset = useCallback(() => {
    clear()
    startedAtRef.current = null
    baseRef.current = 0
    setElapsedMs(0)
    setRunning(false)
  }, [])

  useEffect(() => clear, [])

  return { elapsedMs, running, start, stop, reset }
}
