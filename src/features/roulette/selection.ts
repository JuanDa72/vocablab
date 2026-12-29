/**
 * Pure roulette geometry/config (no React, no components) so the component file
 * only exports components and fast-refresh stays happy.
 *
 * Word selection/weighting itself lives in `src/lib/weightedPick.ts`; this module
 * covers the wheel-specific maths and constants.
 */

/**
 * Above this many slices, labels become unreadable, so the wheel draws colour-only
 * segments instead of text. ALL words are still shown and spun on either way — the
 * landed word's text appears in the card below.
 */
export const LABEL_LIMIT = 10

/**
 * Compute the absolute rotation (degrees) that lands segment `index` (of `count`)
 * under the top pointer, spinning forward from `currentRotation` with `extraTurns`
 * full spins.
 *
 * The pointer sits at 12 o'clock. Segment `i` spans [i*seg, (i+1)*seg) measured
 * clockwise from the top (seg = 360/count), so bringing its center under the
 * pointer requires rotating by -(i*seg + seg/2) mod 360, plus full turns.
 */
export function computeLandingRotation(
  index: number,
  count: number,
  currentRotation: number,
  extraTurns = 5,
): number {
  if (count <= 0) return currentRotation
  const seg = 360 / count
  const targetMod = (360 - (index * seg + seg / 2)) % 360
  const currentMod = ((currentRotation % 360) + 360) % 360
  let delta = targetMod - currentMod
  if (delta < 0) delta += 360
  return currentRotation + extraTurns * 360 + delta
}
