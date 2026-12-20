// A belt's large asteroid in 3D: a rock grown from a seed (three/asteroid-gen.js), and what's built on
// it, by the same rules as its SVG sprite (libs/station-art.js asteroidWorks): the Platform (the ground
// levelled at the rock's middle, a footing, a socket, three legs) at level 1 or once it has a station,
// and the Mine (a derrick over a bore hole, three drones flying rounds) at level 2. Converted from the
// approved mockup, docs/mockups/asteroids-3d/asteroid-base.html.
//
// Units. The group is in the asteroid's art units (the rock 10 in radius), but the works are built in
// the station's art units, as the mockup has them: a station on an asteroid is drawn at the rock's
// scale × 0.367 / ASTEROID_GROWTH (libs/sprite-types.js spriteScaleOf), so one station unit is that
// many of the rock's. `toStation` is found by asking spriteScaleOf itself for a station on this rock,
// so it stays right if that rule changes. With today's numbers: 0.367 / 1.5 = 0.2447, and the rock's
// radius is 10 / 0.2447 = 40.9 station units (the mockup's TODAY × 1.5).
//
// The rock lies with its broad side toward the viewer (the generator's z is its shortest axis), turned
// about z by its section as the SVG one is. The works are not turned with it: the station standing on
// them takes this group's turn (bodies/index.js, `deck`), so the legs stay under its corners.
//
// A rock takes 100–300 ms to grow, so each is grown the first time it's shown, and no more than one
// per frame.
import * as THREE from 'three'
import { spriteScaleOf } from '@/libs/sprite-types'
import { growAsteroid } from '../asteroid-gen.js'

// The closest zoom fills most of the screen with the rock; detail 5 (20k triangles) still reads as rock there.
const DETAIL = 5
const SURFACE = [{ roughness: 1, metalness: 0 }, { roughness: 0.92, metalness: 0 }, { roughness: 0.55, metalness: 0.35 }]
const rockMaterials = SURFACE.map((surface) => new THREE.MeshStandardMaterial({ vertexColors: true, ...surface }))
const hull = new THREE.MeshStandardMaterial({ color: 0xf1eef6, roughness: 0.8 })
const trim = new THREE.MeshStandardMaterial({ color: 0xb3a8c9, roughness: 0.8 })
const footing = new THREE.MeshStandardMaterial({ color: 0x4d4560, roughness: 0.95 })
const dark = new THREE.MeshStandardMaterial({ color: 0x1d1730, roughness: 0.9 })
const lamp = new THREE.MeshStandardMaterial({ color: 0xffdb9e, emissive: 0xffdb9e, emissiveIntensity: 2.5 })
const UP = new THREE.Vector3(0, 0, 1)
const DOWN = new THREE.Vector3(0, 0, -1)
// In station units, as the mockup: the levelled ground (flat out to FLAT, easing back by EASE), the
// footing's top above the highest ground under the base, and the station's plane above the footing.
const FLAT = 13
const EASE = 23
const FOOTING_LIFT = 0.5
const DECK_LIFT = 7.2
// The legs come from three of the station's corners, as the SVG footing has them.
const LEGS = [30, 150, 270]

let grownOnFrame = -1

/** What's built on it, by the SVG's rules: 0 bare, 1 the Platform, 2 the Platform and the Mine. */
function worksOf(object) {
  const level = object?.federation ? 7 : Number(object?.info?.level ?? 0)
  return { platform: level >= 1 || Boolean(object?.hasStation), mine: level >= 2 }
}

/** The same asteroid always grows the same rock: its id is its section's, unique across the galaxy. */
function seedOf(object) {
  let h = 2166136261
  for (const c of String(object.id ?? object.key) + ':' + object.section) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return (h >>> 0) % 1000003 || 1
}

/** Station art units per asteroid art unit, as spriteScaleOf draws a station on this rock (see "Units"). */
function stationUnitsOf(object) {
  const objects = { [object.key]: object }
  return spriteScaleOf({ type: 'station', orbiting: object.key }, objects) / spriteScaleOf(object, objects)
}

/** A beam between two points. */
function beam(from, to, thick, material = hull) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(thick, from.distanceTo(to), thick), material)
  mesh.position.copy(from).add(to).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())
  return mesh
}
/** A tube standing along +z: from z0 to z1. */
function post(radius, z0, z1, material, sides = 24) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, z1 - z0, sides).rotateX(Math.PI / 2), material)
  mesh.position.z = (z0 + z1) / 2
  return mesh
}

