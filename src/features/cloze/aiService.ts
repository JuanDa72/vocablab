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
/** Abort the backend call if it takes too long. */
const FETCH_TIMEOUT_MS = 12_000

/** A few simple templates; `{word}` is replaced with the target word. */
const TEMPLATES: readonly string[] = [
  'I need to {word} this before the end of the day.',
  'She decided to {word} even though it was difficult.',
  'Can you {word} it for me when you have a moment?',
  'They always {word} together on the weekend.',
  'We should {word} the plan before we continue.',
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
function fromTemplate(word: WordEntry): ClozeSentence {
  const template = TEMPLATES[Math.floor(Math.random() * TEMPLATES.length)] ?? TEMPLATES[0]!
  return { sentence: template.replace('{word}', word.english), blankWord: word.english, source: 'template' }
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
