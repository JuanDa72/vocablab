/**
 * In-memory "practice round" over a list of words.
 *
 * A round lets the user retire words they feel confident about so they stop
 * appearing, WITHOUT deleting anything from the database or touching SRS stats.
 * Retiring is always optional: getting a word right does not remove it unless
 * the user chooses to. When every word is retired the round is finished and the
 * caller can offer a restart.
 *
 * Shared by the roulette and listening modes.
 */
import { useCallback, useMemo, useState } from 'react'
import type { WordEntry } from '../../types'

export interface UseRoundResult {
  /** Words still in play (not retired). */
  remaining: WordEntry[]
  /** The set of retired word ids (for rendering per-word state in a list). */
  retiredIds: ReadonlySet<string>
  /** How many words the user has retired this round. */
  retiredCount: number
  /** Total words the round started with. */
  total: number
  /** True once every word has been retired. */
  finished: boolean
  /** Retire a word from the current round (idempotent). */
  retire: (id: string) => void
  /** Bring a single retired word back into play (idempotent). */
  reactivate: (id: string) => void
  /** Toggle a word between retired and active. */
  toggle: (id: string) => void
  /** Bring every word back and start over. */
  reset: () => void
}

/**
 * @param words The full source list (e.g. from `useWords`). The round reacts to
 *              it: added/removed words update `remaining` on the next render.
 */
export function useRound(words: WordEntry[]): UseRoundResult {
  const [retiredIds, setRetiredIds] = useState<ReadonlySet<string>>(() => new Set())

  const remaining = useMemo(
    () => words.filter((w) => !retiredIds.has(w.id)),
    [words, retiredIds],
  )

  const retire = useCallback((id: string) => {
    setRetiredIds((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }, [])

  const reactivate = useCallback((id: string) => {
    setRetiredIds((prev) => {
      if (!prev.has(id)) return prev
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }, [])

  const toggle = useCallback((id: string) => {
    setRetiredIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const reset = useCallback(() => {
    setRetiredIds(new Set())
  }, [])

  // Only "finished" once there were words to begin with and all are retired.
  const finished = words.length > 0 && remaining.length === 0

  return {
    remaining,
    retiredIds,
    retiredCount: retiredIds.size,
    total: words.length,
    finished,
    retire,
    reactivate,
    toggle,
    reset,
  }
}
