/**
 * Pure Fisher–Yates shuffle with an injectable RNG for deterministic tests.
 *
 * Returns a new array; never mutates the input. `rng` must return a float in
 * [0, 1) (Math.random by default).
 */
export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const result = items.slice()
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const a = result[i]
    const b = result[j]
    // Guarded swap keeps TypeScript's noUncheckedIndexedAccess happy.
    if (a !== undefined && b !== undefined) {
      result[i] = b
      result[j] = a
    }
  }
  return result
}