/** The rock, levelled where the Platform stands: a mesh in station units, and where its ground is. */
function growRock(object, radius, platform) {
  const kind = SURFACE[object.composition] ? Number(object.composition) : 0
  const grown = growAsteroid({ seed: seedOf(object), kind, detail: DETAIL })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(grown.position, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(grown.normal, 3))
  if (platform) {
    // The builders level the ground first: the rock's top, round its middle, is cut and filled to one
    // height (the middle's own average), easing back into the rock further out; the graded ground is darker.
    const p = grown.position, c = grown.color, flat = FLAT / radius, ease = EASE / radius
    let sum = 0, count = 0
    for (let i = 0; i < p.length; i += 3) if (p[i + 2] > 0 && Math.hypot(p[i], p[i + 1]) < flat) { sum += p[i + 2]; count++ }
    const height = sum / Math.max(1, count)
    for (let i = 0; i < p.length; i += 3) {
      const d = Math.hypot(p[i], p[i + 1])
      if (p[i + 2] <= 0 || d >= ease) continue
      const k = Math.min(1, Math.max(0, (ease - d) / (ease - flat))), w = k * k * (3 - 2 * k)
      p[i + 2] += (height - p[i + 2]) * w
      for (let j = 0; j < 3; j++) c[i + j] *= 1 - 0.35 * w
    }
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(grown.color, 3))
  geometry.setIndex(new THREE.BufferAttribute(grown.index, 1))
  if (platform) geometry.computeVertexNormals() // (the levelled ground faces a new way: only once the index is set)
  geometry.computeBoundingSphere()
  const rock = new THREE.Mesh(geometry, rockMaterials[kind])
  rock.scale.setScalar(radius)
  rock.rotation.z = -((Number(object.section) || 0) * 47 * Math.PI) / 180
  // where the rock's surface is, looking straight down at (x, y), in station units
  rock.updateMatrixWorld(true)
  const ray = new THREE.Raycaster()
  const ground = (x, y) => {
    ray.set(new THREE.Vector3(x, y, radius * 2), DOWN)
    const hit = ray.intersectObject(rock)[0]
    return hit ? hit.point.z : 0
  }
  return { rock, ground }
}

/** The Platform: a footing sunk into the rock's middle, a socket, three legs out to pads, landing lights. */
function buildPlatform(ground, floor, deck) {
  const works = new THREE.Group()
  works.add(post(10, floor - 3, floor, footing, 48), post(10.6, floor - 3, floor - 0.3, trim, 48), post(2.2, floor, floor + 0.8, trim), post(0.9, floor + 0.8, deck - 1.45, hull, 16))
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * Math.PI) / 6, light = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.12), lamp)
    light.position.set(Math.cos(a) * 9, Math.sin(a) * 9, floor + 0.06)
    works.add(light)
  }
  for (const degrees of LEGS) {
    const a = (degrees * Math.PI) / 180, out = new THREE.Vector3(Math.cos(a), Math.sin(a), 0)
    const foot = out.clone().multiplyScalar(15.5)
    foot.z = ground(foot.x, foot.y)
    const hip = out.clone().multiplyScalar(7.1).setZ(deck - 0.5), knee = out.clone().multiplyScalar(12.6).setZ(deck - 1.6)
    works.add(beam(hip, knee, 1), beam(knee, foot.clone().setZ(foot.z + 0.3), 0.8), beam(knee, out.clone().multiplyScalar(9).setZ(floor), 0.45, trim))
    const pad = post(1.5, foot.z - 1.5, foot.z + 0.35, trim, 20)
    pad.position.x = foot.x
    pad.position.y = foot.y
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10), trim)
    joint.position.copy(knee)
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.2), lamp)
    beacon.position.copy(knee).setZ(knee.z + 0.75)
    works.add(pad, joint, beacon)
  }
  return works
}

