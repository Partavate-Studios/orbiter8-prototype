// Ships the pointer brushed past quickly, to wobble (Koda, 2026-12-23: "the most subtle interaction
// with the pointer"). Set from the sprites' hit areas (sprite-transform.svg.vue), read by the 3D ship
// (three/bodies/ship.js); kept apart from three.js, which loads only for the 3D view.

/** Pending nudges by sprite key: { at, strength, sign }. */
export const nudges = new Map()
/** The least time between two nudges of one ship, ms (crossing its parts counts once). */
const GAP = 500

/**
 * Sets a ship wobbling.
 * @param {string} key  the ship's sprite key
 * @param {number} strength  0 to 1
 * @param {number} sign  which way it's pushed
 */
export function nudgeShip(key, strength, sign) {
  const now = performance.now()
  const last = nudges.get(key)
  if (last && now - last.at < GAP) return
  nudges.set(key, { at: now, strength: Math.max(0, Math.min(1, strength)), sign: sign < 0 ? -1 : 1 })
}
