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

/** The outline's own units: its length, tail (0) to nose. Its numbers below are read off the path. */
const LENGTH = 1968
const u = (n) => n / LENGTH
/** A station along the ship (outline units from the tail) as the model's Y. */
const along = (x) => u(x) - 0.5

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
 * A faceted bar: eight-sided sections joined along the ship, capped at both ends.
 * Each section: { at, half, up, down?, cut?, out? }: its station, its half width, how far it stands
 * above and hangs below the axis, how much its corners are cut, and how far to the side its middle is
 * (all in outline units).
 */
function bar(sections) {
  const rings = sections.map(({ at, half, up, down = up, cut = Math.min(half, up, down) * 0.45, out = 0 }) => {
    const y = along(at)
    const c = Math.max(0, Math.min(cut, half * 0.98, up * 0.98, (up + down) * 0.49))
    // (round from the right side's lower corner, counter to the clock seen from the nose)
    return [
      [-(down - c), half],
      [up - c, half],
      [up, half - c],
      [up, -(half - c)],
      [up - c, -half],
      [-(down - c), -half],
      [-down, -(half - c)],
      [-down, half - c]
    ].map(([x, z]) => new THREE.Vector3(u(x), y, u(z + out)))
  })
  const points = []
  const face = (a, b, c) => points.push(a, b, c)
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let k = 0; k < 8; k++) {
      const [a, b, c, d] = [rings[i][k], rings[i][(k + 1) % 8], rings[i + 1][(k + 1) % 8], rings[i + 1][k]]
      face(a, b, c)
      face(a, c, d)
    }
  }
  for (const [ring, flip] of [[rings[0], false], [rings.at(-1), true]]) {
    for (let k = 1; k + 1 < 8; k++) flip ? face(ring[0], ring[k], ring[k + 1]) : face(ring[0], ring[k + 1], ring[k])
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(points)
  // the plating is laid on from above and below, and from the sides where a face stands upright
  geometry.computeVertexNormals()
  const normal = geometry.attributes.normal
  const uv = new Float32Array(points.length * 2)
  points.forEach((p, i) => {
    const upright = Math.abs(normal.getX(i)) < 0.5
    uv[i * 2] = (upright ? p.x : p.z) * PLATES
    uv[i * 2 + 1] = p.y * PLATES
  })
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return geometry
}

/** How many times the plating sheet repeats along the ship. */
const PLATES = 1.15

/** The plating: a sheet of plates with seams, used for colour and for its grooves. Made once. */
let sheets = null
function plating() {
  if (sheets || typeof document === 'undefined') return sheets
  const size = 512
  const draw = (paint) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size })
    paint(canvas.getContext('2d'))
    const texture = new THREE.CanvasTexture(canvas)
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.anisotropy = 8
    return texture
  }
  // (the same plates on both sheets: a fixed scatter, so the ship looks the same every time)
  let seed = 7
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const plates = []
  for (let row = 0; row < 4; row++) {
    let x = row % 2 ? -70 : 0
    while (x < size) {
      const w = 110 + Math.floor(random() * 3) * 60
      plates.push({ x, y: row * 128, w, h: 128, tone: random() })
      x += w
    }
  }
  const skin = draw((g) => {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, size, size)
    for (const p of plates) {
      const shade = 240 + Math.round(p.tone * 15)
      g.fillStyle = `rgb(${shade},${shade},${shade})`
      g.fillRect(p.x, p.y, p.w, p.h)
    }
    g.strokeStyle = '#bdb6cc'
    g.lineWidth = 1.5
    for (const p of plates) g.strokeRect(p.x + 1, p.y + 1, p.w, p.h)
  })
  skin.colorSpace = THREE.SRGBColorSpace
  const grooves = draw((g) => {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, size, size)
    g.strokeStyle = '#000000'
    g.lineWidth = 3
    for (const p of plates) g.strokeRect(p.x + 1, p.y + 1, p.w, p.h)
  })
  sheets = { skin, grooves }
  return sheets
}

/**
 * The Polygon, one unit long in the model's axes (nose +Y, dorsal +X, sides ±Z).
 * @returns {{ group: THREE.Group, nozzles: { y: number, z: number, radius: number }[], glow: THREE.MeshBasicMaterial }}
 *   nozzles: where each engine's light leaves it (for plumes); glow: the engines' light (set its opacity).
 */
export function createPolygonHull() {
  const sheet = plating()
  const paint = (color, more = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.62, metalness: 0.12, map: sheet?.skin ?? null, bumpMap: sheet?.grooves ?? null, bumpScale: 1.2, ...more })
  const hullPaint = paint(0xe6e2f0)
  const darkPaint = paint(0x5b5378, { roughness: 0.5 })
  const trimPaint = paint(0x8f7fd6, { roughness: 0.45, metalness: 0.2 })
  const glass = new THREE.MeshStandardMaterial({ color: 0x1a1436, flatShading: true, roughness: 0.12, metalness: 0.6, emissive: 0x2a1c6a, emissiveIntensity: 0.25 })
  const bell = new THREE.MeshStandardMaterial({ color: 0x241b3d, flatShading: true, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide })
  const glow = new THREE.MeshBasicMaterial({ color: 0xcdbfff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  const lamp = new THREE.MeshBasicMaterial({ color: 0xe3ff6a })

  const group = new THREE.Group()
  const add = (geometry, material) => {
    const mesh = new THREE.Mesh(geometry, material)
    group.add(mesh)
    return mesh
  }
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

  group.traverse((child) => {
    if (child.isMesh && !child.material.transparent) child.castShadow = child.receiveShadow = true
  })
  return { group, nozzles, glow }
}
