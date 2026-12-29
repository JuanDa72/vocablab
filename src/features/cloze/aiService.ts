/**
 * Cloze sentence service (no React).
 *
 * Produces a `{ sentence, blankWord }` pair for a word, in this order:
 *   1. Stored example — if the word already has `exampleSentences`, reuse one
 *      (zero cost, always available, offline-safe).
 *   2. Backend AI — POST /api/generate-sentence (the server holds the Gemini
 *      key; see server/index.js). Used only when there is no stored example.
 *   3. Local templates — if the backend is unavailable (503 / network / timeout
 *      / unusable reply), slot the word into a simple English template so the
 *      mode ALWAYS works without a key or connection.
 *
 * `sentence` is the full sentence; `blankWord` is the exact surface form to
 * blank out. The ClozeMode turns this into a prompt with `makeCloze`.
 */
import type { WordEntry } from '../../types'

export interface ClozeSentence {
  sentence: string
  blankWord: string
  /** Where the sentence came from — shown as a subtle indicator in the UI. */
  source: 'stored' | 'ai' | 'template'
}

/** Base path for the backend. Default works behind the Vite dev proxy. */
const API_BASE = '/api'
/** Abort the backend call if it takes too long (give Gemini room before fallback). */
const FETCH_TIMEOUT_MS = 30_000

/**
 * Grammar-neutral templates. The target word is the answer; `{es}` is the
 * Spanish translation used as a meaning anchor. These read sensibly whether the
 * word is a verb, noun or adjective (unlike verb-shaped sentence templates,
 * which turned nouns like "chickens" into nonsense). The first few avoid the
 * translation in case none is stored.
 */
const TEMPLATES_WITH_TRANSLATION: readonly string[] = [
  'The English word for «{es}» is {word}.',
  'In Spanish, {word} means «{es}».',
  'Complete the pair: {word} = «{es}».',
]
const TEMPLATES_PLAIN: readonly string[] = [
  'Type the word: {word}.',
  'The missing word is {word}.',
]

/** Pick a stored example sentence that actually names the word, if any. */
function fromStored(word: WordEntry): ClozeSentence | null {
  const examples = word.exampleSentences
  if (!examples || examples.length === 0) return null
  // Prefer an example whose sentence contains the blankWord; else take the first.
  const usable = examples.filter((e) => e.sentence.trim() !== '' && e.blankWord.trim() !== '')
  const chosen = usable[Math.floor(Math.random() * usable.length)] ?? usable[0]
  if (!chosen) return null
  return { sentence: chosen.sentence, blankWord: chosen.blankWord, source: 'stored' }
}

/** Build a template sentence. Always succeeds. */
/** Build a template sentence. Always succeeds; grammar-neutral. */
function fromTemplate(word: WordEntry): ClozeSentence {
  const es = word.spanish.trim()
  // With a translation, prefer a meaning-anchored template (works for any part
  // of speech); otherwise use a plain one.
  const pool = es ? TEMPLATES_WITH_TRANSLATION : TEMPLATES_PLAIN
  const template = pool[Math.floor(Math.random() * pool.length)] ?? pool[0]!
  const sentence = template.replace('{word}', word.english).replace('{es}', es)
  return { sentence, blankWord: word.english, source: 'template' }
}

/** Call the backend. Returns null on any failure so the caller can fall back. */
async function fromBackend(word: WordEntry): Promise<ClozeSentence | null> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    const res = await fetch(`${API_BASE}/generate-sentence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        word: word.english,
        spanish: word.spanish,
        definition: word.definition,
      }),
    })
    if (!res.ok) return null // 503 (no key), 502, etc. → fall back.
    const data: unknown = await res.json()
    if (
      data &&
      typeof data === 'object' &&
      typeof (data as { sentence?: unknown }).sentence === 'string' &&
      typeof (data as { blankWord?: unknown }).blankWord === 'string'
    ) {
      const { sentence, blankWord } = data as { sentence: string; blankWord: string }
      if (sentence.trim() && blankWord.trim()) {
        return { sentence: sentence.trim(), blankWord: blankWord.trim(), source: 'ai' }
      }
    }
    return null
  } catch {
    return null // network error / timeout / abort.
  } finally {
    clearTimeout(timeout)
  }
}

/**
 * Resolve a cloze sentence for `word` using the fallback strategy above.
 * Never rejects for the "no sentence" case: it always returns something usable.
 *
 * @param options.preferAI  When true, skip the stored example and ask the
 *   backend AI first (still falling back to a template if the AI is
 *   unavailable). Lets the user force fresh AI sentences even for words that
 *   already have a saved example.
 */
export async function generateClozeSentence(
  word: WordEntry,
  options: { preferAI?: boolean } = {},
): Promise<ClozeSentence> {
  const { preferAI = false } = options

  if (!preferAI) {
    const stored = fromStored(word)
    if (stored) return stored
  }

  const ai = await fromBackend(word)
  if (ai) return ai

  // If AI was preferred but failed, still try a stored example before a template.
  if (preferAI) {
    const stored = fromStored(word)
    if (stored) return stored
  }

  return fromTemplate(word)
}
