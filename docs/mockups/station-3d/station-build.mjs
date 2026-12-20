// node station-build.mjs  → station-flat.glb, station.glb
// The space station as a 3D model, from the game's SVG station (sprites/station.svg.vue: the notched
// hexagon with its crossed opening, none of the attachments). Seen from above, both models have
// exactly the SVG's outline.
//   station-flat.glb  the SVG's shape with thickness, nothing more
//   station.glb       the same outline built as a station: a terraced, panelled hexagonal ring, six
//                     modules on its faces (docking bays at the three pads), towers at the corners,
//                     thin spokes with collars, a tall spindle on the axis, and window lights
// Model axes: the SVG's plane is XY (its up is +Y), +Z is toward the viewer. Units: the game's
// (the SVG's × 0.025, so the hexagon is about 13 across).
import fs from 'node:fs'
import * as THREE from 'three'
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'

const PATH = 'M291 0l61 35 15 -25 139 80 -15 25 61 36 0 71 28 0 0 160 -28 0 0 70 -63 36 14 24 -139 80 -14 -24 -59 34 -63 -37 -15 26 -139 -80 15 -26 -59 -33 0 -73 -30 0 0 -160 30 0 0 -68 62 -36 -15 -26 139 -81 15 27 60 -35zm83 196c47,36 64,100 42,155l-98 -57 56 -98zm22 188c-36,47 -99,63 -154,42l56 -99 98 57zm-188 22c-46,-36 -63,-100 -41,-154l98 56 -57 98zm-22 -188c37,-46 100,-63 155,-41l-57 98 -98 -57z'
const K = 0.025, CENTER = [291.25, 301]

/** The path's closed outlines, in SVG units (only M/m, l, c and z occur, all relative but the first M). */
function outlines(d) {
  const out = []
  let at = [0, 0], start = [0, 0], current = null
  for (const [, command, rest] of d.matchAll(/([MmlcZz])([^MmlcZz]*)/g)) {
    const numbers = (rest.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)
    if (command === 'M' || command === 'm') { at = command === 'M' ? [numbers[0], numbers[1]] : [at[0] + numbers[0], at[1] + numbers[1]]; start = at; current = [at]; out.push(current) }
    if (command === 'l') for (let i = 0; i < numbers.length; i += 2) { at = [at[0] + numbers[i], at[1] + numbers[i + 1]]; current.push(at) }
    if (command === 'c') for (let i = 0; i < numbers.length; i += 6) {
      const p = [at, [at[0] + numbers[i], at[1] + numbers[i + 1]], [at[0] + numbers[i + 2], at[1] + numbers[i + 3]], [at[0] + numbers[i + 4], at[1] + numbers[i + 5]]]
      for (let s = 1; s <= 16; s++) { const t = s / 16, r = 1 - t; current.push([0, 1].map((k) => r * r * r * p[0][k] + 3 * r * r * t * p[1][k] + 3 * r * t * t * p[2][k] + t * t * t * p[3][k])) }
      at = p[3]
    }
    if (command === 'z' || command === 'Z') { if (Math.hypot(at[0] - start[0], at[1] - start[1]) < 0.5) current.pop(); at = start }
  }
  return out
}
const [outer, ...holes] = outlines(PATH).map((line) => line.map(([x, y]) => new THREE.Vector2((x - CENTER[0]) * K, -(y - CENTER[1]) * K)))
const u = (n) => n * K // SVG units → model units

/** A flat outline (with holes) given thickness, centered on z = 0; its edges beveled without growing the outline. */
function slab(points, holePaths, height, bevel, z = 0) {
  const shape = new THREE.Shape(points)
  for (const hole of holePaths) shape.holes.push(new THREE.Path(hole))
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 48 })
  geometry.translate(0, 0, z - height / 2 + bevel)
  return geometry
}
const circle = (radius, segments = 72) => Array.from({ length: segments }, (_, i) => new THREE.Vector2(Math.cos((i / segments) * Math.PI * 2) * radius, Math.sin((i / segments) * Math.PI * 2) * radius))
/** A shape turned around the axis (z): [radius, z] pairs from the bottom of the axis to the top. */
function turned(profile, segments = 48) {
  const geometry = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), segments)
  geometry.rotateX(Math.PI / 2) // the lathe's axis is y; ours is z
  return geometry
}
/**
 * A closed outline in the (radius, z) plane carried round the axis, free to change on the way (so the
 * ring can follow the hexagon). `outlines`: [{ angle, points: [radius, z][] }] round the full turn,
 * every one with the same number of points, counter-clockwise with radius to the right and z up. Two
 * outlines at the same angle make a step.
 */
