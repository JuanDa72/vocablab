/**
 * Pure, testable word-selection helpers shared by the roulette and listening modes.
 *
 * No React, no Dexie — just functions over WordEntry[]. The weighting lets modes
 * optionally bias selection toward less-mastered words using `getMasteryState`.
 */
import type { MasteryState, WordEntry } from '../types'
import { getMasteryState } from './srs'

/**
 * Relative selection weight per mastery state when "priorizar difíciles" is on.
 * Newer / shakier words are more likely to be picked; mastered ones still appear
 * occasionally so review doesn't stop entirely.
 */
export const DIFFICULTY_WEIGHTS: Record<MasteryState, number> = {
  Nuevo: 5,
  Aprendiendo: 3,
  Dominado: 1,
}

/** The weight a single entry contributes, given the weighting mode. */
export function weightFor(entry: WordEntry, prioritizeDifficult: boolean): number {
  if (!prioritizeDifficult) return 1
  return DIFFICULTY_WEIGHTS[getMasteryState(entry)]
}

/**
 * Pick one word. When `prioritizeDifficult` is false the choice is uniform;
 * otherwise it is weighted by mastery. `rng` is injectable for deterministic tests
 * and must return a float in [0, 1). Returns null for an empty list.
 */
export function pickWord(
  words: readonly WordEntry[],
  prioritizeDifficult = false,
  rng: () => number = Math.random,
): WordEntry | null {
  if (words.length === 0) return null
  if (words.length === 1) return words[0] ?? null

  const weights = words.map((w) => weightFor(w, prioritizeDifficult))
  const total = weights.reduce((sum, w) => sum + w, 0)
  if (total <= 0) return words[Math.floor(rng() * words.length)] ?? null

  let threshold = rng() * total
  for (let i = 0; i < words.length; i++) {
    threshold -= weights[i] ?? 0
    if (threshold < 0) return words[i] ?? null
  }
  return words[words.length - 1] ?? null
}

/**
 * Same weighted draw but returns the chosen index (the roulette needs the index
 * to compute the wheel's landing rotation).
 */
export function pickIndex(
  words: readonly WordEntry[],
  prioritizeDifficult = false,
  rng: () => number = Math.random,
): number {
  if (words.length === 0) return -1
  if (words.length === 1) return 0

  const weights = words.map((w) => weightFor(w, prioritizeDifficult))
  const total = weights.reduce((sum, w) => sum + w, 0)
  if (total <= 0) return Math.floor(rng() * words.length)

  let threshold = rng() * total
  for (let i = 0; i < words.length; i++) {
    threshold -= weights[i] ?? 0
    if (threshold < 0) return i
  }
  return words.length - 1
}
