import Dexie, { type EntityTable } from 'dexie'
import type { WordEntry } from '../types'

/**
 * VocabLab IndexedDB database.
 *
 * Single `words` table keyed by `id`. Secondary indexes on `english`/`spanish`
 * allow fast lookups; `*tags` is a multi-entry index so later phases can query
 * by tag. `stats.nextReview` is indexed for the Phase 4 review queue.
 */
export class VocabLabDB extends Dexie {
  words!: EntityTable<WordEntry, 'id'>

  constructor() {
    super('vocablab')
    this.version(1).stores({
      words: 'id, english, spanish, *tags, stats.nextReview',
    })
  }
}

export const db = new VocabLabDB()
