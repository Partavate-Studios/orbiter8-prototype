// The Moonbeam in 3D: the fleet's fourth ship design (sdk/src/ship-designs.js `moonbeam`), corporation
// Z's, built from its outline (parts.js). The outline gives what it looks like from above; the rest is
// invented for a ship made in space by people born there: a small capsule on a long spine, and behind
// it a wide crescent (a collector, its horns forward, dished like a shallow bowl) with two long engines
// slung under it.
//
// The crescent in the outline is one disc with another cut out of it: both 630 across the radius, the
// first centered 826 from the tail, the second 1419.5.
//
// Axes and size match the Orbiter 8's model: nose +Y, dorsal +X, sides ±Z, one unit long.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { shipGroup, shipKit, shipPaints } from './parts.js'

/** The outline: its design, its length (tail to nose) and where its axis runs. */
export const MOONBEAM_OUTLINE = { design: 'moonbeam', length: 1825, axis: 640 }
const { u, along, loft, slab, bell } = shipKit(MOONBEAM_OUTLINE.length)

const DISC = { center: 826, radius: 630, cut: 1419.5, cutRadius: 629.6 }
const HEAD = { back: 1027, shoulder: 1123, brow: 1685, chin: 1779, nose: 1822, half: 234.65, neck: 106.8 }
const ENGINE = { out: 210, half: 110, back: 4, front: 640 }
/** How much the crescent rises toward its rim (outline units at the rim). */
const DISH = 120
const deg = THREE.MathUtils.degToRad

/** The bowl: higher the farther from the disc's middle. */
const dish = (x, z) => (DISH * ((x - DISC.center) ** 2 + z ** 2)) / DISC.radius ** 2

/**
 * The crescent as a curved piece: a grid over it (round the disc's middle, and out from the cut's rim
 * to the disc's), so it follows the bowl. `inset` keeps it that far inside the crescent's edges, `rim`
 * is where it starts and ends round the disc (degrees from the nose), `lift` its underside's height
 * above the bowl and `thick` its thickness.
 */
function crescent({ inset = 0, rim, thick, lift }) {
  const AROUND = 72
  const ACROSS = 8
  const gap = DISC.cut - DISC.center
  const positions = []
  const indices = []
  const point = (i, j, top) => {
    const angle = deg(rim + ((360 - 2 * rim) * i) / AROUND)
    // (along this ray from the disc's middle: where it leaves the cut, and where it reaches the rim)
    const from = gap * Math.cos(angle) + Math.sqrt(Math.max(0, DISC.cutRadius ** 2 - (gap * Math.sin(angle)) ** 2)) + inset
    const to = Math.max(from, DISC.radius - inset)
    const r = from + ((to - from) * j) / ACROSS
    const [x, z] = [DISC.center + Math.cos(angle) * r, Math.sin(angle) * r]
    positions.push(u(dish(x, z) + lift + (top ? thick : 0)), along(x), u(z))
    return positions.length / 3 - 1
  }
  const quad = (a, b, c, d) => indices.push(a, b, c, a, c, d)
  for (const top of [true, false]) {
    const grid = []
    for (let i = 0; i <= AROUND; i++) grid.push(Array.from({ length: ACROSS + 1 }, (_, j) => point(i, j, top)))
    for (let i = 0; i < AROUND; i++) for (let j = 0; j < ACROSS; j++) top ? quad(grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]) : quad(grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1])
  }
  // its edges, on their own points so they stay hard: the cut's rim, the disc's rim, and the two horns
  const wall = (cells, flip) => {
    const upper = cells.map(([i, j]) => point(i, j, true))
    const lower = cells.map(([i, j]) => point(i, j, false))
    for (let k = 0; k + 1 < cells.length; k++) flip ? quad(upper[k], lower[k], lower[k + 1], upper[k + 1]) : quad(upper[k], upper[k + 1], lower[k + 1], lower[k])
  }
  const round = Array.from({ length: AROUND + 1 }, (_, i) => i)
  const out = Array.from({ length: ACROSS + 1 }, (_, j) => j)
  wall(round.map((i) => [i, 0]), false)
  wall(round.map((i) => [i, ACROSS]), true)
  wall(out.map((j) => [0, j]), true)
  wall(out.map((j) => [AROUND, j]), false)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const uv = new Float32Array((positions.length / 3) * 2)
  for (let i = 0; i < positions.length / 3; i++) [uv[i * 2], uv[i * 2 + 1]] = [positions[i * 3 + 2] * 1.15, positions[i * 3 + 1] * 1.15]
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return geometry
}

