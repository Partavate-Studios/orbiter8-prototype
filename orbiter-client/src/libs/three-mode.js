// The system's bodies in 3D (Koda, 2026-12-20): drawn with three.js (src/three/,
// components/star-map/three-layer.vue) instead of their SVG art, with their orbit rings; names, click
// targets and the HUD stay as they are, over the 3D layer.
//
// It began as a trial behind `?planets=3d`. Koda, the same day: keep it, and show the old SVG art at
// the lowest graphics setting. So the setting chooses (stores/config.js: Efficient is the SVG map,
// Normal and Luxurious the 3D one), and where the browser has no WebGL the game is drawn in SVG as
// before. `?planets=svg` or `?planets=3d` in the address overrides the setting, for comparing.
//
// The choice is made once, when the page loads: sizes, docking and the camera's limits differ between
// the two, all through this one constant. Changing the setting across the line reloads the page.
import Cookies from 'js-cookie'

const params = typeof location === 'undefined' ? null : new URLSearchParams(location.search)

function hasWebGL() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    return false
  }
}

/** Whether a graphics setting (1 low, 2 normal, 3 high) is drawn in 3D. */
export const in3dAt = (quality) => quality > 1
const asked = params?.get('planets')
const saved = typeof document === 'undefined' ? 2 : Number(Cookies.get('graphicsQuality')) || 2
export const THREE_MODE = (asked === '3d' || (asked !== 'svg' && in3dAt(saved))) && hasWebGL()
/** Whether moving between two graphics settings changes how the map is drawn, which takes a reload. */
export const needsReload = (from, to) => !asked && in3dAt(from) !== in3dAt(to) && (THREE_MODE || hasWebGL())

/** The kinds of body the 3D layer draws (belt sections, their mining slots and black holes stay SVG). */
export const THREE_TYPES = ['star', 'planet', 'moon', 'station', 'shell', 'asteroid', 'ship']

/** Whether a body is drawn by the 3D layer, so its SVG art is left out (a black hole keeps its SVG portal). */
export const drawnIn3d = (type, object) => THREE_MODE && isThreeBody(type, object)
/** Whether the 3D layer has a body for this one, when it's on. */
export const isThreeBody = (type, object) => THREE_TYPES.includes(type) && !(type === 'star' && object?.blackHole)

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