/** The Mine: a lattice derrick beside the base leaning out over its bore, and three dart drones. */
function buildMine(ground) {
  const works = new THREE.Group()
  const a = (225 * Math.PI) / 180, at = new THREE.Vector3(Math.cos(a) * 22, Math.sin(a) * 22, 0)
  at.z = ground(at.x, at.y)
  const lean = UP.clone().addScaledVector(new THREE.Vector3(Math.cos(a), Math.sin(a), 0), 0.55).normalize()
  const derrick = new THREE.Group()
  derrick.position.copy(at)
  derrick.quaternion.setFromUnitVectors(UP, lean)
  const HEIGHT = 11, FOOT = 2.2, HEAD = 0.6
  const corner = (i, z) => { const s = FOOT + (HEAD - FOOT) * (z / HEIGHT); return new THREE.Vector3(i & 1 ? s : -s, i & 2 ? s : -s, z) }
  for (let i = 0; i < 4; i++) {
    derrick.add(beam(corner(i, -1.5), corner(i, HEIGHT), 0.4))
    const next = [1, 3, 0, 2][i]
    for (const [z0, z1] of [[0, 3.6], [3.6, 7.2], [7.2, HEIGHT]]) derrick.add(beam(corner(i, z0), corner(next, z1), 0.18, trim), beam(corner(i, z1), corner(next, z1), 0.22))
  }
  const housing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 1.6), hull)
  housing.position.z = HEIGHT + 0.8
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.2), lamp)
  light.position.z = HEIGHT + 1.7
  derrick.add(housing, light, post(0.35, -4, HEIGHT, dark, 10), post(2.9, -3, 0.25, footing, 24), post(1.1, -3, 0.35, dark, 16))
  works.add(derrick)
  const drones = [0, 1, 2].map((i) => {
    // a dart: a flat four-sided cone, nose along +x, a light at its tail
    const drone = new THREE.Group()
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.6, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.42), hull)
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.2), lamp)
    tail.position.x = -1.3
    drone.add(body, tail)
    works.add(drone)
    return { drone, center: at.clone(), reach: 7 + i * 3.2, lift: 6 + i * 2.2, speed: 0.5 - i * 0.11, phase: i * 2.1 }
  })
  return { works, drones }
}

function disposeTree(node) {
  node.traverse((child) => { if (child.isMesh) child.geometry.dispose() })
}

export function createAsteroid(object) {
  const group = new THREE.Group()
  let current = object
  let built = null // { base, drones, works } once grown
  let wanted = worksOf(object)

  function grow() {
    const toStation = stationUnitsOf(current)
    const radius = 10 / toStation
    const { rock, ground } = growRock(current, radius, wanted.platform)
    // the highest ground under the base, and from it the footing's top and the station's plane
    let top = -Infinity
    for (let a = 0; a < 12; a++) for (const r of [0, 4.5, 9]) top = Math.max(top, ground(Math.cos((a * Math.PI) / 6) * r, Math.sin((a * Math.PI) / 6) * r))
    const floor = top + FOOTING_LIFT, deck = floor + DECK_LIFT
    const base = new THREE.Group() // in station units
    base.scale.setScalar(toStation)
    base.add(rock)
    if (wanted.platform) base.add(buildPlatform(ground, floor, deck))
    let drones = []
    if (wanted.mine) {
      const mine = buildMine(ground)
      base.add(mine.works)
      drones = mine.drones
    }
    clear()
    group.add(base)
    built = { base, drones, deck: deck * toStation, works: { ...wanted } }
  }

  function clear() {
    if (!built) return
    group.remove(built.base)
    disposeTree(built.base)
    built = null
  }

  return {
    group,
    get deck() {
      return built?.deck ?? null
    },
    update({ now }) {
      if (!built || built.works.platform !== wanted.platform || built.works.mine !== wanted.mine) {
        if (grownOnFrame === now) return
        grownOnFrame = now
        grow()
      }
      // the drones fly slow rounds about the derrick, each at its own height, dipping toward the bore
      const t = now / 1000
      for (const { drone, center, reach, lift, speed, phase } of built.drones) {
        const a = t * speed + phase, dip = 0.5 + 0.5 * Math.sin(a * 2 + phase)
        drone.position.set(center.x + Math.cos(a) * reach, center.y + Math.sin(a) * reach * 0.8, center.z + lift * (0.55 + 0.45 * dip))
        drone.rotation.set(0, 0, a + Math.PI / 2)
      }
    },
    refresh(object) {
      current = object
      // the old works stay shown until the new ones are grown (a levelled rock needs growing again)
      wanted = worksOf(object)
    },
    dispose: clear
  }
}
