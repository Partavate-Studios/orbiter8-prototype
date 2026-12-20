// The Orbiter 8's hull and what's fitted to it that shows from outside, in 3D (three/bodies/ship.js).
// The same list the SVG ship draws (sdk/ship-art.js): jump range (longer pods, a capacitor band a
// step), railguns (0–3), missile racks (0–3), point defense (0–6), armor (0–5), shields (0–3), and
// battle damage. The shapes are Koda's approved mockup's (docs/mockups/ship-3d/ship-fittings.html),
// built from simple pieces onto the model.
//
// Everything here is in the model's own axes, the ship one unit long and centered: nose +Y, dorsal
// +X, pods on ±Z. Shapes and plain materials are made once and shared by every ship.
import * as THREE from 'three'

// The ship's shape (docs/mockups/ship-3d/ship-build.mjs; its figures are shares of the SVG ship's
// length, which is 0.985 of the model's: S turns a share into the model's units).
const S = 1 / 0.985
/** A place along the ship, as a share of the SVG ship's length from its nose, in the model's y. */
const at = (share) => 0.5 - share * S
const line = (table, t) => {
  for (let i = 1; i < table.length; i++) {
    if (t <= table[i][0]) {
      const [a, b] = table[i - 1]
      const [c, d] = table[i]
      return b + ((d - b) * (t - a)) / (c - a)
    }
  }
  return table[table.length - 1][1]
}
const POD = { out: 0.5158 * S, radius: 0.1335 * S, top: 0.4666, domeEnd: 0.588 }
const hullRadius = (y) => {
  const t = (0.5 - y) / S
  if (t < 0.2388) return S * 0.2388 * Math.sqrt(Math.max(0, 1 - ((0.2388 - t) / 0.2388) ** 2))
  return S * line([[0.2388, 0.2388], [0.7996, 0.2388], [0.8379, 0.1255], [0.985, 0.1494]], t)
}
const podRadius = (y) => {
  const t = (0.5 - y) / S
  return S * (t < POD.domeEnd ? 0.1335 * Math.sqrt(Math.max(0, 1 - ((POD.domeEnd - t) / (POD.domeEnd - POD.top)) ** 2)) : 0.1335)
}
/** What the ship's body needs of its shape: radii, and where the pods and the nozzles are. */
export const SHAPE = { S, hull: 0.2388 * S, hullTail: 0.1494 * S, podOut: POD.out, pod: POD.radius, podTail: 0.0926 * S, podEnd: at(0.915) }

// Jump range: the pods are longer a step (170 of the SVG ship's 3547), cut and drawn out behind CUT.
const STEP = (170 / 3547) * S
const CUT = -0.2
// Armor: plating PLATE thick, back from the nose to FUSELAGE.first + a step a level, and from the
// pods' fronts likewise.
const PLATE = 0.009
const FUSELAGE = { first: 0.135, step: 0.0818 }
const PODS = { first: POD.top + 0.059, step: 0.0536 }
// Railguns [degrees round from the top, breech, length]: one on each shoulder, the third down the spine.
const GUNS = [[-52, 0.5, 0.3], [52, 0.5, 0.3], [0, 0.33, 0.3]]
// Missile racks, a rack behind a rack along the top.
const RACK = { first: 0.415, apart: 0.132, sunk: -0.021 }
// Point defense, in pairs: the nose, then down the sides.
const TURRETS = [[-34, 0.11], [34, 0.11], [-66, 0.36], [66, 0.36], [-66, 0.72], [66, 0.72]]

