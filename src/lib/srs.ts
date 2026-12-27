/**
 * Spaced-repetition helpers (SM-2 ready).
 *
 * Phase 1 only needs default stats and a mastery classifier, but all SRS logic
 * lives here as a pure module so Phase 4 can add the full SM-2 scheduler without
 * touching the UI or the data layer.
 */
import type { MasteryState, WordEntry, WordStats } from '../types'

/** SM-2 starting ease factor. */
export const DEFAULT_EASE_FACTOR = 2.5

/** Fresh stats for a brand-new word: due immediately, never reviewed. */
export function createDefaultStats(now: number = Date.now()): WordStats {
  return {
    reps: 0,
    interval: 0,
    easeFactor: DEFAULT_EASE_FACTOR,
    nextReview: now,
    lapses: 0,
  }
}

/**
 * Mastery thresholds (documented so the UI and future phases stay consistent):
 * - "Nuevo":      reps === 0            — never answered correctly yet.
 * - "Aprendiendo": reps >= 1 and interval < MASTERED_INTERVAL_DAYS.
 * - "Dominado":    interval >= MASTERED_INTERVAL_DAYS — spacing out comfortably.
 *
 * Using the interval (not just reps) means a word only counts as mastered once
 * SM-2 has pushed its review spacing past three weeks.
 */
export const MASTERED_INTERVAL_DAYS = 21

export function getMasteryState(entry: WordEntry): MasteryState {
  const { reps, interval } = entry.stats
  if (reps === 0) return 'Nuevo'
  if (interval >= MASTERED_INTERVAL_DAYS) return 'Dominado'
  return 'Aprendiendo'
}

/** All mastery states in display order, for building filters. */
export const MASTERY_STATES: readonly MasteryState[] = ['Nuevo', 'Aprendiendo', 'Dominado']
