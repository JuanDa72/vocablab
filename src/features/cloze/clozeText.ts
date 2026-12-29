/**
 * Pure cloze-text transformation. No React, no network — easy to test.
 *
 * Given a full sentence and a target word, blank the first whole-word,
 * case-insensitive occurrence of the word with "_____" (five underscores) and
 * keep the exact removed surface form as the answer. If the word is not found,
 * fall back to a template that is guaranteed to contain the blank.
 */

/** Five underscores — the visible blank shown to the user. */
export const BLANK = '_____'

export interface ClozeText {
  /** The sentence with the target word replaced by BLANK. */
  prompt: string
  /** The exact word that was removed (what the user must type). */
  answer: string
}

/** Escape a string so it can be used literally inside a RegExp. */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Blank the first whole-word, case-insensitive match of `word` in `sentence`.
 *
 * - Whole-word: bounded by non-letter characters (handles leading/trailing
 *   punctuation like "submit." or "(submit)"). Uses Unicode letter classes so
 *   accented letters count as word characters.
 * - The removed surface form (original casing) becomes the answer. When the
 *   caller already knows the canonical word, pass it as `fallbackAnswer` so the
 *   fallback template reads correctly.
 */
export function makeCloze(sentence: string, word: string, fallbackAnswer = word): ClozeText {
  const trimmedWord = word.trim()
  const trimmedSentence = sentence.trim()

  if (trimmedWord && trimmedSentence) {
    // (^|non-letter)(word)(non-letter|$), case-insensitive, Unicode-aware.
    const pattern = new RegExp(
      `(^|[^\\p{L}])(${escapeRegExp(trimmedWord)})(?=[^\\p{L}]|$)`,
      'iu',
    )
    const match = pattern.exec(trimmedSentence)
    if (match) {
      const removed = match[2] ?? trimmedWord
      const start = match.index + (match[1] ?? '').length
      const prompt =
        trimmedSentence.slice(0, start) +
        BLANK +
        trimmedSentence.slice(start + removed.length)
      return { prompt, answer: removed }
    }
  }

  // Word not found in the sentence: guarantee a usable blank.
  const answer = (fallbackAnswer || trimmedWord).trim()
  return { prompt: `Completa la frase: ${BLANK}.`, answer }
}
