/**
 * Serialization helpers for import/export (JSON + CSV) and the quick-paste
 * text importer. Pure functions only — no IndexedDB, no DOM. The UI wires these
 * to file pickers and the repository.
 */
import type { WordEntry } from '../types'
import { makeWordEntry, type NewWordInput } from '../db/wordRepository'

// ---------------------------------------------------------------------------
// JSON
// ---------------------------------------------------------------------------

/** Versioned envelope so future schema changes can be detected on import. */
export interface VocabExport {
  app: 'vocablab'
  version: 1
  exportedAt: string
  words: WordEntry[]
}

export function toJSON(words: WordEntry[]): string {
  const payload: VocabExport = {
    app: 'vocablab',
    version: 1,
    exportedAt: new Date().toISOString(),
    words,
  }
  return JSON.stringify(payload, null, 2)
}

/**
 * Parse exported JSON back into complete entries. Accepts either the versioned
 * envelope or a bare array of words. Missing optional fields are backfilled so
 * hand-edited files still import.
 */
export function fromJSON(text: string): WordEntry[] {
  const parsed: unknown = JSON.parse(text)
  const rawWords: unknown = Array.isArray(parsed)
    ? parsed
    : (parsed as { words?: unknown })?.words
  if (!Array.isArray(rawWords)) {
    throw new Error('El archivo JSON no contiene una lista de palabras válida.')
  }
  return rawWords.map((w) => normalizeEntry(w))
}

/** Backfill any missing fields on an incoming entry and guarantee an id + stats. */
function normalizeEntry(raw: unknown): WordEntry {
  const obj = (raw ?? {}) as Partial<WordEntry>
  const base = makeWordEntry({
    english: obj.english ?? '',
    spanish: obj.spanish ?? '',
    definition: obj.definition,
    tags: obj.tags ?? [],
    exampleSentences: obj.exampleSentences ?? [],
  })
  return {
    ...base,
    id: typeof obj.id === 'string' && obj.id ? obj.id : base.id,
    stats: obj.stats ?? base.stats,
  }
}

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

const CSV_HEADERS = [
  'id',
  'english',
  'spanish',
  'definition',
  'tags',
  'reps',
  'interval',
  'easeFactor',
  'nextReview',
  'lapses',
] as const

function escapeCsv(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

export function toCSV(words: WordEntry[]): string {
  const rows = words.map((w) =>
    [
      w.id,
      w.english,
      w.spanish,
      w.definition ?? '',
      w.tags.join(';'),
      String(w.stats.reps),
      String(w.stats.interval),
      String(w.stats.easeFactor),
      String(w.stats.nextReview),
      String(w.stats.lapses),
    ]
      .map(escapeCsv)
      .join(','),
  )
  return [CSV_HEADERS.join(','), ...rows].join('\n')
}

/** Minimal RFC-4180-ish CSV line splitter supporting quotes and escaped quotes. */
function parseCsvLine(line: string): string[] {
  const fields: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (inQuotes) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        current += char
      }
    } else if (char === '"') {
      inQuotes = true
    } else if (char === ',') {
      fields.push(current)
      current = ''
    } else {
      current += char
    }
  }
  fields.push(current)
  return fields
}

/**
 * Parse CSV produced by {@link toCSV}. The header row is required; column order
 * is read from the header so reordered exports still import.
 */
export function fromCSV(text: string): WordEntry[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim() !== '')
  if (lines.length < 2) return []
  const header = parseCsvLine(lines[0]!).map((h) => h.trim())
  const col = (name: string): number => header.indexOf(name)
  const result: WordEntry[] = []
  for (let i = 1; i < lines.length; i++) {
    const cells = parseCsvLine(lines[i]!)
    const get = (name: string): string => {
      const idx = col(name)
      return idx >= 0 ? (cells[idx] ?? '') : ''
    }
    const tags = get('tags')
      .split(';')
      .map((t) => t.trim())
      .filter(Boolean)
    const base = makeWordEntry({
      english: get('english'),
      spanish: get('spanish'),
      definition: get('definition') || undefined,
      tags,
    })
    const id = get('id')
    result.push({
      ...base,
      id: id || base.id,
      stats: {
        reps: numOr(get('reps'), 0),
        interval: numOr(get('interval'), 0),
        easeFactor: numOr(get('easeFactor'), base.stats.easeFactor),
        nextReview: numOr(get('nextReview'), base.stats.nextReview),
        lapses: numOr(get('lapses'), 0),
      },
    })
  }
  return result
}

function numOr(value: string, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

// ---------------------------------------------------------------------------
// Quick text importer:  "palabra | traducción | definición"  (one per line)
// ---------------------------------------------------------------------------

export function parseQuickImport(text: string): NewWordInput[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .map((line) => {
      const [english = '', spanish = '', definition = ''] = line.split('|').map((p) => p.trim())
      return { english, spanish, definition: definition || undefined }
    })
    .filter((w) => w.english !== '' && w.spanish !== '')
}
