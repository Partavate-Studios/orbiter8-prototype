// The reel's town and its small craft: the planet-map demo's chunky buildings
// (docs/mockups/planet-maps/index.html, ART_CHUNKY: stone-white walls, the game's purples for roofs,
// warm lamplight) built as solids, so a camera can fly round them. Units are the station art's: the
// tallest tower is a little over one, against a station 14.5 across. +z is up off the ground.
import * as THREE from 'three'

const STONE = 0xe4ddf2
const ROOF = 0x9a7cf0
const DARK = 0x4c3d7c
const GREEN = 0x3f9a5c
const LAMP = new THREE.Color(0xffecaa).multiplyScalar(1.7)

/**
 * Paint that is lit the way the reel needs, not by the scene's lights (the star's light isn't stopped
 * by the planet, so anything on its night side would be in full sun). `light` is shared by everything
 * painted with it: `day` 0 for night on the ground (a dim sky, and the glow of the dawn to come from
 * `dawn`) to 1 for full sunlight from the star at the origin; and a flame at `flameAt`, `flame` strong.
 */
function lighting() {
  return { day: { value: 0 }, up: { value: new THREE.Vector3(0, 0, 1) }, dawn: { value: new THREE.Vector3(1, 0, 0) }, flameAt: { value: new THREE.Vector3() }, flame: { value: 0 } }
}
function painter(light) {
  const paints = new Map()
  return (color, opacity = 1) => {
    const key = color + ':' + opacity
    if (!paints.has(key)) {
      paints.set(key, new THREE.ShaderMaterial({
        uniforms: { ...light, color: { value: new THREE.Color(color) }, opacity: { value: opacity } },
        transparent: opacity < 1,
        depthWrite: opacity === 1,
        vertexShader: 'varying vec3 facing; varying vec3 place; void main() { facing = normalize(mat3(modelMatrix) * normal); vec4 world = modelMatrix * vec4(position, 1.0); place = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }',
        fragmentShader: `uniform vec3 color; uniform float opacity; uniform float day; uniform vec3 up; uniform vec3 dawn; uniform vec3 flameAt; uniform float flame; varying vec3 facing; varying vec3 place;
          void main() {
            vec3 n = normalize(facing);
            vec3 night = vec3(0.05, 0.05, 0.09) + vec3(0.07, 0.07, 0.13) * (dot(n, up) * 0.5 + 0.5) + vec3(0.34, 0.2, 0.2) * max(dot(n, dawn), 0.0);
            vec3 sun = vec3(0.06, 0.06, 0.1) + vec3(1.02) * max(dot(n, normalize(-place)), 0.0);
            vec3 toFlame = flameAt - place;
            vec3 fire = vec3(1.0, 0.68, 0.34) * flame * max(dot(n, normalize(toFlame)), 0.0) / (0.25 + 0.5 * dot(toFlame, toFlame));
            gl_FragColor = vec4(color * (mix(night, sun, day) + fire), opacity);
          }`
      }))
    }
    return paints.get(key)
  }
}
const lamplight = new THREE.MeshBasicMaterial({ color: LAMP })

function random(seed) {
  let a = seed
  return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296 }
}

