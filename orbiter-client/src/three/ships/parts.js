// What the fleet's ships are built from (polygon.js, boba.js, moonbeam.js): each is made in code from
// its outline in sdk/src/ship-designs.js, not loaded from a model file. A ship's kit measures in its
// outline's own units (from the tail, and out from the axis) and builds in the Orbiter 8 model's axes
// and size: nose +Y, dorsal +X, sides ±Z, one unit long, centered on its length.
import * as THREE from 'three'

/** How many times the plating sheet repeats along a ship. */
const PLATES = 1.15

/** Lays the plating on from above and below, and from the sides where a face stands upright. */
function lay(geometry) {
  const position = geometry.attributes.position
  const normal = geometry.attributes.normal
  const uv = new Float32Array(position.count * 2)
  for (let i = 0; i < position.count; i++) {
    const upright = Math.abs(normal.getX(i)) < 0.5
    uv[i * 2] = (upright ? position.getX(i) : position.getZ(i)) * PLATES
    uv[i * 2 + 1] = position.getY(i) * PLATES
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return geometry
}

/**
 * The builders for a ship whose outline is `length` units long.
 * @param {number} length
 */
export function shipKit(length) {
  const u = (n) => n / length
  const along = (x) => u(x) - 0.5

  /**
   * A faceted bar: eight-sided sections joined along the ship, capped at both ends, shaded flat.
   * Each section: { at, half, up, down?, cut?, out? }: its station, its half width, how far it stands
   * above and hangs below the axis, how much its corners are cut, and how far to the side its middle is.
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
    geometry.computeVertexNormals()
    return lay(geometry)
  }

  /**
   * A rounded body: sections joined along the ship, shaded smooth, capped at both ends. Each section:
   * { at, half, up, down?, out?, lift?, power? }: as a bar's, with `lift` raising its middle above the
   * axis, and `power` its roundness (2 an ellipse; higher, squarer).
   */
  function loft(sections, sides = 28) {
    const positions = []
    const indices = []
    const ring = ({ at, half, up, down = up, out = 0, lift = 0, power = 2 }) => {
      const points = []
      for (let k = 0; k < sides; k++) {
        const angle = Math.PI / 2 - (k / sides) * Math.PI * 2
        const [cs, sn] = [Math.cos(angle), Math.sin(angle)]
        const round = (v) => Math.sign(v) * Math.abs(v) ** (2 / power)
        points.push([u(round(cs) * (cs >= 0 ? up : down) + lift), along(at), u(round(sn) * half + out)])
      }
      return points
    }
    const rings = sections.map(ring)
    for (const points of rings) for (const p of points) positions.push(...p)
    for (let i = 0; i + 1 < rings.length; i++) {
      for (let k = 0; k < sides; k++) {
        const [a, b, c, d] = [i * sides + k, i * sides + ((k + 1) % sides), (i + 1) * sides + ((k + 1) % sides), (i + 1) * sides + k]
        indices.push(a, b, c, a, c, d)
      }
    }
    // (the ends, on their own points: an end's edge stays hard)
    for (const [points, flip] of [[rings[0], false], [rings.at(-1), true]]) {
      const first = positions.length / 3
      for (const p of points) positions.push(...p)
      for (let k = 1; k + 1 < sides; k++) flip ? indices.push(first, first + k, first + k + 1) : indices.push(first, first + k + 1, first + k)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return lay(geometry)
  }

  /**
   * A flat piece cut to a shape seen from above (a wing, a sail), with rounded edges.
   * @param {(shape: THREE.Shape) => void} draw  draws it: x along the ship (from the tail), y out from the axis
   * @param {{ thick: number, bevel?: number, lift?: number, dish?: (x: number, z: number) => number }} how
   *   thick: top to bottom; lift: its underside's height; dish: more height at a point (all in outline units)
   */
  function slab(draw, { thick, bevel = thick * 0.3, lift = 0, dish = null }) {
    const shape = new THREE.Shape()
    draw(shape)
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: thick - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 48 })
    const position = geometry.attributes.position
    for (let i = 0; i < position.count; i++) {
      const [x, z, h] = [position.getX(i), position.getY(i), position.getZ(i) + bevel]
      position.setXYZ(i, u(h + lift + (dish ? dish(x, z) : 0)), along(x), u(z))
    }
    geometry.computeVertexNormals()
    return lay(geometry)
  }

  /** An engine's bell and the light inside it, behind `back` at `out` to the side; `sides` round it. */
  function bell(add, materials, { back, out = 0, radius, deep = 70, sides = 8 }) {
    const turn = sides === 8 ? Math.PI / 8 : 0
    const cone = new THREE.CylinderGeometry(u(radius * 0.58), u(radius), u(deep), sides, 1, true).rotateY(turn)
    add(cone, materials.bell).position.set(0, along(back + deep / 2 - 27), u(out))
    const disc = new THREE.CircleGeometry(u(radius * 0.62), sides).rotateX(Math.PI / 2).rotateY(turn)
    add(disc, materials.glow).position.set(0, along(back + deep - 40), u(out))
    return { y: along(back - 27), z: u(out), radius: u(radius) }
  }

  return { u, along, bar, loft, slab, bell }
}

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
  // (the same plates on both sheets: a fixed scatter, so a ship looks the same every time)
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
 * The fleet's paints, in the Orbiter 8's whites and purples.
 * @param {{ flat?: boolean }} [how]  flat: shaded in facets (the Polygon), not rounded
 */
