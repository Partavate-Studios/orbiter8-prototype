// The Boba in 3D: the fleet's third ship design (sdk/src/ship-designs.js `boba`), corporation Y's,
// built from its outline (parts.js). The outline gives what it looks like from above; the rest is
// invented for a ship that is all armor: rounded and heavy, a blunt pointed nose, two thick mantles
// swept back over its shoulders and hanging a little, a broad stern with two engines.
//
// Axes and size match the Orbiter 8's model: nose +Y, dorsal +X, sides ±Z, one unit long.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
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
/** How far the mantles hang, in degrees. */
const HANG = 13
/** The body's sections, stern to nose (its loft's), and the nose's after it. */
const BODY = [
  { at: 66, half: 452, up: 178, down: 160, power: 4 },
  { at: 157, half: 498, up: 200, down: 178, power: 4 },
  { at: 330, half: 465, up: 205, down: 180, power: 4 },
  { at: 500, half: 400, up: 215, down: 185, power: 3.6 },
  { at: 600, half: 310, up: 240, down: 195, power: 3 },
  { at: 720, half: 300, up: 250, down: 200, power: 2.6 },
  { at: 1100, half: 320, up: 258, down: 200, power: 2.2 }
]
const NOSE_SECTIONS = NOSE.map(([at, half]) => ({ at, half, up: half * 0.8, down: half * 0.62, power: 2 }))
/** The visor round the nose: where it runs (stations) and how far it stands proud. */
const VISOR = { from: 1235, to: 1300, proud: 6 }

/**
 * A point on a loft's surface (outline units: x up, y along, z out), at a station and an angle from
 * straight up, as the loft draws it: between two sections, the straight line between their points.
 */
function surface(sections, at, angle, proud = 0) {
  let k = 0
  while (k < sections.length - 2 && sections[k + 1].at < at) k++
  const [a, b] = [sections[k], sections[k + 1]]
  const t = Math.max(0, Math.min(1, (at - a.at) / (b.at - a.at)))
  const ring = ({ half, up, down = up, power = 2 }) => {
    const round = (v) => Math.sign(v) * Math.abs(v) ** (2 / power)
    const cs = Math.cos(angle)
    return [round(cs) * ((cs >= 0 ? up : down) + proud), round(Math.sin(angle)) * (half + proud)]
  }
  const [pa, pb] = [ring(a), ring(b)]
  return new THREE.Vector3(pa[0] + (pb[0] - pa[0]) * t, at, pa[1] + (pb[1] - pa[1]) * t)
}
/** Outline units to the model's axes. */
const model = (p) => new THREE.Vector3(u(p.x), along(p.y), u(p.z))

/** A pinstripe down one flank (`side` 1 or -1), a little above the waist, from the stern to the nose. */
function pinstripe(side) {
  const ANGLE = side * THREE.MathUtils.degToRad(68)
  const points = []
  for (let at = 120; at <= 1100; at += 40) points.push(model(surface(BODY, at, ANGLE, 3)))
  for (let at = 1150; at <= 1230; at += 40) points.push(model(surface(NOSE_SECTIONS, at, ANGLE, 3)))
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 120, u(7), 6, false)
}
/** The visor's slits: narrow upright panes across its upper arc, standing just proud of it. */
function visorSlits() {
  const at = (VISOR.from + VISOR.to) / 2
  const panes = []
  for (let i = -4; i <= 4; i++) {
    const angle = THREE.MathUtils.degToRad(i * 17)
    const p = surface(NOSE_SECTIONS, at, angle, VISOR.proud + 2)
    const round = surface(NOSE_SECTIONS, at, angle + 0.01).sub(surface(NOSE_SECTIONS, at, angle - 0.01)).normalize()
    const length = new THREE.Vector3(0, 1, 0)
    const out = new THREE.Vector3().crossVectors(length, round).normalize()
    if (out.dot(new THREE.Vector3(p.x, 0, p.z)) < 0) out.negate()
    // (right-handed, or the pane is mirrored and turned inside out)
    if (new THREE.Vector3().crossVectors(out, length).dot(round) < 0) round.negate()
    const pane = new THREE.BoxGeometry(4, 46, 11).applyMatrix4(new THREE.Matrix4().makeBasis(out, length, round))
    pane.translate(p.x, p.y, p.z)
    pane.applyMatrix4(new THREE.Matrix4().makeScale(u(1), u(1), u(1))).translate(0, -0.5, 0)
    panes.push(pane)
  }
  return mergeGeometries(panes)
}

/**
 * The Boba, one unit long in the model's axes.
 * @returns {{ group: THREE.Group, nozzles: { y: number, z: number, radius: number }[], glow: THREE.MeshBasicMaterial }}
 */
export function createBobaHull() {
  const paints = shipPaints({ livery: 'Y' })
  const { group, add, finish } = shipGroup()

  // the nose: a blunt point, a little flatter below than above
  add(loft(NOSE_SECTIONS), paints.hull)
  // a dark collar where it meets the body, and a thin ivory ring ahead of it
  add(loft([{ at: 1082, half: 338, up: 272, down: 212 }, { at: 1122, half: 338, up: 272, down: 212 }]), paints.dark)
  add(loft([{ at: 1126, half: 324, up: 262, down: 202 }, { at: 1140, half: 320, up: 258, down: 199 }]), paints.trim)
  // its windows: an armored visor round the nose, a dark band with narrow lit slits across its upper arc
  // (Koda, 2026-12-23: no windshield; the Heirloom's own treatment, not the Longshot's rows)
  add(
    loft(
      [VISOR.from, VISOR.to].map((at) => {
        const half = surface(NOSE_SECTIONS, at, Math.PI / 2).z
        const up = surface(NOSE_SECTIONS, at, 0).x
        return { at, half: half + VISOR.proud, up: up + VISOR.proud, down: up * 0.775 + VISOR.proud }
      }),
      32
    ),
    paints.dark
  )
  add(visorSlits(), paints.window)

  // the body: round behind the nose, broadening and squaring off to the stern (its stations stern
  // first, as every loft's: listed nose first, its faces were turned inside out and it looked see-through)
  add(loft(BODY), paints.hull)
  // lines to give it form, in ivory (the greens and teals are too close to draw edges with): a band
  // round the stern, and a pinstripe down each flank from the stern to the nose
  add(loft([{ at: 92, half: 486, up: 197, down: 175, power: 4 }, { at: 112, half: 490, up: 199, down: 176, power: 4 }]), paints.trim)
  for (const side of [1, -1]) add(pinstripe(side), paints.trim)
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
    // (a lit strip along its outer edge, and an ivory edge along its leading edge)
    add(slab(outline([[960, 680], [560, 770], [560, 748], [960, 658]]), { thick: 20, bevel: 5, lift: 52 }), paints.trim, pivot)
    add(slab(outline([[1112, 300], [1112, 552], [1055, 640], [1032, 622], [1088, 540], [1088, 300]]), { thick: 16, bevel: 4, lift: 56 }), paints.trim, pivot)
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