/** The town: a launch pad at its middle (the craft stands at 0,0), and what a young colony builds round it. */
export function createTown() {
  const town = new THREE.Group()
  const light = lighting()
  const paint = painter(light)
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, typeof material === 'number' ? paint(material) : material)
    mesh.position.set(x, y, z)
    town.add(mesh)
    return mesh
  }
  const box = (x, y, w, d, h, color, z = 0) => add(new THREE.BoxGeometry(w, d, h), color, x, y, z + h / 2)
  const cyl = (x, y, r, h, color, z = 0, sides = 20) => add(new THREE.CylinderGeometry(r, r, h, sides).rotateX(Math.PI / 2), color, x, y, z + h / 2)
  const cone = (x, y, r, h, color, z = 0, sides = 16) => add(new THREE.ConeGeometry(r, h, sides).rotateX(Math.PI / 2), color, x, y, z + h / 2)
  const dome = (x, y, r, color, z = 0) => add(new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), color, x, y, z)
  /** Lit windows on all four walls of a box: `rows` of them, `cols` across each wall. */
  const windows = (x, y, w, d, h, rows, cols, z = 0) => {
    for (let row = 0; row < rows; row++) {
      const high = z + (h * (row + 0.6)) / (rows + 0.3)
      for (let col = 0; col < cols; col++) {
        const across = (col + 0.5) / cols - 0.5
        for (const side of [1, -1]) {
          add(new THREE.BoxGeometry(0.055, 0.012, 0.06), lamplight, x + across * w * 0.8, y + (side * d) / 2, high)
          add(new THREE.BoxGeometry(0.012, 0.055, 0.06), lamplight, x + (side * w) / 2, y + across * d * 0.8, high)
        }
      }
    }
  }
  const block = (x, y, w, d, h, color, rows, cols) => {
    box(x, y, w, d, h, color)
    windows(x, y, w, d, h, rows, cols)
  }
  const fir = (x, y, size = 1) => cone(x, y, 0.13 * size, 0.42 * size, GREEN, 0, 7)

  // the port: a dark pad, its landing ring lit, a gantry beside the craft, a control tower, crates
  cyl(0, 0, 0.95, 0.04, DARK, 0, 32)
  add(new THREE.RingGeometry(0.62, 0.67, 48), lamplight, 0, 0, 0.045)
  box(0.24, 0.1, 0.05, 0.05, 0.62, STONE)
  box(0.14, 0.1, 0.2, 0.03, 0.03, STONE, 0.4)
  block(-1.55, 0.95, 0.24, 0.24, 1.0, STONE, 5, 1)
  box(-1.55, 0.95, 0.4, 0.4, 0.16, ROOF, 1.0)
  add(new THREE.BoxGeometry(0.42, 0.42, 0.05), lamplight, -1.55, 0.95, 1.08)
  box(1.15, -0.75, 0.16, 0.16, 0.14, 0xe08a4f)
  box(1.36, -0.6, 0.15, 0.15, 0.13, 0x3cc7a8)
  box(1.2, -0.52, 0.15, 0.15, 0.12, 0xe08a4f)

  // habitat: three towers
  block(2.2, 1.5, 0.5, 0.42, 1.3, STONE, 6, 2)
  box(2.2, 1.5, 0.2, 0.16, 0.12, ROOF, 1.3)
  block(1.68, 1.72, 0.42, 0.38, 0.62, STONE, 3, 2)
  block(2.74, 1.3, 0.42, 0.38, 0.84, ROOF, 4, 2)

  // citadel: a hall under a dome, a round tower either side
  block(-2.7, -1.5, 1.0, 0.62, 0.62, STONE, 2, 3)
  dome(-2.7, -1.5, 0.36, ROOF, 0.62)
  cyl(-2.7, -1.5, 0.012, 0.42, STONE, 0.95, 6)
  for (const side of [1, -1]) {
    cyl(-2.7 + side * 0.72, -1.5, 0.22, 0.82, STONE)
    cone(-2.7 + side * 0.72, -1.5, 0.28, 0.42, ROOF, 0.82)
  }

  // colony: a glass dome over a garden
  cyl(0.5, 2.7, 0.78, 0.14, STONE, 0, 28)
  cyl(0.5, 2.7, 0.62, 0.02, 0x6fcf8a, 0.14, 28)
  cone(0.3, 2.6, 0.09, 0.26, GREEN, 0.15, 7)
  cone(0.72, 2.85, 0.09, 0.26, GREEN, 0.15, 7)
  dome(0.5, 2.7, 0.7, paint(0xbfe6ff, 0.42), 0.14)
  block(1.5, 2.9, 0.4, 0.34, 0.3, STONE, 1, 2)

  // autofactory: a long shed under a saw-tooth roof, two chimneys
  block(-0.5, -2.8, 1.5, 0.7, 0.46, STONE, 1, 5)
  for (let i = 0; i < 3; i++) {
    const tooth = box(-1.0 + i * 0.5, -2.8, 0.52, 0.7, 0.05, ROOF, 0.5)
    tooth.rotation.y = -0.38
  }
  cyl(0.5, -2.6, 0.12, 1.05, STONE)
  cyl(0.8, -3.0, 0.12, 0.85, STONE)
  box(0.5, -2.6, 0.26, 0.26, 0.06, ROOF, 0.78)
  box(0.9, -2.4, 0.5, 0.4, 0.3, ROOF)

  // the rest of the settlement: houses and firs, scattered, clear of the pad
  const next = random(8)
  for (let i = 0; i < 46; i++) {
    const turn = next() * Math.PI * 2
    const far = 1.7 + 4.6 * next() ** 1.4
    const [x, y] = [Math.cos(turn) * far, Math.sin(turn) * far]
    if (town.children.some((other) => Math.hypot(other.position.x - x, other.position.y - y) < 0.55)) continue
    if (next() < 0.45) fir(x, y, 0.8 + 0.7 * next())
    else {
      const [w, d, h] = [0.2 + 0.16 * next(), 0.2 + 0.14 * next(), 0.14 + 0.3 * next() ** 2]
      box(x, y, w, d, h, next() < 0.25 ? ROOF : STONE)
      windows(x, y, w, d, h, 1, 1)
    }
  }
  return { group: town, light }
}