/** The capsule's front, two of its loft's sections (the straight side at the brow, the taper at the chin). */
const FRONT = [
  { at: HEAD.brow - 300, half: HEAD.half, up: 195, power: 3.4 },
  { at: HEAD.brow, half: HEAD.half, up: 195, power: 3.4 },
  { at: HEAD.chin, half: 112, up: 112, power: 3 }
]
/** A point on the capsule's upper surface at a station and an angle from straight up (outline units). */
function frontPoint(at, angle) {
  const k = at <= FRONT[1].at ? 0 : 1
  const [a, b] = [FRONT[k], FRONT[k + 1]]
  const t = Math.max(0, Math.min(1, (at - a.at) / (b.at - a.at)))
  const ring = ({ half, up, power }) => {
    const round = (v) => Math.sign(v) * Math.abs(v) ** (2 / power)
    return [round(Math.cos(angle)) * up, round(Math.sin(angle)) * half]
  }
  const [pa, pb] = [ring(a), ring(b)]
  return new THREE.Vector3(pa[0] + (pb[0] - pa[0]) * t, at, pa[1] + (pb[1] - pa[1]) * t)
}
/**
 * The windows: small panes standing a little proud of the capsule, in rows round its upper front and
 * along it to the taper. Two geometries, lit and unlit, in the model's axes (outline units, laid by the kit).
 */
function portholes() {
  const { u } = shipKit(MOONBEAM_OUTLINE.length)
  const lit = []
  const unlit = []
  const ROWS = [-76, -60, -44, -28, -12, 12, 28, 44, 60, 76].map(deg)
  let n = 0
  for (let at = HEAD.brow - 270; at <= HEAD.chin - 36; at += 26) {
    for (const angle of ROWS) {
      const p = frontPoint(at, angle)
      // the surface's own directions here: round it, and along it
      const round = frontPoint(at, angle + 0.01).sub(frontPoint(at, angle - 0.01)).normalize()
      const length = frontPoint(at + 2, angle).sub(frontPoint(at - 2, angle)).normalize()
      const out = new THREE.Vector3().crossVectors(length, round).normalize()
      if (out.dot(new THREE.Vector3(p.x, 0, p.z)) < 0) out.negate()
      const pane = new THREE.BoxGeometry(5, 15, 10)
      // (right-handed, or the pane is mirrored and turned inside out)
      if (new THREE.Vector3().crossVectors(out, length).dot(round) < 0) round.negate()
      const basis = new THREE.Matrix4().makeBasis(out, length, round)
      pane.applyMatrix4(basis)
      pane.translate(p.x + out.x * 2, p.y + out.y * 2, p.z + out.z * 2)
      // into the model's axes and size: x up (dorsal), y along, z out to the side
      pane.applyMatrix4(new THREE.Matrix4().makeScale(u(1), u(1), u(1)))
      pane.translate(0, -0.5, 0)
      // (about one in six dark, on a fixed scatter so the ship looks the same every time)
      ;((n * 7919) % 6 === 0 ? unlit : lit).push(pane)
      n++
    }
  }
  return [mergeGeometries(lit), mergeGeometries(unlit)]
}
/** A lit window: dark glass with a pale light behind it (not yellow: yellow is the player's). */
const windowLight = new THREE.MeshStandardMaterial({ color: 0x1a1d26, roughness: 0.2, metalness: 0.3, emissive: 0xd8e8ff, emissiveIntensity: 0.55 })

/**
 * The Moonbeam, one unit long in the model's axes.
 * @returns {{ group: THREE.Group, nozzles: { x?: number, y: number, z: number, radius: number }[], glow: THREE.MeshBasicMaterial }}
 */
