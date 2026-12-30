/**
 * Repository layer for WordEntry.
 *
 * All IndexedDB access goes through here. Components and features never touch
 * Dexie directly — they call these functions. This keeps data access swappable
 * and business logic out of the views.
 */
import { db } from './database'
import type { WordEntry } from '../types'
import { createDefaultStats } from '../lib/srs'

/** Fields a caller supplies when creating a word; the rest get sensible defaults. */
export interface NewWordInput {
  english: string
  spanish: string
  definition?: string
  tags?: string[]
  exampleSentences?: WordEntry['exampleSentences']
}

/** Build a complete WordEntry (UUID + default stats) from partial input. */
export function makeWordEntry(input: NewWordInput, now: number = Date.now()): WordEntry {
  return {
    id: crypto.randomUUID(),
    english: input.english.trim(),
    spanish: input.spanish.trim(),
    definition: input.definition?.trim() || undefined,
    exampleSentences: input.exampleSentences ?? [],
    tags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean),
    stats: createDefaultStats(now),
  }
}

export async function getAll(): Promise<WordEntry[]> {
  return db.words.toArray()
}

export async function getById(id: string): Promise<WordEntry | undefined> {
  return db.words.get(id)
}

/** Create and store a new word from partial input. Returns the stored entry. */
export async function add(input: NewWordInput): Promise<WordEntry> {
  const entry = makeWordEntry(input)
  await db.words.add(entry)
  return entry
}

/** Patch an existing word by id. */
export async function update(id: string, changes: Partial<Omit<WordEntry, 'id'>>): Promise<void> {
  await db.words.update(id, changes)
}

export async function remove(id: string): Promise<void> {
  await db.words.delete(id)
}

/** Insert many already-complete entries (used by seeding). */
export async function bulkAdd(entries: WordEntry[]): Promise<void> {
  await db.words.bulkAdd(entries)
}

/** Upsert many entries by id (used by "merge" imports). */
export async function bulkPut(entries: WordEntry[]): Promise<void> {
  await db.words.bulkPut(entries)
}

/** Build and insert many words from partial inputs. Returns the stored entries. */
export async function bulkAddInputs(inputs: NewWordInput[]): Promise<WordEntry[]> {
  const entries = inputs.map((i) => makeWordEntry(i))
  await db.words.bulkAdd(entries)
  return entries
}

export async function count(): Promise<number> {
  return db.words.count()
}

/** Replace the entire dataset (used by "replace" imports). */
export async function replaceAll(entries: WordEntry[]): Promise<void> {
  await db.transaction('rw', db.words, async () => {
    await db.words.clear()
    await db.words.bulkAdd(entries)
  })
}

/** Delete every word. Destructive; used by the "delete all" action. */
export async function clear(): Promise<void> {
  await db.words.clear()
}
