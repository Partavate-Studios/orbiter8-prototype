// The Polygon in 3D: the second of the fleet's ship designs (sdk/src/ship-designs.js `polygon`), built
// here from its outline, not loaded from a model file. A first trial (Koda, 2026-12-21: "let's try the
// polygon one first"). The outline gives what it looks like from above; everything else is invented to
// suit its name: every part is a faceted bar (an eight-sided section drawn out along the ship), shaded
// flat.
//
// From above (nose first): a hexagonal head, a short neck, sloping shoulders, a broad body, and three
// engines behind (the middle one longest), with a notch between each pair.
//
// Axes and size match the Orbiter 8's model (three/bodies/ship.js `hull`): nose +Y, dorsal +X, sides
// ±Z, one unit long, centered on its length. So it can stand wherever that one does.
import * as THREE from 'three'

import { shipGroup, shipKit, shipPaints } from './parts.js'

/** The outline: its design in sdk/src/ship-designs.js, its length (tail to nose) and where its axis runs. */
export const POLYGON_OUTLINE = { design: 'polygon', length: 1968, axis: 700 }
const { u, along, bar } = shipKit(POLYGON_OUTLINE.length)

// The head: a regular hexagon from above, 414 to each flat side, centered 1524 from the tail.
const HEAD = { center: 1524, flat: 414, back: 1154, shoulder: 1285, brow: 1763, nose: 1962 }
const NECK = { from: 1005, half: 176.5 }
// The body: 721 to each side; the shoulders slope in from 731 to the neck.
const BODY = { half: 721, shoulder: 731, slope: 871, slopeHalf: 590, back: 390 }
// The engines: one on the axis back to the tail's end, one at each side, flush with the body's edge.
const ENGINES = [
  { out: 0, half: 189, back: 0, front: 900, high: 215 },
  { out: 555.5, half: 166, back: 97.5, front: 800, high: 175 },
  { out: -555.5, half: 166, back: 97.5, front: 800, high: 175 }
]

/**
 * The Polygon, one unit long in the model's axes (nose +Y, dorsal +X, sides ±Z).
 * @returns {{ group: THREE.Group, nozzles: { y: number, z: number, radius: number }[], glow: THREE.MeshBasicMaterial }}
 *   nozzles: where each engine's light leaves it (for plumes); glow: the engines' light (set its opacity).
 */