const white = new THREE.MeshStandardMaterial({ color: 0xf1eef6, roughness: 0.75 })
const lavender = new THREE.MeshStandardMaterial({ color: 0xb9a6d6, roughness: 0.6, metalness: 0.15 })
const deep = new THREE.MeshStandardMaterial({ color: 0x8f7fb0, roughness: 0.7 })
const dark = new THREE.MeshStandardMaterial({ color: 0x2a1a4a, roughness: 0.9 })
const warm = new THREE.MeshStandardMaterial({ color: 0xffb066, emissive: 0xffb066, emissiveIntensity: 1.1 })
// The shield: a bubble round the ship that shows at its edge, brighter a level; it breathes.
const shieldMaterial = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  premultipliedAlpha: true,
  uniforms: { strength: { value: 1 }, time: { value: 0 } },
  vertexShader: 'varying vec3 n; void main() { n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader:
    'uniform float strength; uniform float time; varying vec3 n;' +
    'void main() {' +
    '  float edge = pow(1.0 - abs(normalize(n).z), 2.2);' + // (seen from straight above: the view is along z)
    '  float glow = (0.06 + edge) * strength * (0.78 + 0.22 * sin(time * 1.25));' +
    '  gl_FragColor = vec4(vec3(0.5, 0.83, 1.0) * glow, glow * 0.5);' +
    '}'
})

/** Shapes, made once each (by name) and shared. */
const shapes = new Map()
const shape = (name, make) => {
  if (!shapes.has(name)) shapes.set(name, make())
  return shapes.get(name)
}
const box = (w, h, d) => shape('box' + [w, h, d], () => new THREE.BoxGeometry(w, h, d))
/** A cylinder standing out of the hull (along a mount's z). */
const post = (top, bottom, height, sides) => shape('post' + [top, bottom, height, sides], () => new THREE.CylinderGeometry(top, bottom, height, sides).rotateX(Math.PI / 2))
/** A ring round the ship's long axis. */
const ring = (radius, tube) => shape('ring' + [radius.toFixed(5), tube], () => new THREE.TorusGeometry(radius, tube, 8, 48).rotateX(Math.PI / 2))
const part = (geometry, material, x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  return mesh
}

/** A group standing on the hull, `around` degrees from the top toward a pod, at `y`, lifted `off`: its x across, y toward the nose, z out from the hull. */
function mount(around, y, off = 0) {
  const a = (around * Math.PI) / 180
  const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
  const forward = new THREE.Vector3(0, 1, 0)
  const group = new THREE.Group()
  group.position.copy(out).multiplyScalar(hullRadius(y) + off).setY(y)
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(forward, out), forward, out))
  return group
}

/** Twin rails in a cradle let into the hull. */
function railgun(around, breech, length, lift) {
  const gun = mount(around, at(breech), lift)
  gun.add(part(box(0.07, 0.12, 0.034), lavender, 0, 0.02, 0.006), part(box(0.05, 0.06, 0.016), deep, 0, 0.02, 0.03))
  for (const x of [-0.019, 0.019]) gun.add(part(box(0.013, length, 0.02), white, x, length / 2 + 0.05, 0.03))
  for (const along of [0.35, 0.7, 0.97]) gun.add(part(box(0.062, 0.014, 0.012), deep, 0, 0.05 + length * along, 0.022))
  // (a strut down to the hull under the rails, where the hull is still there to stand on)
  gun.add(part(box(0.02, 0.02, 0.03), deep, 0, 0.05 + Math.min(length * 0.5, 0.14), 0.012))
  return gun
}

/** Six missile tubes in a housing let into the hull's top (sunk: only its top face stands clear of the hull's curve). */
function rack(i, lift) {
  const group = mount(0, at(RACK.first) - i * RACK.apart, RACK.sunk + lift)
  group.add(part(box(0.2, 0.108, 0.03), lavender), part(box(0.184, 0.092, 0.006), deep, 0, 0, 0.0155))
  for (let k = 0; k < 6; k++) {
    const x = ((k % 3) - 1) * 0.062
    const y = (k < 3 ? 1 : -1) * 0.024
    group.add(part(post(0.021, 0.021, 0.012, 18), white, x, y, 0.0165), part(post(0.016, 0.016, 0.014, 18), dark, x, y, 0.0175))
  }
  return group
}

