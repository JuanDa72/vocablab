/**
 * First-run seed: 10 example English-Spanish words. Several carry pre-filled
 * exampleSentences (sentence + blankWord) so the later cloze/dictation phases
 * have real data to render. Runs only when the DB is empty.
 */
import { db } from './database'
import { makeWordEntry } from './wordRepository'
import type { NewWordInput } from './wordRepository'
import type { WordEntry } from '../types'

const SEED_WORDS: NewWordInput[] = [
  {
    english: 'submit',
    spanish: 'enviar / entregar',
    definition: 'To send a document or request to someone in authority.',
    tags: ['trabajo', 'verbos'],
    exampleSentences: [
      { sentence: 'I need to submit the report by Friday.', blankWord: 'submit' },
      { sentence: 'Please submit your application before the deadline.', blankWord: 'submit' },
    ],
  },
  {
    english: 'reliable',
    spanish: 'fiable / confiable',
    definition: 'Able to be trusted to do what is expected.',
    tags: ['adjetivos', 'trabajo'],
    exampleSentences: [
      { sentence: 'She is a reliable colleague who never misses a deadline.', blankWord: 'reliable' },
    ],
  },
  {
    english: 'budget',
    spanish: 'presupuesto',
    definition: 'A plan for how to spend an amount of money.',
    tags: ['negocios', 'dinero'],
    exampleSentences: [
      { sentence: 'The team went over budget this quarter.', blankWord: 'budget' },
    ],
  },
  {
    english: 'improve',
    spanish: 'mejorar',
    definition: 'To make or become better.',
    tags: ['verbos'],
    exampleSentences: [
      { sentence: 'Reading every day will improve your vocabulary.', blankWord: 'improve' },
    ],
  },
  {
    english: 'weather',
    spanish: 'clima / tiempo',
    definition: 'The state of the atmosphere at a place and time.',
    tags: ['vida-diaria', 'naturaleza'],
    exampleSentences: [
      { sentence: 'The weather is lovely today, so let us walk.', blankWord: 'weather' },
    ],
  },
  {
    english: 'borrow',
    spanish: 'pedir prestado',
    definition: 'To take and use something that belongs to someone else, intending to return it.',
    tags: ['verbos', 'vida-diaria'],
    exampleSentences: [
      { sentence: 'Can I borrow your umbrella until tomorrow?', blankWord: 'borrow' },
    ],
  },
  {
    english: 'achieve',
    spanish: 'lograr / conseguir',
    definition: 'To successfully reach a goal through effort.',
    tags: ['verbos', 'trabajo'],
    exampleSentences: [
      { sentence: 'With practice you can achieve fluency.', blankWord: 'achieve' },
    ],
  },
  {
    english: 'neighbour',
    spanish: 'vecino / vecina',
    definition: 'A person living near or next to you.',
    tags: ['vida-diaria', 'personas'],
    exampleSentences: [],
  },
  {
    english: 'schedule',
    spanish: 'horario / agenda',
    definition: 'A plan that lists times for tasks or events.',
    tags: ['trabajo', 'negocios'],
    exampleSentences: [
      { sentence: 'Let us schedule the meeting for Monday morning.', blankWord: 'schedule' },
    ],
  },
  {
    english: 'tiny',
    spanish: 'diminuto / minúsculo',
    definition: 'Extremely small.',
    tags: ['adjetivos'],
    exampleSentences: [],
  },
]

/**
 * Seed the database if, and only if, it is currently empty.
 *
 * Safe to call concurrently: React StrictMode mounts effects twice in dev, so
 * this can run from two overlapping renders at once. Two guards prevent the
 * seed words from being inserted twice:
 *  1. A module-level promise so parallel callers await the same operation.
 *  2. A Dexie read/write transaction that re-checks `count()` inside the txn, so
 *     only the first transaction to run actually inserts.
 */
let seedPromise: Promise<void> | null = null

export function seedIfEmpty(): Promise<void> {
  if (!seedPromise) {
    seedPromise = db.transaction('rw', db.words, async () => {
      const existing = await db.words.count()
      if (existing > 0) return
      const entries: WordEntry[] = SEED_WORDS.map((w) => makeWordEntry(w))
      await db.words.bulkAdd(entries)
    })
  }
  return seedPromise
}