export function createPolygonHull() {
  const { hull: hullPaint, dark: darkPaint, trim: trimPaint, glass, bell, glow, lamp } = shipPaints({ flat: true, livery: 'X' })
  const { group, add, finish } = shipGroup()
  const hexAt = (x) => Math.min(HEAD.flat, Math.max(0, (x - (HEAD.center - HEAD.flat / Math.sin(Math.PI / 3))) * Math.tan(Math.PI / 3)))

  // the head: a cut stone, widest across its middle, thinning to the nose
  add(
    bar([
      { at: HEAD.back, half: hexAt(HEAD.back), up: 150, down: 130, cut: 70 },
      { at: HEAD.shoulder, half: HEAD.flat, up: 215, down: 170, cut: 120 },
      { at: HEAD.brow, half: HEAD.flat, up: 205, down: 170, cut: 120 },
      { at: HEAD.nose, half: 70, up: 60, down: 60, cut: 28 }
    ]),
    hullPaint
  )
  // its window: a dark band across the brow, standing a little proud of the stone
  add(
    bar([
      { at: HEAD.brow - 20, half: HEAD.flat + 5, up: 208, down: 20, cut: 122 },
      { at: HEAD.brow + 95, half: 70 + (HEAD.flat - 70) * (1 - 95 / (HEAD.nose - HEAD.brow)) + 6, up: 60 + 145 * (1 - 95 / (HEAD.nose - HEAD.brow)) + 4, down: 16, cut: 78 }
    ]),
    glass
  )
  // a hexagonal plate on its crown, as the outline is from above
  const crown = new THREE.CylinderGeometry(u(190), u(215), u(40), 6).rotateZ(Math.PI / 2).rotateX(Math.PI / 6)
  add(crown, trimPaint).position.set(u(225), along(HEAD.center - 40), 0)
  const eye = new THREE.CylinderGeometry(u(70), u(70), u(30), 6).rotateZ(Math.PI / 2).rotateX(Math.PI / 6)
  add(eye, lamp).position.set(u(245), along(HEAD.center - 40), 0)

  // the neck, and a collar where it meets the head
  add(
    bar([
      { at: NECK.from - 60, half: NECK.half, up: 150, down: 120, cut: 80 },
      { at: HEAD.back + 30, half: NECK.half, up: 150, down: 120, cut: 80 }
    ]),
    darkPaint
  )

  // the body: a broad slab, its shoulders sloping in to the neck, thinner at its edges than its middle
  add(
    bar([
      { at: BODY.back, half: BODY.half, up: 135, down: 125, cut: 80 },
      { at: BODY.shoulder, half: BODY.half, up: 135, down: 125, cut: 80 },
      { at: BODY.slope, half: BODY.slopeHalf, up: 138, down: 122, cut: 80 },
      { at: NECK.from + 10, half: NECK.half + 6, up: 140, down: 115, cut: 78 }
    ]),
    hullPaint
  )
  // a spine along its back from the neck to the middle engine
  add(
    bar([
      { at: 560, half: 150, up: 235, down: 0, cut: 60 },
      { at: 900, half: 150, up: 215, down: 0, cut: 60 },
      { at: NECK.from + 30, half: 110, up: 160, down: 0, cut: 50 }
    ]),
    hullPaint
  )
  // a lit strip down each side of the spine (X's blue)
  for (const side of [1, -1]) {
    add(
      bar([
        { at: 600, half: 14, up: 222, down: -200, cut: 0, out: side * 160 },
        { at: 880, half: 14, up: 206, down: -186, cut: 0, out: side * 160 }
      ]),
      trimPaint
    )
  }
  // a dark deck plate each side of it, let into the slab
  for (const side of [1, -1]) {
    add(
      bar([
        { at: 470, half: 110, up: 142, down: 0, cut: 30, out: side * 330 },
        { at: 790, half: 110, up: 142, down: 0, cut: 30, out: side * 330 },
        { at: 850, half: 60, up: 142, down: 0, cut: 30, out: side * 295 }
      ]),
      darkPaint
    )
  }

  // the engines: three faceted pods, each with a darker collar, a bell and its light
  const nozzles = []
  for (const engine of ENGINES) {
    const { out, half, back, front, high } = engine
    add(
      bar([
        { at: back + 130, half, up: high, down: high * 0.92, out },
        { at: front - 140, half, up: high, down: high * 0.92, out },
        { at: front, half: half * 0.55, up: high * 0.6, down: high * 0.5, out }
      ]),
      hullPaint
    )
    add(
      bar([
        { at: back + 40, half: half * 0.9, up: high * 0.9, down: high * 0.84, out },
        { at: back + 134, half: half + 6, up: high + 6, down: high * 0.92 + 6, out }
      ]),
      darkPaint
    )
    // (a lit strip along its top)
    add(
      bar([
        { at: back + 190, half: 20, up: high + 9, down: -(high - 4), cut: 0, out },
        { at: front - 190, half: 20, up: high + 9, down: -(high - 4), cut: 0, out }
      ]),
      trimPaint
    )
    // the bell: an eight-sided cone behind the collar, and the light inside it
    const radius = half * 0.78
    const cone = new THREE.CylinderGeometry(u(radius * 0.55), u(radius * 0.95), u(70), 8, 1, true).rotateY(Math.PI / 8)
    add(cone, bell).position.set(0, along(back + 8), u(out))
    const disc = new THREE.CircleGeometry(u(radius * 0.6), 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8)
    add(disc, glow).position.set(0, along(back + 30), u(out))
    nozzles.push({ y: along(back - 27), z: u(out), radius: u(radius * 0.95) })
  }

  finish()
  return { group, nozzles, glow }
}
