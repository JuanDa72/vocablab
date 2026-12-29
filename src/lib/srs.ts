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

/** SM-2 ease factor never drops below this floor. */
export const MIN_EASE_FACTOR = 1.3

const DAY_MS = 24 * 60 * 60 * 1000

/** Answer quality for SM-2: 0 (blackout) … 5 (perfect recall). */
export type ReviewQuality = 0 | 1 | 2 | 3 | 4 | 5

/**
 * Real SM-2 scheduler (pure). Given the current stats and the answer `quality`
 * (0–5), returns the next stats. Standard SuperMemo-2:
 *
 *   Ease factor update (always applied):
 *     EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
 *   clamped so EF' >= 1.3.
 *
 *   Failure (q < 3): the card lapsed.
 *     reps = 0, interval = 1 day (due tomorrow), lapses += 1.
 *
 *   Success (q >= 3): advance the repetition.
 *     reps += 1
 *     interval = 1   if reps === 1
 *              = 6   if reps === 2
 *              = round(previousInterval * EF')   otherwise
 *
 *   nextReview = now + interval * one day.
 *
 * Note: the EF update uses the pre-answer EF, as in the canonical algorithm.
 */
export function review(
  stats: WordStats,
  quality: ReviewQuality,
  now: number = Date.now(),
): WordStats {
  const q = quality
  const nextEase = Math.max(
    MIN_EASE_FACTOR,
    stats.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)),
  )

  if (q < 3) {
    return {
      reps: 0,
      interval: 1,
      easeFactor: nextEase,
      lapses: stats.lapses + 1,
      nextReview: now + 1 * DAY_MS,
    }
  }

  const reps = stats.reps + 1
  let interval: number
  if (reps === 1) interval = 1
  else if (reps === 2) interval = 6
  else interval = Math.max(1, Math.round(stats.interval * nextEase))

  return {
    reps,
    interval,
    easeFactor: nextEase,
    lapses: stats.lapses,
    nextReview: now + interval * DAY_MS,
  }
}

/**
 * Semantic quality values so callers map user actions, not raw numbers.
 * - KNOWN  → the user recalled it well (roulette "La sé", a correct cloze).
 * - AGAIN  → the user wants it again soon / failed (roulette "Repasar", a wrong cloze).
 */
export const REVIEW_QUALITY = {
  KNOWN: 5,
  AGAIN: 2,
} as const satisfies Record<string, ReviewQuality>

/** "La sé" / correct answer → high-quality review. */
export function reviewCorrect(stats: WordStats, now: number = Date.now()): WordStats {
  return review(stats, REVIEW_QUALITY.KNOWN, now)
}

/** "Repasar" / wrong answer → low-quality review (lapse). */
export function reviewWrong(stats: WordStats, now: number = Date.now()): WordStats {
  return review(stats, REVIEW_QUALITY.AGAIN, now)
}
