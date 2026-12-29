/**
 * Pure answer-validation helpers for the listening / dictation mode.
 *
 * No React. Keeps the normalization rules in one testable place:
 * - Case-insensitive.
 * - Whitespace-tolerant: trim ends and collapse internal runs of spaces.
 * - Spanish only: diacritics are optional, so "cancion" matches "canción".
 * - Spanish answers may list several accepted forms separated by "," or "/";
 *   any one of them counts as correct.
 */

/** Lowercase, trim, and collapse internal whitespace. */
function normalizeSpaceCase(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

/** Strip combining diacritical marks (á → a, ñ → n, ü → u) after NFD decomposition. */
function stripDiacritics(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

/** English comparison key: case + whitespace normalized, accents kept as-is. */
export function normalizeEnglish(value: string): string {
  return normalizeSpaceCase(value)
}

/** Spanish comparison key: case + whitespace normalized AND diacritics removed. */
export function normalizeSpanish(value: string): string {
  return stripDiacritics(normalizeSpaceCase(value))
}

/** Split a stored Spanish answer into its accepted alternatives (comma or slash). */
export function acceptedSpanishAnswers(stored: string): string[] {
  return stored
    .split(/[,/]/)
    .map((part) => part.trim())
    .filter(Boolean)
}

/** English must match exactly after case/whitespace normalization. */
export function checkEnglish(input: string, expected: string): boolean {
  return normalizeEnglish(input) === normalizeEnglish(expected)
}

/**
 * Spanish matches if the normalized (accent-stripped) input equals any of the
 * stored accepted alternatives, also normalized.
 */
export function checkSpanish(input: string, expectedStored: string): boolean {
  const normInput = normalizeSpanish(input)
  if (!normInput) return false
  return acceptedSpanishAnswers(expectedStored).some(
    (alt) => normalizeSpanish(alt) === normInput,
  )
}
