/**
 * Pure logic for Emparejamiento rápido (match two columns against the clock).
 *
 * No React / DOM. Builds a round from WordEntry[] (two independently shuffled
 * columns) and scores a connection attempt. The component owns the timer and
 * which items are currently selected.
 */
import type { WordEntry } from '../../../types'
import { shuffle } from '../../../lib/shuffle'
import { pickUniqueWords } from '../memory/logic'

/** Seconds on the countdown clock. */
export const MATCH_DURATION_SECONDS = 60

/** Pairs dealt per batch. */
export const MATCH_PAIRS_PER_BATCH = 6

/** Minimum words the game needs (one full batch). */
export const MIN_WORDS_MATCH = MATCH_PAIRS_PER_BATCH

/** Points awarded for a correct pair, before the streak bonus. */
export const MATCH_BASE_POINTS = 10

/** A single item shown in a column. `pairId` links the two columns. */
export interface MatchItem {
  id: string
  pairId: string
  text: string
}

/** One batch: the two columns to display. */
export interface MatchBatch {
  left: MatchItem[]
  right: MatchItem[]
}

/**
 * Build a batch of up to `pairs` pairs from `words`. Left column = english,
 * right column = spanish, each shuffled independently so positions don't line
 * up. `rng` injectable for tests.
 */
export function buildBatch(
  words: readonly WordEntry[],
  pairs: number = MATCH_PAIRS_PER_BATCH,
  options: { prioritizeDifficult?: boolean; rng?: () => number } = {},
): MatchBatch {
  const { prioritizeDifficult = false, rng = Math.random } = options
  const chosen = pickUniqueWords(words, pairs, prioritizeDifficult, rng)

  const left: MatchItem[] = chosen.map((w) => ({
    id: `${w.id}:en`,
    pairId: w.id,
    text: w.english,
  }))
  const right: MatchItem[] = chosen.map((w) => ({
    id: `${w.id}:es`,
    pairId: w.id,
    text: w.spanish,
  }))

  return { left: shuffle(left, rng), right: shuffle(right, rng) }
}

/**
 * Build the full sequence of batches covering EVERY word exactly once. The pool
 * is shuffled once, then sliced into batches of `pairs` (the last batch may be
 * smaller). The game plays through all of them; clearing them all is a win.
 * `rng` injectable for tests.
 */
export function buildBatchSequence(
  words: readonly WordEntry[],
  pairs: number = MATCH_PAIRS_PER_BATCH,
  options: { prioritizeDifficult?: boolean; rng?: () => number } = {},
): MatchBatch[] {
  const { prioritizeDifficult = false, rng = Math.random } = options
  const order = pickUniqueWords(words, words.length, prioritizeDifficult, rng)

  const batches: MatchBatch[] = []
  for (let i = 0; i < order.length; i += pairs) {
    const slice = order.slice(i, i + pairs)
    const left: MatchItem[] = slice.map((w) => ({ id: `${w.id}:en`, pairId: w.id, text: w.english }))
    const right: MatchItem[] = slice.map((w) => ({ id: `${w.id}:es`, pairId: w.id, text: w.spanish }))
    batches.push({ left: shuffle(left, rng), right: shuffle(right, rng) })
  }
  return batches
}

/** Two items match when they share the same source word. */
export function isPairMatch(left: MatchItem, right: MatchItem): boolean {
  return left.pairId === right.pairId
}

/**
 * Score a correct answer: base points plus a streak bonus (streak counts the
 * current correct answer). Keeps scoring pure so the component just adds it.
 */
export function pointsForCorrect(streakAfter: number): number {
  const bonus = Math.max(0, streakAfter - 1) * 2
  return MATCH_BASE_POINTS + bonus
}
