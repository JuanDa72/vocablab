/**
 * Countdown timer hook. Ticks once per second while running and stops at zero,
 * firing an optional onExpire callback exactly once.
 *
 * Updates come from an interval (an event source) rather than being derived in
 * an effect from other state, keeping clear of the setState-in-effect rule.
 */
import { useCallback, useEffect, useRef, useState } from 'react'

export interface Countdown {
  secondsLeft: number
  running: boolean
  start: () => void
  stop: () => void
  reset: (seconds: number) => void
}

export function useCountdown(initialSeconds: number, onExpire?: () => void): Countdown {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds)
  const [running, setRunning] = useState(false)
  const intervalRef = useRef<number | null>(null)
  const expireRef = useRef(onExpire)

  // Keep the latest callback without reading/writing the ref during render.
  useEffect(() => {
    expireRef.current = onExpire
  }, [onExpire])

  const clear = () => {
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }

  const start = useCallback(() => {
    if (intervalRef.current) return
    setRunning(true)
    intervalRef.current = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clear()
          setRunning(false)
          expireRef.current?.()
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }, [])

  const stop = useCallback(() => {
    clear()
    setRunning(false)
  }, [])

  const reset = useCallback((seconds: number) => {
    clear()
    setSecondsLeft(seconds)
    setRunning(false)
  }, [])

  useEffect(() => clear, [])

  return { secondsLeft, running, start, stop, reset }
}
