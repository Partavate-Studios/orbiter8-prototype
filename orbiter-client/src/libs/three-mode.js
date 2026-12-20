// The 3D trial (Koda, 2026-12-20): `?planets=3d` in the address draws the system's bodies with
// three.js (src/three/, components/star-map/three-layer.vue) instead of their SVG art. Everything
// else (orbit rings, names, click targets, the HUD) stays as it is, over the 3D layer. Without the
// flag, or where the browser has no WebGL, the game is drawn exactly as before.
const params = typeof location === 'undefined' ? null : new URLSearchParams(location.search)

function hasWebGL() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    return false
  }
}

export const THREE_MODE = params?.get('planets') === '3d' && hasWebGL()

/** The kinds of body the 3D layer draws (the star, belt sections and their mining slots stay SVG). */
export const THREE_TYPES = ['planet', 'moon', 'station', 'shell', 'asteroid', 'ship']

/** Whether a body of this type is drawn by the 3D layer, so its SVG art is left out. */
export const drawnIn3d = (type) => THREE_MODE && THREE_TYPES.includes(type)

// Sizes in 3D (libs/sprite-types.js spriteScaleOf). Koda's calls on the mockups (docs/mockups/*-3d):
/** Every station is one size (its level shows in its parts, not its size): this many ship lengths across. */
export const STATION_SHIP_LENGTHS = 14.5 / 7.5
/** Asteroids are this much bigger than their SVG ones were. */
export const ASTEROID_GROWTH = 1.5
/**
 * Docking in 3D is belly in (Koda, on docs/mockups/station-3d/docking.html): the ship lies along the
 * pad's face as before, rolled a quarter turn so its belly faces the station, held by the pad's clamp.
 * `face`: how far out the pad's face is, and `gap`: the space the clamp spans, both in the station
 * art's units; `hull`: the fuselage's radius, as a share of the ship's length.
 */
export const DOCK_3D = { face: 7.28, gap: 1.2, hull: 0.2424 }