function swept(outlines) {
  const position = [], index = [], steps = outlines.length, count = outlines[0].points.length
  for (const { angle, points } of outlines) for (const [r, z] of points) position.push(Math.cos(angle) * r, Math.sin(angle) * r, z)
  for (let i = 0; i < steps; i++) for (let k = 0; k < count; k++) {
    const a = i * count + k, b = i * count + ((k + 1) % count), c = ((i + 1) % steps) * count + k, d = ((i + 1) % steps) * count + ((k + 1) % count)
    index.push(a, c, b, b, c, d)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setIndex(index)
  return geometry
}
function box(center, along, across, height, z = 0, bevel = u(1.5)) {
  // a box lying in the plane: `along` its length's direction (a Vector2), sizes in model units
  const a = along.clone().normalize(), b = new THREE.Vector2(-a.y, a.x)
  const corner = (s, t) => center.clone().addScaledVector(a, (s * along.length()) / 2).addScaledVector(b, (t * across) / 2)
  return slab([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], [], height, bevel, z)
}

/** One primitive's worth: positions, normals and an index, from a list of geometries. */
function fused(parts) {
  // (positions and normals only, so that touching faces of the same part can share their corners)
  let geometry = mergeGeometries(parts.map((part) => { const g = part.index ? part.toNonIndexed() : part; for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name); return g }))
  geometry = toCreasedNormals(geometry, (28 * Math.PI) / 180)
  geometry = mergeVertices(geometry, 1e-4)
  geometry.computeBoundingBox()
  return geometry
}
// The hull is the game's white. The window lights glow on their own, so the side away from the star
// still shows where the station is.
const MATERIALS = [
  { name: 'Hull', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.85 } },
  { name: 'Lights', pbrMetallicRoughness: { baseColorFactor: [1, 0.86, 0.62, 1], metallicFactor: 0, roughnessFactor: 1 }, emissiveFactor: [1, 0.86, 0.62], extensions: { KHR_materials_emissive_strength: { emissiveStrength: 2.5 } } }
]
function finish(parts, file, lights = []) {
  const groups = [fused(parts), ...(lights.length ? [fused(lights)] : [])]
  const pad4 = (buffer, fill = 0) => Buffer.concat([buffer, Buffer.alloc((4 - (buffer.length % 4)) % 4, fill)])
  const chunks = [], bufferViews = [], accessors = [], primitives = []
  let offset = 0, triangles = 0
  const view = (data, target) => { const padded = pad4(data); bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.length, target }); chunks.push(padded); offset += padded.length; return bufferViews.length - 1 }
  groups.forEach((geometry, material) => {
    const position = geometry.attributes.position.array, normal = geometry.attributes.normal.array, index = geometry.index.array
    const count = position.length / 3, wide = count > 65535
    triangles += index.length / 3
    accessors.push({ bufferView: view(Buffer.from(new Float32Array(position).buffer), 34962), componentType: 5126, count, type: 'VEC3', min: geometry.boundingBox.min.toArray(), max: geometry.boundingBox.max.toArray() })
    accessors.push({ bufferView: view(Buffer.from(new Float32Array(normal).buffer), 34962), componentType: 5126, count, type: 'VEC3' })
    accessors.push({ bufferView: view(Buffer.from((wide ? new Uint32Array(index) : new Uint16Array(index)).buffer), 34963), componentType: wide ? 5125 : 5123, count: index.length, type: 'SCALAR' })
    primitives.push({ attributes: { POSITION: accessors.length - 3, NORMAL: accessors.length - 2 }, indices: accessors.length - 1, material })
  })
  const bin = Buffer.concat(chunks)
  const gltf = {
    asset: { version: '2.0', generator: 'orbiter8 station-build' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'Station' }],
    extensionsUsed: lights.length ? ['KHR_materials_emissive_strength'] : undefined,
    materials: MATERIALS.slice(0, groups.length), meshes: [{ name: 'Station', primitives }], buffers: [{ byteLength: bin.length }], bufferViews, accessors
  }
  const json = pad4(Buffer.from(JSON.stringify(gltf)), 0x20)
  const header = Buffer.alloc(12)
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8)
  const chunk = (type, data) => { const h = Buffer.alloc(8); h.writeUInt32LE(data.length, 0); h.writeUInt32LE(type, 4); return Buffer.concat([h, data]) }
  fs.writeFileSync(file, Buffer.concat([header, chunk(0x4e4f534a, json), chunk(0x004e4942, bin)]))
  console.log(file, ':', triangles, 'triangles,', (fs.statSync(file).size / 1024).toFixed(0), 'KB')
}

