/**
 * React hook over the word repository. Owns the in-memory list + loading state
 * and re-fetches after any mutation. Components get data and actions; they never
 * touch Dexie directly.
 */
import { useCallback, useEffect, useState } from 'react'
import type { WordEntry } from '../../types'
import * as repo from '../../db/wordRepository'
import type { NewWordInput } from '../../db/wordRepository'
import { seedIfEmpty } from '../../db/seed'

export interface UseWordsResult {
  words: WordEntry[]
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  addWord: (input: NewWordInput) => Promise<void>
  updateWord: (id: string, changes: Partial<Omit<WordEntry, 'id'>>) => Promise<void>
  removeWord: (id: string) => Promise<void>
  bulkAddInputs: (inputs: NewWordInput[]) => Promise<number>
  importEntries: (entries: WordEntry[], mode: 'merge' | 'replace') => Promise<void>
  /** Delete every word. Destructive. */
  clearAll: () => Promise<void>
}

export function useWords(): UseWordsResult {
  const [words, setWords] = useState<WordEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const all = await repo.getAll()
    all.sort((a, b) => a.english.localeCompare(b.english))
    setWords(all)
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        await seedIfEmpty()
        const all = await repo.getAll()
        all.sort((a, b) => a.english.localeCompare(b.english))
        if (active) setWords(all)
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : 'Error al cargar los datos.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const addWord = useCallback(
    async (input: NewWordInput) => {
      await repo.add(input)
      await refresh()
    },
    [refresh],
  )

  const updateWord = useCallback(
    async (id: string, changes: Partial<Omit<WordEntry, 'id'>>) => {
      await repo.update(id, changes)
      await refresh()
    },
    [refresh],
  )

  const removeWord = useCallback(
    async (id: string) => {
      await repo.remove(id)
      await refresh()
    },
    [refresh],
  )

  const bulkAddInputs = useCallback(
    async (inputs: NewWordInput[]) => {
      const added = await repo.bulkAddInputs(inputs)
      await refresh()
      return added.length
    },
    [refresh],
  )

  const importEntries = useCallback(
    async (entries: WordEntry[], mode: 'merge' | 'replace') => {
      if (mode === 'replace') {
        await repo.replaceAll(entries)
      } else {
        await repo.bulkPut(entries)
      }
      await refresh()
    },
    [refresh],
  )

  const clearAll = useCallback(async () => {
    await repo.clear()
    await refresh()
  }, [refresh])

  return {
    words,
    loading,
    error,
    refresh,
    addWord,
    updateWord,
    removeWord,
    bulkAddInputs,
    importEntries,
    clearAll,
  }
}