/** A small ball turret with twin barrels. */
function turret(around, share, lift) {
  const group = mount(around, at(share), lift)
  group.add(part(post(0.034, 0.038, 0.012, 20), deep, 0, 0, 0.004), part(shape('ball', () => new THREE.SphereGeometry(0.027, 18, 12)), white, 0, 0, 0.012))
  for (const x of [-0.008, 0.008]) {
    const barrel = part(shape('barrel', () => new THREE.CylinderGeometry(0.0035, 0.0035, 0.06, 8)), deep, x, 0.034, 0.032)
    barrel.rotation.x = 0.45
    group.add(barrel)
  }
  return group
}

/** Plating over the hull's own shape, growing back from the nose and the pods' fronts, a band a level with a seam where each ends. */
function armor(levels) {
  const group = new THREE.Group()
  const plate = (name, radius, top, ends, z = 0) => {
    const bottom = ends[ends.length - 1]
    const lathe = shape('plate' + name + levels, () => {
      const profile = []
      for (let i = 0; i <= 40; i++) {
        const y = top - ((top - bottom) * i) / 40
        profile.push(new THREE.Vector2(radius(y - 1e-4) + PLATE, y))
      }
      profile.push(new THREE.Vector2(radius(bottom) + 0.001, bottom - 0.004))
      return new THREE.LatheGeometry(profile.reverse(), 48) // (bottom to top: the lathe then faces outward)
    })
    group.add(part(lathe, lavender, 0, 0, z))
    for (const y of ends) group.add(part(ring(radius(y) + PLATE + 0.0005, 0.0045), deep, 0, y, z))
  }
  const ends = ({ first, step }) => Array.from({ length: levels }, (_, i) => at(first + step * (i + 1)))
  plate('hull', hullRadius, 0.5, ends(FUSELAGE))
  for (const side of [-1, 1]) plate('pod', podRadius, at(POD.top), ends(PODS), side * POD.out)
  return group
}

/** The hull with its pods `longer`: its own copy of the model's shape, one for each length. */
function longHull({ geometry, size, center }, longer) {
  if (!longer) return geometry
  return shape('hull' + longer.toFixed(5), () => {
    const long = geometry.clone()
    const p = long.attributes.position
    for (let i = 0; i < p.count; i++) {
      const y = (p.getY(i) - center.y) / size.y
      const z = (p.getZ(i) - center.z) / size.y
      if (Math.abs(z) > 0.37 && y < CUT) p.setY(i, p.getY(i) - longer * size.y)
    }
    long.computeBoundingBox()
    long.computeBoundingSphere()
    return long
  })
}

/**
 * Battle damage, painted onto the hull's own skin so it lies on the surface: holes torn through the
 * plating with the frame showing inside, soot blown back from each, cracks running out; and, as a
 * glow of its own, the torn edges still hot, in pink (it needs you). On the fuselage only: the two
 * pods wear one piece of the sheet between them, so a wound there would show on both. Damaged ships
 * share this one skin (their wounds are the same), made when the first one is drawn.
 */
