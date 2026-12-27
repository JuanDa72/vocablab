/**
 * Core domain types for VocabLab.
 *
 * These shapes are the contract shared across every phase (vocabulary CRUD now;
 * roulette, dictation, cloze and SM-2 spaced repetition later). Keep them stable.
 */

/** A single example sentence with the word blanked out for cloze/dictation modes. */
export interface ExampleSentence {
  /** Full sentence, e.g. "I need to ___ the report by Friday." */
  sentence: string
  /** The word that fills the blank, e.g. "submit". */
  blankWord: string
}

/**
 * Spaced-repetition statistics. SM-2 compatible: the algorithm itself lands in
 * Phase 4, but the shape is fixed now so stored data needs no migration.
 */
export interface WordStats {
  /** Number of successful repetitions in a row. */
  reps: number
  /** Current interval in days until the next review. */
  interval: number
  /** SM-2 ease factor. Starts at 2.5, never drops below 1.3. */
  easeFactor: number
  /** Epoch millis of the next scheduled review. */
  nextReview: number
  /** How many times the card has been forgotten (quality < 3). */
  lapses: number
}

/** A vocabulary entry. `id` is a UUID produced with crypto.randomUUID(). */
export interface WordEntry {
  id: string
  english: string
  spanish: string
  definition?: string
  exampleSentences: ExampleSentence[]
  tags: string[]
  stats: WordStats
}

/** Mastery buckets derived from `stats` (see src/lib/srs.ts). */
export type MasteryState = 'Nuevo' | 'Aprendiendo' | 'Dominado'