export function createMoonbeamHull() {
  const paints = shipPaints({ livery: 'Z' })
  const { group, add, finish } = shipGroup()

  // the capsule: long, square-shouldered, its corners cut front and back as the outline's are
  add(
    loft([
      { at: HEAD.back, half: HEAD.neck, up: 105, down: 95, power: 3 },
      { at: HEAD.shoulder, half: HEAD.half, up: 195, down: 170, power: 3.4 },
      { at: HEAD.brow, half: HEAD.half, up: 195, down: 170, power: 3.4 },
      { at: HEAD.chin, half: 112, up: 112, down: 100, power: 3 },
      { at: HEAD.nose, half: 34, up: 34, down: 30, power: 2.4 }
    ]),
    paints.hull
  )
  // its windows: rows of small ones over the front, as the Orbiter 8's (Koda, 2026-12-23: one great
  // windshield on a ship this size looked wrong); most lit, a few dark
  const [lit, unlit] = portholes()
  add(lit, windowLight)
  add(unlit, paints.glass)
  // a band round its middle, and a lamp on its back
  add(loft([{ at: 1330, half: HEAD.half + 6, up: 201, down: 176, power: 3.4 }, { at: 1380, half: HEAD.half + 6, up: 201, down: 176, power: 3.4 }]), paints.trim)
  add(new THREE.SphereGeometry(u(26), 12, 8), paints.lamp).position.set(u(196), along(1200), 0)

  // the spine: a long tube from the capsule back through the crescent, ringed where the parts join
  add(loft([{ at: 215, half: 92, up: 92 }, { at: HEAD.back + 20, half: 92, up: 92 }], 16), paints.second)
  for (const at of [700, 800, 900, 1000]) add(loft([{ at: at - 16, half: 112, up: 112 }, { at: at + 16, half: 112, up: 112 }], 16), paints.dark)
  add(loft([{ at: 180, half: 60, up: 60 }, { at: 220, half: 100, up: 100 }], 16), paints.dark)

  // the crescent: a shallow bowl, thick enough to stand on, with a dark collector let into its top
  const both = (paint) => Object.assign(paint.clone(), { side: THREE.DoubleSide })
  add(crescent({ rim: 62.5, thick: 56, lift: -18 }), both(paints.second))
  add(crescent({ inset: 44, rim: 72, thick: 10, lift: 36 }), both(paints.dark))
  // (ribs out from the spine to the rim, over the collector)
  for (const turn of [-150, -120, -90, 90, 120, 150]) {
    const [cs, sn] = [Math.cos(deg(turn)), Math.sin(deg(turn))]
    const rib = (shape) => {
      const point = (r, w) => [DISC.center + cs * r - sn * w, sn * r + cs * w]
      // (in short lengths, so it follows the bowl)
      const steps = Array.from({ length: 9 }, (_, k) => 120 + ((DISC.radius - 150) * k) / 8)
      const corners = [...steps.map((r) => point(r, -11)), ...steps.reverse().map((r) => point(r, 11))]
      corners.forEach(([x, z], i) => (i ? shape.lineTo(x, z) : shape.moveTo(x, z)))
    }
    add(slab(rib, { thick: 18, bevel: 4, lift: 38, dish }), paints.hull)
  }

  // the engines: two long pods slung under the crescent, each with a round bell and its light
  const nozzles = []
  for (const side of [1, -1]) {
    const out = side * ENGINE.out
    add(
      loft(
        [
          { at: ENGINE.back + 60, half: ENGINE.half, up: 105, lift: -40, out },
          { at: ENGINE.front - 160, half: ENGINE.half, up: 105, lift: -40, out },
          { at: ENGINE.front, half: 40, up: 40, lift: -30, out }
        ],
        20
      ),
      paints.hull
    )
    add(loft([{ at: ENGINE.back + 30, half: ENGINE.half * 0.9, up: 96, lift: -40, out }, { at: ENGINE.back + 110, half: ENGINE.half + 6, up: 111, lift: -40, out }], 20), paints.dark)
    add(loft([{ at: 330, half: ENGINE.half + 5, up: 110, lift: -40, out }, { at: 370, half: ENGINE.half + 5, up: 110, lift: -40, out }], 20), paints.trim)
    const nozzle = bell(add, paints, { back: ENGINE.back, out, radius: 92, deep: 76, sides: 20 })
    nozzles.push(nozzle)
  }
  // (the bells and their lights hang with the pods, under the axis)
  group.children.filter((child) => child.material === paints.bell || child.material === paints.glow).forEach((child) => (child.position.x = u(-40)))
  // (and so do the plumes that leave them: three/bodies/ship.js and the title place them by x, as well)
  for (const nozzle of nozzles) nozzle.x = u(-40)

  finish()
  return { group, nozzles, glow: paints.glow }
}