/**
 * Each corporation's colors on its ship (Koda, 2026-12-23: "give each of the non-Orbiter 8 ships some
 * color... each one its own style"), from the corporations' identity hues (libs/intro.js CORP_LOOKS),
 * muted and never yellow or pink: hull, dark panels, trim, the glass's glow. The Orbiter 8's own
 * lavender is `plain`.
 */
export const LIVERIES = {
  plain: { hull: 0xe6e2f0, dark: 0x5b5378, trim: 0x8f7fd6, glass: 0x2a1c6a },
  // X, the shareholder corporation (Meridian): a steel blue, navy panels, trim lit blue (`lit`: the
  // trim's own glow). Toned down and a little more metal (`metal`: the hull's metalness) after Koda
  // found it cartoony beside the others (2026-12-23): every part was a rich blue.
  X: { hull: 0x9ca9c9, dark: 0x27324f, trim: 0xb0c1e8, lit: 0x536ec6, glass: 0x3955c6, metal: 0.3 },
  // Y, the family conglomerate (Heirloom): deep green armor, its mantles teal (`second`: the hull's
  // other color, on the parts each ship names) and the armor along its back, teal-black panels, ivory trim
  // (`third`: a light chocolate brown, Koda's complement to them, for its lines: belts, plates, rims)
  Y: { hull: 0x548f5c, second: 0x2f9c98, third: 0x8f6446, dark: 0x16302d, trim: 0xe6dfcc, glass: 0x0f5a50 },
  // Z, the space-born upstart (Longshot): burnt orange and white (Koda: one of them orange, to stand
  // apart from the Orbiter 8's purple; then, a little less of it), graphite panels, cream trim
  Z: { hull: 0xd9772f, second: 0xece8e0, dark: 0x2b2727, trim: 0xece4d6, glass: 0x6a2c0c }
}

export function shipPaints({ flat = false, livery = 'plain' } = {}) {
  const sheet = plating()
  const colors = LIVERIES[livery] ?? LIVERIES.plain
  const paint = (color, more = {}) => new THREE.MeshStandardMaterial({ color, flatShading: flat, roughness: 0.62, metalness: colors.metal ?? 0.12, map: sheet?.skin ?? null, bumpMap: sheet?.grooves ?? null, bumpScale: 1.2, ...more })
  return {
    hull: paint(colors.hull),
    second: paint(colors.second ?? colors.hull),
    third: paint(colors.third ?? colors.dark),
    dark: paint(colors.dark, { roughness: 0.5 }),
    trim: paint(colors.trim, { roughness: 0.45, metalness: 0.2, ...(colors.lit ? { emissive: colors.lit, emissiveIntensity: 0.7 } : {}) }),
    glass: new THREE.MeshStandardMaterial({ color: 0x1a1436, flatShading: flat, roughness: 0.12, metalness: 0.6, emissive: colors.glass, emissiveIntensity: 0.25 }),
    bell: new THREE.MeshStandardMaterial({ color: 0x241b3d, flatShading: flat, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }),
    /** The engines' light: set its opacity. */
    glow: new THREE.MeshBasicMaterial({ color: 0xcdbfff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    /** A lit window: dark glass with a pale light behind it (not yellow: yellow is the player's). */
    window: new THREE.MeshStandardMaterial({ color: 0x1a1d26, flatShading: flat, roughness: 0.2, metalness: 0.3, emissive: 0xd8e8ff, emissiveIntensity: 0.55 }),
    /** A running lamp (pale, not yellow: yellow is the player's). */
    lamp: new THREE.MeshBasicMaterial({ color: 0xe6f4ff })
  }
}

/** A group to build into, with `add(geometry, material)`; `finish()` sets its shadows. */
export function shipGroup() {
  const group = new THREE.Group()
  const add = (geometry, material, parent = group) => {
    const mesh = new THREE.Mesh(geometry, material)
    parent.add(mesh)
    return mesh
  }
  const finish = () => {
    group.traverse((child) => {
      if (child.isMesh && !child.material.transparent) child.castShadow = child.receiveShadow = true
    })
    return group
  }
  return { group, add, finish }
}