/**
 * One of the little craft that fly round stations (three/station-traffic.js: the same shape), on its
 * own: nose along +x, a length of 1. `burn(amount)` lights a flame behind it; `light.day` is how far into sunlight it is.
 */
export function createCraft() {
  const group = new THREE.Group()
  const light = lighting()
  light.day.value = 1
  const hull = painter(light)(0xd6d2e2)
  const tails = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb9a2ff).multiplyScalar(1.3) })
  const part = (geometry, material) => group.add(new THREE.Mesh(geometry, material))
  part(new THREE.ConeGeometry(0.17, 0.8, 5).rotateZ(-Math.PI / 2).translate(0.1, 0, 0), hull)
  part(new THREE.BoxGeometry(0.34, 0.26, 0.16).translate(-0.2, 0, 0.04), hull)
  for (const side of [1, -1]) {
    part(new THREE.BoxGeometry(0.4, 0.1, 0.1).translate(-0.28, side * 0.24, 0), hull)
    part(new THREE.BoxGeometry(0.02, 0.08, 0.08).translate(-0.49, side * 0.24, 0), tails)
  }
  const fire = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.1, 1.1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  const flames = [0.24, -0.24, 0].map((y) => {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(y ? 0.05 : 0.09, 1, 10, 1, true).rotateZ(Math.PI / 2).translate(-0.5, 0, 0), fire)
    flame.position.set(y ? -0.48 : -0.38, y, 0)
    flame.visible = false
    group.add(flame)
    return flame
  })
  const side = new THREE.Vector3()
  const top = new THREE.Vector3()
  const nose = new THREE.Vector3()
  const basis = new THREE.Matrix4()
  return {
    group,
    light,
    /** Where it is, which way its nose points, which way its top faces, and its size. */
    put(at, forward, up, size = 1) {
      nose.copy(forward).normalize()
      side.crossVectors(up, nose).normalize()
      top.crossVectors(nose, side)
      group.quaternion.setFromRotationMatrix(basis.makeBasis(nose, side, top))
      group.position.copy(at)
      group.scale.setScalar(size)
      group.visible = true
    },
    /** Its flame: 0 none, 1 a full burn; `flicker` (any number that changes each frame) keeps it alive. */
    burn(amount, flicker = 0) {
      flames.forEach((flame, i) => {
        flame.visible = amount > 0.01
        flame.scale.set(amount * (1.5 + 0.35 * Math.sin(flicker * 53 + i * 2)), 1, 1)
      })
    }
  }
}
