// The Boba in 3D: the fleet's third ship design (sdk/src/ship-designs.js `boba`), corporation Y's
// Heirloom, built from its outline (parts.js). The outline gives what it looks like from above; the
// rest is invented for a ship that is all armor: rounded and heavy, a blunt pointed nose, a broad stern
// with two engines, and a weapons platform over each shoulder (Koda, 2026-12-23: a spacecraft needs no
// wings; these carry the guns, held off the core so that a hit out there leaves the core alive). The
// platforms are level gun decks with turrets on them, a dark neck between each and the core.
//
// Axes and size match the Orbiter 8's model: nose +Y, dorsal +X, sides ±Z, one unit long.
import * as THREE from 'three'
import { shipGroup, shipKit, shipPaints } from './parts.js'

/** The outline: its design, its length (tail to nose) and where its axis runs. */
export const BOBA_OUTLINE = { design: 'boba', length: 1502, axis: 775 }
const { u, along, loft, slab, bell } = shipKit(BOBA_OUTLINE.length)

// The nose: its half width at stations back from the tip (read off the outline's curve).
const NOSE = [[1112, 329], [1200, 292], [1280, 255], [1393, 171], [1450, 118], [1485, 62], [1500, 14]]
// A mantle from above, one side: [station, out from the axis].
const MANTLE = [[1112, 290], [1112, 552], [1055, 640], [981, 672], [538, 772], [445, 762], [408, 690], [677, 412], [720, 290]]
const PLATE = [[1065, 345], [1065, 545], [981, 618], [640, 700], [760, 400]]
// The stern: widest near the back; two engines 206.5 either side of the axis.
const ENGINE = { out: 206.5, half: 129, back: 0 }
// The body's sections, stern first (as every loft's: listed nose first, its faces were turned inside
// out and it looked see-through): round behind the nose, broadening and squaring off to the stern.
const BODY = [
  { at: 66, half: 452, up: 178, down: 160, power: 4 },
  { at: 157, half: 498, up: 200, down: 178, power: 4 },
  { at: 330, half: 465, up: 205, down: 180, power: 4 },
  { at: 500, half: 400, up: 215, down: 185, power: 3.6 },
  { at: 600, half: 310, up: 240, down: 195, power: 3 },
  { at: 720, half: 300, up: 250, down: 200, power: 2.6 },
  { at: 1100, half: 320, up: 258, down: 200, power: 2.2 }
]
/** A platform's deck: its top's height above the axis, and how thick it is. */
const DECK = { top: 180, thick: 120 }
// A platform's turrets, front to back: [station, out from the axis, radius, how far its guns reach].
const TURRETS = [[975, 445, 56, 62], [842, 558, 50, 56], [704, 628, 42, 48]]

/** The body's section at a station, `grow` larger all round (for a belt that sits on it). */
function bodyAt(at, grow = 0) {
  const i = Math.max(1, BODY.findIndex((s) => s.at >= at))
  const [a, b] = [BODY[i - 1], BODY[i]]
  const t = (at - a.at) / (b.at - a.at)
  const mix = (key) => a[key] + (b[key] - a[key]) * t
  return { at, half: mix('half') + grow, up: mix('up') + grow, down: mix('down') + grow, power: mix('power') }
}

/** A point on the nose's skin: at a station, `angle` round from its top (radians), in outline units. */
function nosePoint(at, angle) {
  const i = Math.max(1, NOSE.findIndex((s) => s[0] >= at))
  const [[a, ha], [b, hb]] = [NOSE[i - 1], NOSE[i]]
  const half = ha + ((hb - ha) * (at - a)) / (b - a)
  return new THREE.Vector3(Math.cos(angle) * half * 0.8, at, Math.sin(angle) * half)
}

/**
 * The Boba, one unit long in the model's axes.
 * @param {{ guns?: boolean }} [options]  guns: the turrets on its platforms. Off until the hull can
 *   carry armaments (Koda, 2026-12-23: "the guns don't need to be on it until it actually has
 *   armaments"; the turret model is kept for then)
 * @returns {{ group: THREE.Group, nozzles: { y: number, z: number, radius: number }[], glow: THREE.MeshBasicMaterial }}
 */
