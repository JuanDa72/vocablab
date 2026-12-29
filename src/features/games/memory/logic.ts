/**
 * Pure logic for the Memoria (flip-card / concentration) game.
 *
 * No React, no Dexie, no DOM — just functions over WordEntry[] that build a
 * shuffled board of paired cards and answer "do these two cards match?". The
 * component holds the UI state (which cards are flipped) and calls these.
 */
import type { WordEntry } from '../../../types'
import { shuffle } from '../../../lib/shuffle'
import { pickWord } from '../../../lib/weightedPick'

/** Which language a card shows. */
export type CardFace = 'english' | 'spanish'

/** One tile on the board. `pairId` is the word id both tiles of a pair share. */
export interface MemoryCard {
  /** Unique per tile (so React keys are stable even for the two tiles of a pair). */
  id: string
  /** Shared by the two tiles that form a pair (the word's id). */
  pairId: string
  face: CardFace
  /** Text shown when the tile is face-up. */
  text: string
}

/** Supported board sizes, expressed as pair counts. */
export const BOARD_SIZES = [
  { id: '4x3', label: '4 × 3', pairs: 6 },
  { id: '4x4', label: '4 × 4', pairs: 8 },
] as const

export type BoardSizeId = (typeof BOARD_SIZES)[number]['id']

export const DEFAULT_BOARD_SIZE: BoardSizeId = '4x4'

/** Pairs required for a given board size. */
export function pairsForSize(size: BoardSizeId): number {
  return BOARD_SIZES.find((s) => s.id === size)?.pairs ?? 6
}

/**
 * Largest board size the vocabulary can fill, or null when there aren't even
 * enough words for the smallest board. Lets the UI fall back gracefully.
 */
export function largestAffordableSize(wordCount: number): BoardSizeId | null {
  const affordable = BOARD_SIZES.filter((s) => wordCount >= s.pairs)
  const last = affordable.at(-1)
  return last ? last.id : null
}

/** Minimum words any board needs (the smallest option). */
export const MIN_WORDS_MEMORY = BOARD_SIZES[0].pairs

/**
 * Build a shuffled board for `pairs` pairs drawn from `words`. Words are chosen
 * with `pickWord` (unique, optionally biased toward difficult ones) and each
 * yields two tiles (english + spanish). Returns fewer pairs only if the
 * vocabulary is too small. `rng` is injectable for tests.
 */
export function buildBoard(
  words: readonly WordEntry[],
  pairs: number,
  options: { prioritizeDifficult?: boolean; rng?: () => number } = {},
): MemoryCard[] {
  const { prioritizeDifficult = false, rng = Math.random } = options
  const chosen = pickUniqueWords(words, pairs, prioritizeDifficult, rng)

  const tiles: MemoryCard[] = []
  for (const word of chosen) {
    tiles.push({ id: `${word.id}:en`, pairId: word.id, face: 'english', text: word.english })
    tiles.push({ id: `${word.id}:es`, pairId: word.id, face: 'spanish', text: word.spanish })
  }
  return shuffle(tiles, rng)
}

/** Draw up to `count` distinct words using the weighted picker. */
export function pickUniqueWords(
  words: readonly WordEntry[],
  count: number,
  prioritizeDifficult = false,
  rng: () => number = Math.random,
): WordEntry[] {
  const pool = words.slice()
  const chosen: WordEntry[] = []
  const target = Math.min(count, pool.length)
  while (chosen.length < target && pool.length > 0) {
    const picked = pickWord(pool, prioritizeDifficult, rng)
    if (!picked) break
    chosen.push(picked)
    const idx = pool.findIndex((w) => w.id === picked.id)
    if (idx >= 0) pool.splice(idx, 1)
  }
  return chosen
}

/**
 * Two tiles match when they belong to the same pair but show opposite faces
 * (an english tile paired with its spanish tile), never a tile with itself.
 */
export function isMatch(a: MemoryCard, b: MemoryCard): boolean {
  return a.id !== b.id && a.pairId === b.pairId && a.face !== b.face
}
