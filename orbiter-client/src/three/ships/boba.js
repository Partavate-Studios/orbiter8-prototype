// The Boba in 3D: the fleet's third ship design (sdk/src/ship-designs.js `boba`), corporation Y's,
// built from its outline (parts.js). The outline gives what it looks like from above; the rest is
// invented for a ship that is all armor: rounded and heavy, a blunt pointed nose, two thick mantles
// swept back over its shoulders and hanging a little, a broad stern with two engines.
//
// Axes and size match the Orbiter 8's model: nose +Y, dorsal +X, sides ±Z, one unit long.
import * as THREE from 'three'
import { shipGroup, shipKit, shipPaints } from './parts.js'

/** The outline: its design, its length (tail to nose) and where its axis runs. */
export const BOBA_OUTLINE = { design: 'boba', length: 1502, axis: 775 }
const { u, loft, slab, bell } = shipKit(BOBA_OUTLINE.length)

// The nose: its half width at stations back from the tip (read off the outline's curve).
const NOSE = [[1112, 329], [1200, 292], [1280, 255], [1393, 171], [1450, 118], [1485, 62], [1500, 14]]
// A mantle from above, one side: [station, out from the axis].
const MANTLE = [[1112, 290], [1112, 552], [1055, 640], [981, 672], [538, 772], [445, 762], [408, 690], [677, 412], [720, 290]]
const PLATE = [[1065, 345], [1065, 545], [981, 618], [640, 700], [760, 400]]
// The stern: widest near the back; two engines 206.5 either side of the axis.
const ENGINE = { out: 206.5, half: 129, back: 0 }
/** How far the mantles hang, in degrees. */
const HANG = 13

/**
 * The Boba, one unit long in the model's axes.
 * @returns {{ group: THREE.Group, nozzles: { y: number, z: number, radius: number }[], glow: THREE.MeshBasicMaterial }}
 */
export function createBobaHull() {
  const paints = shipPaints({ livery: 'Y' })
  const { group, add, finish } = shipGroup()

  // the nose: a blunt point, a little flatter below than above
  add(loft(NOSE.map(([at, half]) => ({ at, half, up: half * 0.8, down: half * 0.62 }))), paints.hull)
  // a dark collar where it meets the body
  add(loft([{ at: 1082, half: 338, up: 272, down: 212 }, { at: 1122, half: 338, up: 272, down: 212 }]), paints.dark)
  // its window: a dark blister along the top of the nose
  add(
    loft(
      [
        { at: 1150, half: 30, up: 12, lift: 246 },
        { at: 1215, half: 150, up: 60, lift: 205 },
        { at: 1320, half: 118, up: 52, lift: 152 },
        { at: 1410, half: 46, up: 24, lift: 108 },
        { at: 1440, half: 10, up: 6, lift: 92 }
      ],
      20
    ),
    paints.glass
  )

  // the body: round behind the nose, broadening and squaring off to the stern (its stations stern
  // first, as every loft's: listed nose first, its faces were turned inside out and it looked see-through)
  add(
    loft([
      { at: 66, half: 452, up: 178, down: 160, power: 4 },
      { at: 157, half: 498, up: 200, down: 178, power: 4 },
      { at: 330, half: 465, up: 205, down: 180, power: 4 },
      { at: 500, half: 400, up: 215, down: 185, power: 3.6 },
      { at: 600, half: 310, up: 240, down: 195, power: 3 },
      { at: 720, half: 300, up: 250, down: 200, power: 2.6 },
      { at: 1100, half: 320, up: 258, down: 200, power: 2.2 }
    ]),
    paints.hull
  )
  // armor along its back: a long hump (in its second color, as the mantles are), and a dark plate either side of it on the stern
  add(
    loft([
      { at: 180, half: 120, up: 60, lift: 190, power: 3 },
      { at: 330, half: 150, up: 95, lift: 195, power: 3 },
      { at: 700, half: 150, up: 80, lift: 215, power: 3 },
      { at: 900, half: 90, up: 40, lift: 235, power: 3 }
    ]),
    paints.second
  )
  for (const side of [1, -1]) {
    add(
      loft([
        { at: 150, half: 110, up: 22, lift: 190, out: side * 310, power: 5 },
        { at: 450, half: 100, up: 22, lift: 200, out: side * 290, power: 5 }
      ]),
      paints.dark
    )
  }

  // the mantles: thick armor over each shoulder, swept back and hanging a little
  for (const side of [1, -1]) {
    const pivot = new THREE.Group()
    pivot.position.set(u(120), 0, u(side * 290))
    pivot.rotation.y = side * THREE.MathUtils.degToRad(HANG)
    group.add(pivot)
    const outline = (points) => (shape) => points.forEach(([x, z], i) => (i ? shape.lineTo(x, side * (z - 290)) : shape.moveTo(x, side * (z - 290))))
    add(slab(outline(MANTLE), { thick: 120, bevel: 38, lift: -60 }), paints.second, pivot)
    add(slab(outline(PLATE), { thick: 30, bevel: 9, lift: 48 }), paints.dark, pivot)
    // (a lit strip along its outer edge)
    add(slab(outline([[960, 680], [560, 770], [560, 748], [960, 658]]), { thick: 20, bevel: 5, lift: 52 }), paints.trim, pivot)
  }

  // the engines: two housings on the stern, each with a round bell and its light
  const nozzles = []
  for (const side of [1, -1]) {
    const out = side * ENGINE.out
    add(
      loft([
        { at: 30, half: ENGINE.half, up: 138, down: 128, out, power: 4 },
        { at: 120, half: ENGINE.half + 4, up: 146, down: 134, out, power: 4 }
      ]),
      paints.dark
    )
    nozzles.push(bell(add, paints, { back: ENGINE.back, out, radius: 108, deep: 80, sides: 20 }))
  }

  finish()
  return { group, nozzles, glow: paints.glow }
}