export function createBobaHull({ guns = false } = {}) {
  const paints = shipPaints({ livery: 'Y' })
  const { group, add, finish } = shipGroup()

  // the nose: a blunt point, a little flatter below than above
  add(loft(NOSE.map(([at, half]) => ({ at, half, up: half * 0.8, down: half * 0.62 }))), paints.hull)
  // a collar where it meets the body: a brown band, a dark seam either side of it
  add(loft([{ at: 1076, half: 334, up: 268, down: 209 }, { at: 1128, half: 334, up: 268, down: 209 }]), paints.dark)
  add(loft([{ at: 1086, half: 341, up: 275, down: 214 }, { at: 1118, half: 341, up: 275, down: 214 }]), paints.third)
  // its windows: a few rows of small portholes down each side of the nose, dark glass in dark rims
  // (Koda, 2026-12-23: no great windshield on a ship this size; then, not wrapped over the top, not that
  // big, not white)
  const UP = new THREE.Vector3(0, 1, 0)
  for (const side of [1, -1]) {
    for (const [turn, from, to] of [[52, 1150, 1330], [61, 1150, 1300], [70, 1165, 1270]]) {
      const angle = THREE.MathUtils.degToRad(side * turn)
      for (let at = from; at <= to + 0.01; at += 30) {
        const p = nosePoint(at, angle)
        const round = nosePoint(at, angle + 0.01).sub(nosePoint(at, angle - 0.01))
        const length = nosePoint(at + 2, angle).sub(nosePoint(at - 2, angle))
        const out = new THREE.Vector3().crossVectors(length, round).normalize()
        if (out.dot(new THREE.Vector3(p.x, 0, p.z)) < 0) out.negate()
        for (const [radius, deep, paint] of [[9, 8, paints.dark], [6, 10, paints.glass]]) {
          const disc = add(new THREE.CylinderGeometry(u(radius), u(radius), u(deep), 12), paint)
          disc.quaternion.setFromUnitVectors(UP, out)
          // (sunk a little: the skin is in flat facets, just inside its true curve)
          disc.position.set(u(p.x - out.x * 2), along(p.y) - u(out.y * 2), u(p.z - out.z * 2))
        }
      }
    }
  }
  // a brown ram on its tip
  add(loft(NOSE.slice(-3).map(([at, half]) => ({ at, half: half + 3, up: half * 0.8 + 3, down: half * 0.62 + 3 }))), paints.third)

  // the body, and brown belts round it: one behind the platforms, one across the stern
  add(loft(BODY), paints.hull)
  for (const [from, to] of [[618, 656], [236, 270]]) add(loft([bodyAt(from, 7), bodyAt(to, 7)]), paints.third)
  // armor along its back: a long hump (in its second color, as the mantles are), and a brown plate either side of it on the stern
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
      paints.third
    )
  }

  // the weapons platforms: a level gun deck over each shoulder, a dark neck holding it off the core,
  // a brown armor plate on it carrying three turrets, and a magazine slung under it
  for (const side of [1, -1]) {
    const outline = (points) => (shape) => points.forEach(([x, z], i) => (i ? shape.lineTo(x, side * z) : shape.moveTo(x, side * z)))
    add(slab(outline(MANTLE), { thick: DECK.thick, bevel: 38, lift: DECK.top - DECK.thick }), paints.second)
    add(slab(outline([[750, 240], [750, 345], [1095, 345], [1095, 240]]), { thick: 90, bevel: 10, lift: DECK.top - 105 }), paints.dark)
    add(slab(outline(PLATE), { thick: 30, bevel: 9, lift: DECK.top - 12 }), paints.third)
    add(slab(outline(PLATE), { thick: 56, bevel: 14, lift: DECK.top - DECK.thick - 40 }), paints.dark)
    const deck = DECK.top + 18
    for (const [at, out, radius, reach] of guns ? TURRETS : []) {
      // (a cylinder stands along the ship; turned, it stands up from the deck, its first radius at the foot)
      const stand = (foot, top, from, to) => new THREE.CylinderGeometry(u(foot), u(top), u(to - from), 20).rotateZ(Math.PI / 2).translate(u((from + to) / 2), along(at), u(side * out))
      add(stand(radius * 1.06, radius, deck - 8, deck + 14), paints.dark)
      add(stand(radius * 0.8, radius * 0.62, deck + 14, deck + 46), paints.hull)
      for (const gun of [-1, 1]) {
        const barrel = new THREE.CylinderGeometry(u(6.5), u(6.5), u(radius * 0.5 + reach), 8)
        add(barrel, paints.dark).position.set(u(deck + 30), along(at + radius * 0.25 + (radius * 0.5 + reach) / 2), u(side * out + gun * radius * 0.26))
      }
    }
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