// ---- 1. the SVG's shape with thickness ----
finish([slab(outer, holes, u(80), u(4))], 'station-flat.glb')

// ---- 2. the same outline, as a station ----
{
  let seed = 8
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
  const MODULE = u(44), SPOKE = u(30), OPENING = u(133.5)
  const parts = [], lights = []
  // the outline's points run corner, then a module's four, round the six faces
  const corners = [0, 5, 10, 15, 20, 25].map((i) => outer[i])
  const APOTHEM = corners[1].x
  // (the hexagon's flats face left and right: a flat at angle 0, corners at 30°, 90°, …)
  const edge = (angle) => APOTHEM / Math.cos(((((angle + Math.PI / 6) % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6)
  /** A small glowing pane: `at` its middle, `across` and `up` its half-sizes as vectors, lifted off the surface along `out`. */
  function pane(at, across, up, out) {
    const lifted = at.clone().addScaledVector(out.clone().normalize(), u(0.5))
    const corner = (i, j) => lifted.clone().addScaledVector(across, i).addScaledVector(up, j)
    const geometry = new THREE.BufferGeometry().setFromPoints([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, -1), corner(1, 1), corner(-1, 1)])
    // (wound to face outward)
    if (new THREE.Vector3().crossVectors(across, up).dot(out) < 0) geometry.setFromPoints([corner(-1, -1), corner(1, 1), corner(1, -1), corner(-1, -1), corner(-1, 1), corner(1, 1)])
    lights.push(geometry)
  }
  const Z = new THREE.Vector3(0, 0, 1)
  const radial = (angle) => new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0), tangent = (angle) => new THREE.Vector3(-Math.sin(angle), Math.cos(angle), 0)

  // ---- the ring: the plain hexagon round the opening, in three terraces that step down from a lip
  // at the opening to the hexagon's edge, each terrace in panels of uneven height. The star's light
  // comes along the orbital plane: a flat top would catch none of it, but every step and panel edge
  // is a small wall that does. (The same underneath.)
  const STEPS = 72, LIP = u(64), LIP_OUT = OPENING + u(16)
  const TERRACES = [{ panels: 12, height: u(58), to: 0.36 }, { panels: 18, height: u(48), to: 0.7 }, { panels: 24, height: u(38), to: 1 }]
  for (const terrace of TERRACES) terrace.lift = Array.from({ length: terrace.panels }, () => u(-2 + 6 * random() * random()))
  // (each terrace slopes down outward as well: seen from straight above a step's wall is edge-on, so it's the slope that shows the light)
  const SLOPE = u(8), BEVEL = u(5)
  /** The ring's outline at an angle, for the panels that lie on one side of it (`step` counts panels' own steps). */
  function ringOutline(angle, step) {
    const out = edge(angle)
    const half = [[OPENING, LIP], [LIP_OUT, LIP]]
    let from = LIP_OUT
    for (const terrace of TERRACES) {
      const to = LIP_OUT + (out - LIP_OUT) * terrace.to, height = terrace.height + terrace.lift[Math.floor(((step + STEPS) % STEPS) / (STEPS / terrace.panels))]
      const last = terrace.to === 1
      half.push([from, height], last ? [to - BEVEL, height - SLOPE] : [to, height - SLOPE])
      if (last) half.push([to, height - SLOPE - BEVEL])
      from = to
    }
    return [...half.map(([r, z]) => [r, -z]), ...half.slice().reverse()]
  }
  const ring = []
  for (let step = 0; step < STEPS; step++) {
    const angle = (step / STEPS) * Math.PI * 2
    // where a panel ends on any terrace, the outline is given twice: once for the panels before, once for those after
    const boundary = TERRACES.some((terrace) => step % (STEPS / terrace.panels) === 0)
    if (boundary) ring.push({ angle, points: ringOutline(angle, step - 1) })
    ring.push({ angle, points: ringOutline(angle, step) })
  }
  parts.push(swept(ring))
  /** A point on a terrace's top: how far round, which terrace, how far across it (0–1). */
  function onTerrace(angle, k, across) {
    const out = edge(angle), from = LIP_OUT + (out - LIP_OUT) * (k ? TERRACES[k - 1].to : 0), to = LIP_OUT + (out - LIP_OUT) * TERRACES[k].to
    const step = Math.floor((angle / (Math.PI * 2)) * STEPS)
    const height = TERRACES[k].height + TERRACES[k].lift[Math.floor(step / (STEPS / TERRACES[k].panels))]
    return radial(angle).multiplyScalar(from + (to - from) * across).setZ(height - SLOPE * across)
  }
  // window lights on the terraces (skylights, in short rows), on the steps between them, and round the lip
  for (let k = 0; k < 3; k++) for (let i = 0; i < [26, 34, 40][k]; i++) {
    const angle = (Math.floor(random() * STEPS) + 0.5) * ((Math.PI * 2) / STEPS), across = 0.2 + 0.6 * random(), row = 1 + Math.floor(random() * 3)
    for (let n = 0; n < row; n++) {
      const a = angle + (n - (row - 1) / 2) * 0.018
      pane(onTerrace(a, k, across), tangent(a).multiplyScalar(u(1.6)), radial(a).multiplyScalar(u(2.6)), Z)
    }
  }
  for (let k = 0; k < 2; k++) for (let i = 0; i < 30; i++) {
    const angle = random() * Math.PI * 2, wall = onTerrace(angle, k, 1), below = onTerrace(angle, k + 1, 0)
    if (wall.z - below.z > u(6)) pane(wall.clone().setZ((wall.z + below.z) / 2), tangent(angle).multiplyScalar(u(3.5)), Z.clone().multiplyScalar(u(1.3)), radial(angle))
  }
  for (let i = 0; i < 24; i++) { const angle = ((i + 0.5) / 24) * Math.PI * 2; pane(radial(angle).multiplyScalar(LIP_OUT).setZ(LIP - u(6)), tangent(angle).multiplyScalar(u(4)), Z.clone().multiplyScalar(u(1.4)), radial(angle)) }

  // ---- towers at the six corners, each with a mast: they stand above the ring ----
  for (const corner of corners) {
    const angle = Math.atan2(corner.y, corner.x), at = corner.clone().setLength(corner.length() - u(38))
    const along = new THREE.Vector2(Math.cos(angle), Math.sin(angle))
    parts.push(box(at, along.clone().multiplyScalar(u(34)), u(30), u(112), u(12), u(4)))
    parts.push(box(at, along.clone().multiplyScalar(u(22)), u(18), u(20), u(76), u(3)))
    const mast = turned([[0, u(84)], [u(1.6), u(84)], [u(1.6), u(150)], [0, u(152)]], 8)
    mast.translate(at.x, at.y, 0)
    parts.push(mast)
    // a lit window band round the tower's top
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const out = radial(angle).multiplyScalar(dx).add(tangent(angle).multiplyScalar(dy)), side = new THREE.Vector3().crossVectors(Z, out)
      pane(new THREE.Vector3(at.x, at.y, u(58)).addScaledVector(out, dx ? u(17) : u(15)), side.multiplyScalar(u(8)), Z.clone().multiplyScalar(u(1.6)), out)
    }
  }

  // ---- the six modules on the faces, lower than the ring. At the three docking pads (0°, 120°, 240°:
  // sdk/game/docking.js) a module is an open bay: walls round a sunken, lit floor. The others are closed.
  for (let face = 0; face < 6; face++) {
    const [a, b, c, d] = [1, 2, 3, 4].map((k) => outer[face * 5 + k])
    const outward = b.clone().sub(a).normalize(), along = d.clone().sub(a).normalize(), length = d.distanceTo(a), depth = b.distanceTo(a) + u(22)
    const origin = a.clone().addScaledVector(outward, -u(22)) // (reach into the ring, so the two join)
    const point = (s, t) => origin.clone().addScaledVector(along, s).addScaledVector(outward, t)
    const rect = (s0, s1, t0, t1) => [point(s0, t0), point(s0, t1), point(s1, t1), point(s1, t0)]
    const facing = Math.round((Math.atan2(outward.y, outward.x) * 180) / Math.PI + 360) % 360
    const out3 = new THREE.Vector3(outward.x, outward.y, 0), along3 = new THREE.Vector3(along.x, along.y, 0)
    const middle = (s, t, z) => { const p = point(s, t); return new THREE.Vector3(p.x, p.y, z) }
    if (facing % 120 === 0) {
      parts.push(slab(rect(0, length, 0, depth), [rect(u(12), length - u(12), u(26), depth - u(7))], MODULE * 1.2, u(3)))
      parts.push(slab(rect(u(6), length - u(6), u(20), depth - u(4)), [], MODULE * 0.4, 0))
      // the docking collar on the bay's floor, and its guide lights
      const collar = turned([[u(7), MODULE * 0.2], [u(11), MODULE * 0.2], [u(11), MODULE * 0.2 + u(4)], [u(7), MODULE * 0.2 + u(4)]], 20)
      const center = point(length / 2, (u(26) + depth - u(7)) / 2)
      collar.translate(center.x, center.y, 0)
      parts.push(collar)
      for (const s of [0.2, 0.32, 0.68, 0.8]) pane(middle(length * s, (u(26) + depth - u(7)) / 2, MODULE * 0.2), along3.clone().multiplyScalar(u(2.2)), out3.clone().multiplyScalar(u(4.5)), Z)
      for (const s of [0.25, 0.5, 0.75]) pane(middle(length * s, depth, 0), along3.clone().multiplyScalar(u(7)), Z.clone().multiplyScalar(u(2)), out3)
    } else {
      parts.push(slab(rect(0, length, 0, depth), [], MODULE, u(11))) // (a wide chamfer: it catches the light a flat top would miss)
      for (const side of [-1, 1]) {
        parts.push(box(point(length / 2, depth / 2 + u(4)), along.clone().multiplyScalar(length * 0.5), u(16), u(7), (side * (MODULE + u(5))) / 2))
        for (const s of [0.14, 0.86]) parts.push(box(point(length * s, depth / 2 + u(4)), outward.clone().multiplyScalar(u(20)), u(8), u(5), (side * (MODULE + u(3))) / 2))
      }
      for (const s of [0.2, 0.4, 0.6, 0.8]) pane(middle(length * s, depth, 0), along3.clone().multiplyScalar(u(4)), Z.clone().multiplyScalar(u(1.5)), out3)
    }
  }

  // ---- the spokes: the crossed opening, thin, with a round collar where each meets the ring ----
  parts.push(slab(circle(OPENING + u(6)), holes, SPOKE, u(3)))
  for (let k = 0; k < 4; k++) {
    // (the spokes lie along 60°, 150°, 240° and 330°)
    const angle = ((60 + 90 * k) * Math.PI) / 180
    const collar = turned([[0, -u(34)], [u(13), -u(34)], [u(19), -u(27)], [u(19), u(27)], [u(13), u(34)], [0, u(34)]], 24)
    collar.translate(Math.cos(angle) * (OPENING - u(15)), Math.sin(angle) * (OPENING - u(15)), 0)
    parts.push(collar)
    for (const side of [-1, 1]) pane(radial(angle).multiplyScalar(OPENING - u(15)).setZ(side * u(34)), tangent(angle).multiplyScalar(u(3)), radial(angle).multiplyScalar(u(3)), Z.clone().multiplyScalar(side))
    for (const r of [0.35, 0.6]) pane(radial(angle).multiplyScalar(OPENING * r).setZ(SPOKE / 2), tangent(angle).multiplyScalar(u(1.6)), radial(angle).multiplyScalar(u(5)), Z)
  }

  // ---- the spindle on the axis: a drum where the spokes meet, a stepped tower and a long mast above,
  // a docking cone and a boom below. It stays inside the spokes' crossing, so the outline doesn't change.
  parts.push(turned([
    [0, -u(196)], [u(2.5), -u(194)], [u(2.5), -u(150)], [u(8), -u(146)], [u(8), -u(118)], [u(12), -u(112)], [u(20), -u(96)], [u(20), -u(84)], [u(14), -u(78)], [u(14), -u(60)], [u(18), -u(54)], [u(24), -u(46)],
    [u(24), u(46)], [u(18), u(54)], [u(18), u(70)], [u(13), u(74)], [u(13), u(98)], [u(17), u(102)], [u(17), u(110)], [u(10), u(116)], [u(10), u(140)], [u(5), u(146)], [u(2.2), u(146)], [u(2.2), u(226)], [0, u(228)]
  ]))
  for (let i = 0; i < 8; i++) {
    const angle = ((i + 0.5) / 8) * Math.PI * 2
    for (const [r, z, w] of [[24, 30, 3.5], [24, -30, 3.5], [13, 86, 2.2], [20, -90, 3]]) pane(radial(angle).multiplyScalar(u(r)).setZ(u(z)), tangent(angle).multiplyScalar(u(w)), Z.clone().multiplyScalar(u(1.6)), radial(angle))
  }
  finish(parts, 'station.glb', lights)
}