let wounded = null
function woundedMaterial({ material, skin, grooves }) {
  if (wounded) return wounded
  let seed = 11
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
  const SIZE = skin.image.width
  const copy = (texture) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE })
    const g = canvas.getContext('2d')
    if (texture) g.drawImage(texture.image, 0, 0)
    else {
      g.fillStyle = '#000'
      g.fillRect(0, 0, SIZE, SIZE)
    }
    return [canvas, g]
  }
  const textured = (canvas, like) => {
    const texture = new THREE.CanvasTexture(canvas)
    texture.flipY = false
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.anisotropy = like.anisotropy
    texture.colorSpace = like.colorSpace
    return texture
  }
  const [paint, color] = copy(skin)
  const [dents, bump] = copy(grooves)
  const [heat, glow] = copy(null)
  const WIDE = 1.28 // the sheet is finer round the hull than along it: shapes are drawn this much wider
  const path = (g, points, closed) => {
    g.beginPath()
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    if (closed) g.closePath()
  }
  // [across the sheet (the middle is the ship's top), down it, size], on a sheet of 2048: aft of where the heaviest armor ends, but for the first
  for (const [cx, cy, size] of [[790, 600, 50], [1262, 838, 78], [905, 800, 34], [1120, 930, 26]]) {
    const outline = Array.from({ length: 15 }, (_, i) => {
      const a = (i / 15) * Math.PI * 2
      const r = size * (0.45 + 0.6 * random())
      return [cx + Math.cos(a) * r * WIDE, cy + Math.sin(a) * r]
    })
    // soot: round the wound, and blown back toward the tail
    for (const [dx, dy, rx, ry, alpha] of [[0, 0, 2.4, 2.4, 0.92], [0, size * 1.6, 1.6, 3.6, 0.75], [size * 0.3, size * 3.2, 1.1, 3, 0.5]]) {
      color.save()
      color.translate(cx + dx, cy + dy)
      color.scale(rx * WIDE, ry)
      const soot = color.createRadialGradient(0, 0, 0, 0, 0, size)
      soot.addColorStop(0, `rgba(22,14,30,${alpha})`)
      soot.addColorStop(0.5, `rgba(22,14,30,${alpha * 0.55})`)
      soot.addColorStop(1, 'rgba(22,14,30,0)')
      color.fillStyle = soot
      color.beginPath()
      color.arc(0, 0, size, 0, Math.PI * 2)
      color.fill()
      color.restore()
    }
    // cracks running out along the plating
    const cracks = Array.from({ length: 6 }, () => {
      const a = random() * Math.PI * 2
      let x = cx + Math.cos(a) * size * 0.6 * WIDE
      let y = cy + Math.sin(a) * size * 0.6
      const points = [[x, y]]
      for (let k = 0; k < 4; k++) {
        const turn = a + (random() - 0.5) * 1.5
        const step = size * (0.25 + 0.4 * random())
        x += Math.cos(turn) * step * WIDE
        y += Math.sin(turn) * step
        points.push([x, y])
      }
      return points
    })
    for (const g of [color, bump]) {
      g.strokeStyle = g === color ? '#1c1228' : '#202020'
      g.lineWidth = 2.4
      g.lineJoin = 'round'
      for (const points of cracks) { path(g, points); g.stroke() }
    }
    // the hole: dark, the frame's ribs showing inside, a bright torn edge
    path(color, outline, true)
    color.fillStyle = '#0b0612'
    color.fill()
    color.save()
    path(color, outline, true)
    color.clip()
    color.strokeStyle = '#3d3158'
    color.lineWidth = 5
    for (let x = cx - size * 1.6; x < cx + size * 1.6; x += 26) { path(color, [[x, cy - size * 1.2], [x + 14, cy + size * 1.2]]); color.stroke() }
    color.lineWidth = 3
    for (let y = cy - size; y < cy + size; y += 34) { path(color, [[cx - size * 1.6, y], [cx + size * 1.6, y + 8]]); color.stroke() }
    color.restore()
    path(color, outline, true)
    color.strokeStyle = '#d9d1e6'
    color.lineWidth = 2.2
    color.stroke()
    path(bump, outline, true)
    bump.fillStyle = '#0c0c0c'
    bump.fill()
    bump.strokeStyle = '#c0c0c0'
    bump.lineWidth = 4
    bump.stroke()
    // the glow: the torn edge, hot; embers along the cracks
    glow.save()
    glow.shadowColor = '#ff6fb0'
    glow.shadowBlur = 22
    glow.strokeStyle = '#ff6fb0'
    glow.lineWidth = 3.5
    path(glow, outline, true)
    glow.stroke()
    glow.restore()
    path(glow, outline, true)
    glow.fillStyle = 'rgba(40,6,22,0.85)'
    glow.fill()
    glow.fillStyle = '#ff9cc8'
    for (const points of cracks) {
      for (const [x, y] of points.slice(1, 3)) {
        if (random() < 0.6) { glow.beginPath(); glow.arc(x, y, 2.4, 0, Math.PI * 2); glow.fill() }
      }
    }
  }
  wounded = material.clone()
  wounded.map = textured(paint, skin)
  wounded.bumpMap = textured(dents, grooves)
  wounded.emissiveMap = textured(heat, skin)
  wounded.emissive.set(0xffffff)
  return wounded
}

