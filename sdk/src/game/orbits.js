// Where things are in a star system: orbit sizes, speeds and positions over game time.
// Plain math; no Vue, DOM or chain access. Distances are world units.

/** Orbit speeds (from the contracts, or below) are multiplied by this to get radians per game millisecond. */
export const ORBIT_SPEED_SCALE = 0.000000005

/** Ships that aren't at a planet circle the star at this distance. */
export const SHIP_ORBIT_RADIUS_AROUND_STAR = 50

// Speeds are halfway between the game's original ones and Enterprise Circuit's (Koda, 2026-10-27:
// Enterprise Circuit's looked good but made things hard to click). Halfway is the geometric mean, as
// on the tuning sliders: each step looks like the same amount of change. The formulas' history is in
// UPGRADE_NOTES.md, "Sizes and speeds: history". Enterprise Circuit's speeds are "periods" times 1e-7
// radians per millisecond; this one's are speeds times ORBIT_SPEED_SCALE, so its values are
// multiplied by EC_SPEED to convert.
const EC_SPEED = 1e-7 / ORBIT_SPEED_SCALE
const halfway = (original, enterpriseCircuit) => Math.sqrt(original * enterpriseCircuit)

/**
 * A planet's orbit speed, from its contract speed and orbital position (0 = innermost): outer planets
 * slower, with a floor so the outermost still visibly move.
 */
export function planetOrbitSpeed(contractSpeed, orbitalPosition) {
  const v = Number(contractSpeed)
  return halfway(Math.max(v, 1), EC_SPEED * (v / (Number(orbitalPosition) + 1) + 5))
}

/** A moon's orbit speed, from its contract speed, its orbital position and its orbit's radius. */
export function moonOrbitSpeed(contractSpeed, moonPosition, radius) {
  const v = Number(contractSpeed)
  return halfway(Math.max(v, 1) * radius, EC_SPEED * ((v * 4) / (Number(moonPosition) + 1) + 100))
}

/** A space station's orbit speed: slower around bigger planets. */
export function stationOrbitSpeed(planetSize) {
  return halfway(3000, EC_SPEED * Math.max(50, (50 - Number(planetSize)) * 10 + 150))
}

/**
 * Position on a circular orbit around the origin at `gameTime`.
 * @param {number} distance  orbit radius
 * @param {number} speed  orbit speed (see ORBIT_SPEED_SCALE)
 * @param {number} gameTime  milliseconds
 * @param {number} [phase]  degrees ahead of an orbit that starts at angle 0
 * @returns {{ x: number, y: number, angle: number }}  angle in degrees, the direction from the origin
 */
export function orbitAt(distance, speed, gameTime, phase = 0) {
  const theta = ((gameTime * speed * ORBIT_SPEED_SCALE) % (Math.PI * 2)) + (phase * Math.PI) / 180
  const x = distance * Math.cos(theta)
  const y = distance * Math.sin(theta)
  return { x, y, angle: (Math.atan2(y, x) * 180) / Math.PI }
}

/** Radius of a planet's orbit around the star, by its orbital position (0 = innermost). */
export function planetOrbitRadius(orbitalPosition) {
  const p = Number(orbitalPosition)
  return 150 + p * 50 + p * p * 15
}

/**
 * Radius of the asteroid belt (D69): halfway between the planet it lies outside of and the next one out,
 * or a little beyond the last planet.
 */
export function beltOrbitRadius(outsidePlanet, planetCount) {
  const inner = planetOrbitRadius(outsidePlanet)
  if (Number(outsidePlanet) >= planetCount - 1) return inner + 60
  return (inner + planetOrbitRadius(Number(outsidePlanet) + 1)) / 2
}

/** The belt turns slowly, all of it together (D71: visual only), its asteroids and stations riding it. */
export const BELT_SPEED = 60

/** Where a belt section sits round the star at the start, in degrees (eight sections, 45° each). */
export const sectionPhase = (index) => Number(index) * 45 + 22.5

/**
 * An asteroid roams its section (Koda, 2026-11-17: "sorta roamed around its section a little"): a slow
 * closed loop, a Lissajous figure, out and in across the band and back and forth along it, each
 * asteroid on its own timing. Visual only, like the belt's turning.
 * @returns {{ radius: number, phase: number }}  world units added to its distance from the star, and degrees added to its angle
 */
export function asteroidRoam(section, gameTime) {
  const s = Number(section)
  const t = gameTime / 1000 / ROAM_PERIOD_S
  const across = 10 * Math.sin(2 * Math.PI * t * (1 + (s % 3) * 0.25) + s * 1.3)
  const along = 12 * Math.sin(2 * Math.PI * t * 0.5 + s * 2.1)
  return { radius: across, phase: along }
}
const ROAM_PERIOD_S = 240

/** How far from an empty section's middle its six mining slots sit (world units; the hexagons the client draws). */
export const MINING_SLOT_RADIUS = 2.5

/** Radius of a moon's orbit around its planet, by planet size and the moon's orbital position. */
export function moonOrbitRadius(planetSize, moonPosition) {
  const m = Number(moonPosition)
  return planetSize * 0.7 + 14 + m * m * 0.4 + m * 4
}

/** Radius of a space station's orbit around its planet. */
export function stationOrbitRadius(planetSize) {
  return planetSize * 0.6 + 12
}

/** Radius of a ship's orbit around the planet it's at. */
export function shipOrbitRadius(planetSize) {
  return planetSize * 0.5 + 6
}

/**
 * Every ship goes round at the same speed, so ships sharing an orbit keep their distance (see
 * shipOrbitPhases). It's the middle of what ships had before: 2,000-3,000 at first, Enterprise
 * Circuit's 8 times that, and halfway (√8 times).
 */
export const SHIP_ORBIT_SPEED = halfway(2500, 8 * 2500)

/**
 * Where each of the ships sharing an orbit sits round it (degrees), so they don't overlap. Each ship
 * has its own place, from its id, whoever else is there; only ships closer than about two thirds of an
 * even share are pushed apart. So a ship joining or leaving moves its near neighbours a little, not
 * everyone round the orbit (Koda, 2026-12-23: when places were handed out in id order, one ship joining
 * sent the rest gliding round to new ones).
 * @param {Array<number | string>} shipIds
 * @returns {Map<string, number>}  by id (as a string)
 */
export function shipOrbitPhases(shipIds) {
  const ids = [...new Set([...shipIds].map(String))]
  const own = (id) => ((Number(id) * 0.6180339887) % 1) * 360
  const at = new Map(ids.map((id) => [id, own(id)]))
  if (ids.length < 2) return at
  const least = (360 / ids.length) * 0.66
  // (pairs too close each give way half the shortfall; a few rounds settle them)
  for (let round = 0; round < 60; round++) {
    const order = [...ids].sort((a, b) => at.get(a) - at.get(b) || Number(a) - Number(b))
    let moved = false
    order.forEach((id, i) => {
      const next = order[(i + 1) % order.length]
      const gap = (((at.get(next) - at.get(id)) % 360) + 360) % 360 || (i + 1 === order.length ? 360 : 0)
      if (gap >= least) return
      const push = (least - gap) / 2 + 0.01
      at.set(id, at.get(id) - push)
      at.set(next, at.get(next) + push)
      moved = true
    })
    if (!moved) break
  }
  for (const id of ids) at.set(id, ((at.get(id) % 360) + 360) % 360)
  return at
}