/** Whether a ship shows battle damage, as its SVG does (sdk/ship-art.js shipArtParts): lost range or lost bays. */
export const showsDamage = (fitted) => Boolean(fitted && (fitted.rangeLost > 0 || fitted.baysLost > 0))

/**
 * One ship's hull and fittings.
 * @param {{ geometry: THREE.BufferGeometry, size: THREE.Vector3, center: THREE.Vector3, material: THREE.Material, skin: THREE.Texture, grooves: THREE.Texture }} parts
 *   the model as loaded (three/bodies/ship.js loadHull); undamaged ships all wear `material`
 */
export function createFittings(parts) {
  const group = new THREE.Group()
  const hull = new THREE.Mesh(parts.geometry, parts.material)
  hull.scale.setScalar(1 / parts.size.y)
  hull.position.copy(parts.center).multiplyScalar(-1 / parts.size.y)
  const fitted = new THREE.Group()
  group.add(hull, fitted)
  let shield = null

  return {
    group,
    /** How much longer than the plain ship's the pods are, in the model's units. */
    podsLonger: 0,
    /** Shows what's fitted ({ range, rangeLost, baysLost, loadout }, or null for the plain hull). */
    set(ship) {
      const l = ship?.loadout ?? {}
      const count = (value, most) => Math.min(most, Math.max(0, Number(value ?? 0)))
      const range = Math.min(4, Math.max(1, Number(ship?.range ?? 1)))
      const plated = count(l.armor, 5)
      this.podsLonger = (range - 1) * STEP
      hull.geometry = longHull(parts, this.podsLonger)
      hull.material = showsDamage(ship) ? woundedMaterial(parts) : parts.material
      fitted.clear()
      shield?.material.dispose()
      shield = null

      // Where the plating reaches, what stands on the hull stands on the plating instead (or it would be sunk in it).
      const over = (table, share) => (plated && share < table.first + table.step * plated ? PLATE : 0)
      if (plated) fitted.add(armor(plated))
      // a warm band round each pod for each step of range, where the pod was drawn out
      for (const side of [-1, 1]) {
        for (let k = 0; k < range - 1; k++) {
          const y = CUT - (k + 0.5) * STEP
          fitted.add(part(ring(POD.radius + 0.002 + over(PODS, (0.5 - y) / S), 0.0055), warm, 0, y, side * POD.out))
        }
      }
      for (let i = 0; i < count(l.railguns, 3); i++) fitted.add(railgun(...GUNS[i], over(FUSELAGE, GUNS[i][1] - 0.04)))
      for (let i = 0; i < count(l.missiles, 3); i++) fitted.add(rack(i, over(FUSELAGE, RACK.first + ((i * RACK.apart - 0.054) / S))))
      for (let i = 0; i < count(l.pointDefense, 6); i++) fitted.add(turret(...TURRETS[i], over(FUSELAGE, TURRETS[i][1] - 0.04)))
      const shields = count(l.shields, 3)
      if (shields) {
        const grow = 1 + shields * 0.04
        shield = part(shape('bubble', () => new THREE.SphereGeometry(1, 48, 32)), shieldMaterial.clone())
        shield.scale.set(0.4 * grow, (0.6 + range * 0.02) * grow, 0.8 * grow)
        shield.position.y = -range * 0.02
        shield.material.uniforms.strength.value = 0.45 + shields * 0.3
        fitted.add(shield)
      }
    },
    animate(now) {
      if (shield) shield.material.uniforms.time.value = now / 1000
      // (the hot edges flicker)
      if (hull.material === wounded) wounded.emissiveIntensity = 1.1 + 0.5 * Math.sin(now / 420) * Math.sin(now / 1300)
    },
    dispose() {
      shield?.material.dispose()
    }
  }
}
