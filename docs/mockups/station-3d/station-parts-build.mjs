// node station-parts-build.mjs  → station-parts.glb
// The space station in 3D, in parts the game shows or hides by what the station has. From the game's
// SVG station (sprites/station.svg.vue: the notched hexagon with its crossed opening); seen from
// above, every state keeps that outline.
//
//   frame                the station as first built, a port and nothing else: the hexagon and the
//                        opening's lip as beams with trusses between (you see through it), the spokes
//                        and hub, and a docking bay at each of the three pads
//   bracket-<building>   the empty mounting frame on a building's face, shown until it's built
//   yard, armory, autofactory   the building's module on its own face, and the third of the ring
//                        round it plated over: terraces, panels, window lights
//   complete             what a station with all three gets: corner towers, the tall spindle
//
// The big plated surfaces carry a painted skin (gen-station-texture.mjs): the ring's thirds use the
// "Plating" sheet, unrolled round them; the buildings' blocks and the towers use the repeating
// "Plates" sheet. The file holds their texture coordinates and the two materials by name; the page
// gives those materials their pictures. The frame is plain.
//
// The buildings' faces are the ones the SVG station's attachments use (libs/station-art.js): with the
// pads at 0°, 120° and 240° (sdk/game/docking.js), the yard at 180°, and — the SVG's angles run
// clockwise, the model's counter-clockwise — the armory at 60° and the autofactory at 300° here.
// Model axes: the SVG's plane is XY (its up is +Y), +Z toward the viewer. Units: the game's (SVG × 0.025).
import fs from 'node:fs'
import * as THREE from 'three'
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
// (the painted skin's layout; importing it also redraws the sheets)
import { LAYOUT } from './gen-station-texture.mjs'

const PATH = 'M291 0l61 35 15 -25 139 80 -15 25 61 36 0 71 28 0 0 160 -28 0 0 70 -63 36 14 24 -139 80 -14 -24 -59 34 -63 -37 -15 26 -139 -80 15 -26 -59 -33 0 -73 -30 0 0 -160 30 0 0 -68 62 -36 -15 -26 139 -81 15 27 60 -35zm83 196c47,36 64,100 42,155l-98 -57 56 -98zm22 188c-36,47 -99,63 -154,42l56 -99 98 57zm-188 22c-46,-36 -63,-100 -41,-154l98 56 -57 98zm-22 -188c37,-46 100,-63 155,-41l-57 98 -98 -57z'
const K = 0.025, CENTER = [291.25, 301]
const BUILDINGS = { 180: 'yard', 60: 'armory', 300: 'autofactory' }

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
let seed = 8
const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)

// ---- shapes ----
/** A flat outline (with holes) given thickness, centered on z; its edges beveled without growing the outline. */
function slab(points, holePaths, height, bevel, z = 0) {
  const shape = new THREE.Shape(points)
  for (const hole of holePaths) shape.holes.push(new THREE.Path(hole))
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 48 })
  geometry.translate(0, 0, z - height / 2 + bevel)
  return geometry
}
const circle = (radius, segments = 72) => Array.from({ length: segments }, (_, i) => new THREE.Vector2(Math.cos((i / segments) * Math.PI * 2) * radius, Math.sin((i / segments) * Math.PI * 2) * radius))
/** A shape turned around an upright axis through (x, y): [radius, z] pairs. */
function turned(profile, segments = 48, x = 0, y = 0) {
  const geometry = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), segments)
  geometry.rotateX(Math.PI / 2) // the lathe's axis is y; ours is z
  geometry.translate(x, y, 0)
  return geometry
}
/** A box lying in the plane: `along` gives its length and direction (a Vector2). */
function box(center, along, across, height, z = 0, bevel = u(1.5)) {
  const a = along.clone().normalize(), b = new THREE.Vector2(-a.y, a.x)
  const corner = (s, t) => center.clone().addScaledVector(a, (s * along.length()) / 2).addScaledVector(b, (t * across) / 2)
  return slab([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], [], height, bevel, z)
}
const beam = (from, to, across, height, z = 0) => box(from.clone().add(to).multiplyScalar(0.5), to.clone().sub(from), across, height, z, u(1))
/**
 * A closed outline in the (radius, z) plane carried round the axis, free to change on the way (so the
 * ring can follow the hexagon). `list`: [{ angle, points: [radius, z][] }], every one with the same
 * number of points, counter-clockwise with radius to the right and z up. Two outlines at the same angle
 * make a step. `closed`: all the way round; otherwise an arc, with its two ends capped.
 */
function swept(list, closed = true) {
  const position = [], index = [], steps = list.length, count = list[0].points.length
  for (const { angle, points } of list) for (const [r, z] of points) position.push(Math.cos(angle) * r, Math.sin(angle) * r, z)
  for (let i = 0; i < (closed ? steps : steps - 1); i++) for (let k = 0; k < count; k++) {
    const a = i * count + k, b = i * count + ((k + 1) % count), c = ((i + 1) % steps) * count + k, d = ((i + 1) % steps) * count + ((k + 1) % count)
    index.push(a, c, b, b, c, d)
  }
  if (!closed) for (const i of [0, steps - 1]) {
    // (each cap both ways round: only the side facing out is ever drawn)
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(list[i].points.map(([r, z]) => new THREE.Vector2(r, z)), [])) index.push(i * count + a, i * count + b, i * count + c, i * count + a, i * count + c, i * count + b)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setIndex(index)
  return geometry
}
/**
 * swept() for an arc, with the ring's skin on it: `across(angle)` is how far along the sheet (0–1),
 * `down[k]` the sheet's rows ([from, to], 0–1) for the stretch of outline from point k to the next.
 * Each stretch has its own rows, so a wall isn't a smear of the row beside it.
 */
function sweptSkin(list, across, down, plain) {
  const position = [], uv = [], steps = list.length, count = list[0].points.length
  const at = (i, k) => { const { angle, points } = list[i], [r, z] = points[k % count]; return [Math.cos(angle) * r, Math.sin(angle) * r, z] }
  for (let i = 0; i < steps - 1; i++) for (let k = 0; k < count; k++) {
    const u0 = across(list[i].angle), u1 = across(list[i + 1].angle), [v0, v1] = down[k]
    const a = [at(i, k), u0, v0], b = [at(i, k + 1), u0, v1], c = [at(i + 1, k), u1, v0], d = [at(i + 1, k + 1), u1, v1]
    for (const [p, s, t] of [a, c, b, b, c, d]) { position.push(...p); uv.push(s, t) }
  }
  for (const i of [0, steps - 1]) for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(list[i].points.map(([r, z]) => new THREE.Vector2(r, z)), [])) for (const k of [a, b, c, a, c, b]) { position.push(...at(i, k)); uv.push(...plain) }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return geometry
}
/**
 * A piece given the repeating plates: each face takes the sheet flat on, lined up with the piece's own
 * directions `a` and `b` in the plane (so seams run square to a building, whichever face it's on).
 */
const TILE = 2.6
function plated(geometry, a, b) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position, uv = []
  for (let i = 0; i < p.count; i += 3) {
    const v = [0, 1, 2].map((j) => new THREE.Vector3().fromBufferAttribute(p, i + j))
    const normal = new THREE.Vector3().crossVectors(v[1].clone().sub(v[0]), v[2].clone().sub(v[0])).normalize()
    const na = Math.abs(normal.dot(a)), nb = Math.abs(normal.dot(b)), nz = Math.abs(normal.z)
    for (const q of v) { const s = q.dot(a), t = q.dot(b); const [x, y] = nz >= na && nz >= nb ? [s, t] : nb >= na ? [s, q.z] : [t, q.z]; uv.push(x / TILE, y / TILE) }
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return g
}
/** A capsule lying in the plane, along `direction`. */
function capsule(center, direction, radius, length, z) {
  const geometry = new THREE.CapsuleGeometry(radius, length, 4, 14)
  geometry.rotateZ(Math.atan2(direction.y, direction.x) - Math.PI / 2)
  geometry.translate(center.x, center.y, z)
  return geometry
}
const Z = new THREE.Vector3(0, 0, 1)
const radial = (angle) => new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0), tangent = (angle) => new THREE.Vector3(-Math.sin(angle), Math.cos(angle), 0)
const flat = (v) => new THREE.Vector2(v.x, v.y)

// ---- parts ----
const parts = {}
const part = (name) => (parts[name] ??= { hull: [], lights: [], dark: [], plating: [], plates: [] })
/** A small pane on a surface (a window light, or a dark slot): `at` its middle, `across` and `up` its half-sizes, facing `out`. */
function pane(list, at, across, up, out) {
  const lifted = at.clone().addScaledVector(out.clone().normalize(), u(0.5))
  const corner = (i, j) => lifted.clone().addScaledVector(across, i).addScaledVector(up, j)
  const facing = new THREE.Vector3().crossVectors(across, up).dot(out) > 0
  list.push(new THREE.BufferGeometry().setFromPoints(facing ? [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, -1), corner(1, 1), corner(-1, 1)] : [corner(-1, -1), corner(1, 1), corner(1, -1), corner(-1, -1), corner(-1, 1), corner(1, 1)]))
}

const MODULE = u(44), SPOKE = u(30), OPENING = u(133.5), LIP_OUT = OPENING + u(16)
// the outline's points run corner, then a module's four, round the six faces
const corners = [0, 5, 10, 15, 20, 25].map((i) => outer[i])
const APOTHEM = corners[1].x
// (the hexagon's flats face left and right: a flat at angle 0, corners at 30°, 90°, …)
const edge = (angle) => APOTHEM / Math.cos(((((angle + Math.PI / 6) % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6)
const STEPS = 72, STEP = (Math.PI * 2) / STEPS

// ---- frame: the hexagon and the lip as beams, trusses between them ----
{
  const { hull, lights } = part('frame')
  // (the two rails have peaked tops: a flat top would catch none of the star's light, which comes along
  // the orbital plane; a peak is lit on one slope or the other all the way round)
  const rail = (inner, outerR, half, peak) => swept(Array.from({ length: STEPS }, (_, i) => { const angle = i * STEP, ri = inner(angle), ro = outerR(angle), mid = (ri + ro) / 2; return { angle, points: [[ri, -half], [mid, -half - peak], [ro, -half], [ro, half], [mid, half + peak], [ri, half]] } }))
  hull.push(rail((a) => edge(a) - u(24), edge, u(13), u(11)))
  hull.push(rail(() => OPENING, () => LIP_OUT, u(24), u(9)))
  for (let k = 0; k < 12; k++) {
    const angle = (k * Math.PI) / 6, corner = k % 2 === 1
    const from = flat(radial(angle).multiplyScalar(LIP_OUT - u(3))), to = flat(radial(angle).multiplyScalar(edge(angle) - u(20)))
    hull.push(box(from.clone().add(to).multiplyScalar(0.5), to.clone().sub(from), corner ? u(14) : u(9), corner ? u(26) : u(16), 0, corner ? u(6) : u(4)))
    // a diagonal each way across the bay to the next radial beam
    const next = angle + Math.PI / 6
    hull.push(beam(from, flat(radial(next).multiplyScalar(edge(next) - u(20))), u(4.5), u(5), u(5)))
    hull.push(beam(to, flat(radial(next).multiplyScalar(LIP_OUT - u(3))), u(4.5), u(5), -u(5)))
    // a beacon at each corner, and a work light halfway along each beam
    for (const side of [-1, 1]) pane(lights, radial(angle).multiplyScalar(corner ? edge(angle) - u(34) : (LIP_OUT + edge(angle)) / 2).setZ(side * (corner ? u(13) : u(8))), tangent(angle).multiplyScalar(u(corner ? 2.6 : 1.8)), radial(angle).multiplyScalar(u(corner ? 2.6 : 1.8)), Z.clone().multiplyScalar(side))
  }
  // the spokes: the crossed opening, thin, with a round collar where each meets the lip
  hull.push(slab(circle(OPENING + u(6)), holes, SPOKE, u(3)))
  for (let k = 0; k < 4; k++) {
    // (the spokes lie along 60°, 150°, 240° and 330°)
    const angle = ((60 + 90 * k) * Math.PI) / 180, at = radial(angle).multiplyScalar(OPENING - u(15))
    hull.push(turned([[0, -u(34)], [u(13), -u(34)], [u(19), -u(27)], [u(19), u(27)], [u(13), u(34)], [0, u(34)]], 24, at.x, at.y))
    for (const side of [-1, 1]) pane(lights, at.clone().setZ(side * u(34)), tangent(angle).multiplyScalar(u(3)), radial(angle).multiplyScalar(u(3)), Z.clone().multiplyScalar(side))
    for (const r of [0.35, 0.6]) pane(lights, radial(angle).multiplyScalar(OPENING * r).setZ(SPOKE / 2), tangent(angle).multiplyScalar(u(1.6)), radial(angle).multiplyScalar(u(5)), Z)
  }
  // the hub: a drum where the spokes meet, and a short tower
  hull.push(turned([[0, -u(58)], [u(14), -u(58)], [u(18), -u(54)], [u(24), -u(46)], [u(24), u(46)], [u(18), u(54)], [u(18), u(70)], [u(13), u(74)], [0, u(74)]]))
  for (let i = 0; i < 8; i++) { const angle = (i + 0.5) * (Math.PI / 4); for (const z of [30, -30]) pane(lights, radial(angle).multiplyScalar(u(24)).setZ(u(z)), tangent(angle).multiplyScalar(u(3.5)), Z.clone().multiplyScalar(u(1.6)), radial(angle)) }
}

// ---- the plated ring, a third of it with each building: three terraces stepping down from the lip
// to the hexagon's edge, in panels of uneven height. The star's light comes along the orbital plane:
// a flat top would catch none of it, so each terrace slopes down outward. (The same underneath.)
const LIP = u(64), SLOPE = u(8), BEVEL = u(5)
const TERRACES = [{ panels: 12, height: u(58), to: 0.36 }, { panels: 18, height: u(48), to: 0.7 }, { panels: 24, height: u(38), to: 1 }]
for (const terrace of TERRACES) terrace.lift = Array.from({ length: terrace.panels }, () => u(-2 + 6 * random() * random()))
const panelAt = (terrace, step) => Math.floor((((step % STEPS) + STEPS) % STEPS) / (STEPS / terrace.panels))
/** The ring's outline at an angle, for the panels that lie from `step` on. */
function ringOutline(angle, step) {
  const out = edge(angle)
  const half = [[OPENING, LIP], [LIP_OUT, LIP]]
  let from = LIP_OUT
  for (const terrace of TERRACES) {
    const to = LIP_OUT + (out - LIP_OUT) * terrace.to, height = terrace.height + terrace.lift[panelAt(terrace, step)], last = terrace.to === 1
    half.push([from, height], last ? [to - BEVEL, height - SLOPE] : [to, height - SLOPE])
    if (last) half.push([to, height - SLOPE - BEVEL])
    from = to
  }
  return [...half.map(([r, z]) => [r, -z]), ...half.slice().reverse()]
}
/** A point on a terrace's top: how far round, which terrace, how far across it (0–1). */
function onTerrace(angle, k, across) {
  const out = edge(angle), from = LIP_OUT + (out - LIP_OUT) * (k ? TERRACES[k - 1].to : 0), to = LIP_OUT + (out - LIP_OUT) * TERRACES[k].to
  const height = TERRACES[k].height + TERRACES[k].lift[panelAt(TERRACES[k], Math.floor(angle / STEP))]
  return radial(angle).multiplyScalar(from + (to - from) * across).setZ(height - SLOPE * across)
}
// the sheet's rows for each stretch of the outline (ringOutline: underneath from the opening out, the
// outer wall, the top from the edge in, the opening's wall)
const ROWS = ['lip', 'wall0', 'terrace0', 'wall1', 'terrace1', 'wall2', 'terrace2', 'bevel'].map((row) => LAYOUT[row].map((y) => y / LAYOUT.height))
const DOWN = [...ROWS, LAYOUT.outerWall.map((y) => y / LAYOUT.height).reverse(), ...ROWS.slice().reverse().map(([from, to]) => [to, from]), LAYOUT.innerWall.map((y) => y / LAYOUT.height)]
for (const [facing, name] of Object.entries(BUILDINGS)) {
  const { plating, lights } = part(name)
  // the third of the ring centered on the building's face (it ends at the middle of a docking bay each side)
  const first = (Number(facing) - 60) / 5, last = (Number(facing) + 60) / 5, ring = []
  for (let step = first; step <= last; step++) {
    const angle = step * STEP
    // where a panel ends on any terrace, the outline is given twice: once for the panels before, once for those after
    if (step > first && TERRACES.some((terrace) => (((step % STEPS) + STEPS) % STEPS) % (STEPS / terrace.panels) === 0)) ring.push({ angle, points: ringOutline(angle, step - 1) })
    if (step < last) ring.push({ angle, points: ringOutline(angle, step) })
  }
  plating.push(sweptSkin(ring, (angle) => (angle - first * STEP) / ((last - first) * STEP), DOWN, [0.5, LAYOUT.plain / LAYOUT.height]))
  // window lights: skylights in short rows on the terraces, slits on the steps between them and round the lip
  const within = () => (first + 1 + Math.floor(random() * (last - first - 2)) + 0.5) * STEP
  for (let k = 0; k < 3; k++) for (let i = 0; i < [9, 11, 13][k]; i++) {
    const angle = within(), across = 0.2 + 0.6 * random(), row = 1 + Math.floor(random() * 3)
    for (let n = 0; n < row; n++) { const a = angle + (n - (row - 1) / 2) * 0.018; pane(lights, onTerrace(a, k, across), tangent(a).multiplyScalar(u(1.6)), radial(a).multiplyScalar(u(2.6)), Z) }
  }
  for (let k = 0; k < 2; k++) for (let i = 0; i < 10; i++) {
    const angle = within(), wall = onTerrace(angle, k, 1), below = onTerrace(angle, k + 1, 0)
    if (wall.z - below.z > u(6)) pane(lights, wall.clone().setZ((wall.z + below.z) / 2), tangent(angle).multiplyScalar(u(3.5)), Z.clone().multiplyScalar(u(1.3)), radial(angle))
  }
  for (let i = 0; i < 8; i++) { const angle = (first + (i + 0.5) * ((last - first) / 8)) * STEP; pane(lights, radial(angle).multiplyScalar(LIP_OUT).setZ(LIP - u(6)), tangent(angle).multiplyScalar(u(4)), Z.clone().multiplyScalar(u(1.4)), radial(angle)) }
}

// ---- the six faces: a docking bay at each pad (frame), a bracket and a building's module on the others ----
for (let face = 0; face < 6; face++) {
  const [a, b, , d] = [1, 2, 3, 4].map((k) => outer[face * 5 + k])
  const outward = b.clone().sub(a).normalize(), along = d.clone().sub(a).normalize(), length = d.distanceTo(a), depth = b.distanceTo(a) + u(22)
  const origin = a.clone().addScaledVector(outward, -u(22)) // (reach into the ring, so the two join)
  const point = (s, t) => origin.clone().addScaledVector(along, s).addScaledVector(outward, t)
  const rect = (s0, s1, t0, t1) => [point(s0, t0), point(s0, t1), point(s1, t1), point(s1, t0)]
  // (to the nearest sixth of a turn: the SVG's hexagon is a degree off regular)
  const facing = (Math.round(((Math.atan2(outward.y, outward.x) * 180) / Math.PI + 360) / 60) * 60) % 360
  const out3 = new THREE.Vector3(outward.x, outward.y, 0), along3 = new THREE.Vector3(along.x, along.y, 0)
  const middle = (s, t, z) => { const p = point(s, t); return new THREE.Vector3(p.x, p.y, z) }
  const outerLights = (lights, places, half, z = 0) => { for (const s of places) pane(lights, middle(length * s, depth, z), along3.clone().multiplyScalar(u(half)), Z.clone().multiplyScalar(u(1.6)), out3) }

  if (facing % 120 === 0) {
    // a docking bay: walls round a sunken floor, a docking collar on it, guide lights
    const { hull, lights } = part('frame')
    hull.push(slab(rect(0, length, 0, depth), [rect(u(12), length - u(12), u(26), depth - u(7))], MODULE * 1.2, u(3)))
    hull.push(slab(rect(u(6), length - u(6), u(20), depth - u(4)), [], MODULE * 0.4, 0))
    const center = point(length / 2, (u(26) + depth - u(7)) / 2)
    hull.push(turned([[u(7), MODULE * 0.2], [u(11), MODULE * 0.2], [u(11), MODULE * 0.2 + u(4)], [u(7), MODULE * 0.2 + u(4)]], 20, center.x, center.y))
    for (const s of [0.2, 0.32, 0.68, 0.8]) pane(lights, middle(length * s, (u(26) + depth - u(7)) / 2, MODULE * 0.2), along3.clone().multiplyScalar(u(2.2)), out3.clone().multiplyScalar(u(4.5)), Z)
    outerLights(lights, [0.25, 0.5, 0.75], 7)
    continue
  }
  const building = BUILDINGS[facing]
  // the empty mounting frame, until the building is there
  {
    const { hull, lights } = part('bracket-' + building)
    hull.push(slab(rect(0, length, u(8), depth), [rect(u(7), length - u(7), u(15), depth - u(7))], u(14), u(1.5)))
    hull.push(beam(point(u(7), u(15)), point(length / 2, depth - u(7)), u(4.5), u(5)), beam(point(length - u(7), u(15)), point(length / 2, depth - u(7)), u(4.5), u(5)))
    outerLights(lights, [0.5], 3)
  }
  const { hull, lights, dark, plates } = part(building)
  const skin = (geometry) => plates.push(plated(geometry, along3, out3))
  if (building === 'yard') {
    // the ship yard: an open slip between two arms, a gantry over it, a hull on the slip
    skin(slab(rect(u(4), length - u(4), u(4), depth), [], u(10), u(1.5), -u(17)))
    skin(slab(rect(0, length, 0, u(18)), [], u(56), u(3)))
    for (const s of [0, length - u(18)]) skin(slab(rect(s, s + u(18), 0, depth), [], u(64), u(4)))
    for (const t of [0.5, 0.74, 0.96]) hull.push(beam(point(u(4), depth * t), point(length - u(4), depth * t), u(4.5), u(5), u(27)))
    hull.push(capsule(point(length / 2, depth * 0.66), along, u(9), u(62), -u(2)))
    for (const s of [u(9), length - u(9)]) for (const t of [0.45, 0.8]) pane(lights, middle(s, depth * t, u(32)), along3.clone().multiplyScalar(u(2.5)), out3.clone().multiplyScalar(u(3.5)), Z)
    for (const s of [0.3, 0.5, 0.7]) pane(lights, middle(length * s, depth * 0.3, -u(12)), along3.clone().multiplyScalar(u(4)), out3.clone().multiplyScalar(u(1.5)), Z)
    outerLights(lights, [0.06, 0.94], 3)
  }
  if (building === 'armory') {
    // the armory: a squat armoured block, a gun turret at each end (above and below)
    skin(slab(rect(0, length, 0, depth), [], u(54), u(14)))
    for (const s of [0.27, 0.73]) for (const side of [-1, 1]) {
      const at = point(length * s, depth * 0.5)
      hull.push(turned([[0, u(20)], [u(14), u(20)], [u(14), u(31)], [u(10), u(37)], [0, u(38)]].map(([r, z]) => [r, side * z]).sort(() => side), 20, at.x, at.y))
      for (const offset of [-u(4), u(4)]) hull.push(beam(point(length * s + offset, depth * 0.5), point(length * s + offset, depth - u(1)), u(3.2), u(3.2), side * u(30)))
    }
    pane(dark, middle(length / 2, depth * 0.55, u(27)), along3.clone().multiplyScalar(u(9)), out3.clone().multiplyScalar(u(5)), Z)
    outerLights(lights, [0.5], 9)
  }
  if (building === 'autofactory') {
    // the autofactory: a works block with three dark intake slots, two stacks, and a glow from inside
    skin(slab(rect(0, length, 0, depth), [], u(50), u(5)))
    for (const s of [0.34, 0.5, 0.66]) pane(dark, middle(length * s, depth * 0.56, u(25)), along3.clone().multiplyScalar(u(4)), out3.clone().multiplyScalar(u(13)), Z)
    for (const s of [0.12, 0.88]) {
      const at = point(length * s, depth * 0.55)
      hull.push(turned([[0, u(20)], [u(8), u(20)], [u(8), u(56)], [u(6), u(60)], [u(6), u(64)], [0, u(64)]], 16, at.x, at.y))
      pane(lights, new THREE.Vector3(at.x, at.y, u(64)), along3.clone().multiplyScalar(u(3.5)), out3.clone().multiplyScalar(u(3.5)), Z)
    }
    outerLights(lights, [0.5], 26, u(4))
    outerLights(lights, [0.2, 0.8], 5, -u(12))
  }
}

// ---- complete: what a station with everything gets ----
{
  const { hull, lights, plates } = part('complete')
  // towers at the six corners, each with a mast: they stand above the ring
  for (const corner of corners) {
    const angle = Math.atan2(corner.y, corner.x), at = corner.clone().setLength(corner.length() - u(38)), along = new THREE.Vector2(Math.cos(angle), Math.sin(angle))
    for (const tower of [box(at, along.clone().multiplyScalar(u(34)), u(30), u(112), u(12), u(4)), box(at, along.clone().multiplyScalar(u(22)), u(18), u(20), u(76), u(3))]) plates.push(plated(tower, radial(angle), tangent(angle)))
    hull.push(turned([[0, u(84)], [u(1.6), u(84)], [u(1.6), u(150)], [0, u(152)]], 8, at.x, at.y))
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const out = radial(angle).multiplyScalar(dx).add(tangent(angle).multiplyScalar(dy)), side = new THREE.Vector3().crossVectors(Z, out)
      pane(lights, new THREE.Vector3(at.x, at.y, u(58)).addScaledVector(out, dx ? u(17) : u(15)), side.multiplyScalar(u(8)), Z.clone().multiplyScalar(u(1.6)), out)
    }
  }
  // the spindle: a stepped tower and a long mast above the hub, a docking cone and a boom below.
  // It stays inside the spokes' crossing, so the outline doesn't change.
  hull.push(turned([[0, u(72)], [u(13), u(72)], [u(13), u(98)], [u(17), u(102)], [u(17), u(110)], [u(10), u(116)], [u(10), u(140)], [u(5), u(146)], [u(2.2), u(146)], [u(2.2), u(226)], [0, u(228)]]))
  hull.push(turned([[0, -u(196)], [u(2.5), -u(194)], [u(2.5), -u(150)], [u(8), -u(146)], [u(8), -u(118)], [u(12), -u(112)], [u(20), -u(96)], [u(20), -u(84)], [u(14), -u(78)], [u(14), -u(56)], [0, -u(56)]]))
  for (let i = 0; i < 8; i++) { const angle = (i + 0.5) * (Math.PI / 4); for (const [r, z, w] of [[13, 86, 2.2], [20, -90, 3]]) pane(lights, radial(angle).multiplyScalar(u(r)).setZ(u(z)), tangent(angle).multiplyScalar(u(w)), Z.clone().multiplyScalar(u(1.6)), radial(angle)) }
}

// ---- GLB: a node per part; each part's hull, lights and dark panes are its mesh's primitives ----
/** One primitive's worth: positions, normals and an index, from a list of geometries. */
function fused(list, skinned) {
  // (positions and normals only, so that touching faces of the same piece can share their corners)
  let geometry = mergeGeometries(list.map((piece) => { const g = piece.index ? piece.toNonIndexed() : piece; for (const name of Object.keys(g.attributes)) if (name !== 'position' && !(skinned && name === 'uv')) g.deleteAttribute(name); return g }))
  geometry = toCreasedNormals(geometry, (28 * Math.PI) / 180)
  geometry = mergeVertices(geometry, 1e-4)
  geometry.computeBoundingBox()
  return geometry
}
// The hull is the game's white. The window lights glow on their own, so the side away from the star
// still shows where the station is.
const MATERIALS = [
  { name: 'Hull', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.85 } },
  { name: 'Lights', pbrMetallicRoughness: { baseColorFactor: [1, 0.86, 0.62, 1], metallicFactor: 0, roughnessFactor: 1 }, emissiveFactor: [1, 0.86, 0.62], extensions: { KHR_materials_emissive_strength: { emissiveStrength: 2.5 } } },
  { name: 'Dark', pbrMetallicRoughness: { baseColorFactor: [0.03, 0.02, 0.06, 1], metallicFactor: 0, roughnessFactor: 0.9 } },
  // (these two get their pictures from the page: station-plating.svg and station-plates.svg)
  { name: 'Plating', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.8 } },
  { name: 'Plates', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.8 } }
]
const pad4 = (buffer, fill = 0) => Buffer.concat([buffer, Buffer.alloc((4 - (buffer.length % 4)) % 4, fill)])
const chunks = [], bufferViews = [], accessors = [], meshes = [], nodes = []
let offset = 0
const view = (data, target) => { const padded = pad4(data); bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.length, target }); chunks.push(padded); offset += padded.length; return bufferViews.length - 1 }
for (const [name, lists] of Object.entries(parts)) {
  const primitives = []
  let triangles = 0
  ;['hull', 'lights', 'dark', 'plating', 'plates'].forEach((kind, material) => {
    if (!lists[kind].length) return
    const skinned = material > 2, geometry = fused(lists[kind], skinned)
    const position = geometry.attributes.position.array, normal = geometry.attributes.normal.array, index = geometry.index.array
    const count = position.length / 3, wide = count > 65535
    triangles += index.length / 3
    accessors.push({ bufferView: view(Buffer.from(new Float32Array(position).buffer), 34962), componentType: 5126, count, type: 'VEC3', min: geometry.boundingBox.min.toArray(), max: geometry.boundingBox.max.toArray() })
    accessors.push({ bufferView: view(Buffer.from(new Float32Array(normal).buffer), 34962), componentType: 5126, count, type: 'VEC3' })
    accessors.push({ bufferView: view(Buffer.from((wide ? new Uint32Array(index) : new Uint16Array(index)).buffer), 34963), componentType: wide ? 5125 : 5123, count: index.length, type: 'SCALAR' })
    const attributes = { POSITION: accessors.length - 3, NORMAL: accessors.length - 2 }, indices = accessors.length - 1
    if (skinned) { accessors.push({ bufferView: view(Buffer.from(new Float32Array(geometry.attributes.uv.array).buffer), 34962), componentType: 5126, count, type: 'VEC2' }); attributes.TEXCOORD_0 = accessors.length - 1 }
    primitives.push({ attributes, indices, material })
  })
  nodes.push({ name, mesh: meshes.length })
  meshes.push({ name, primitives })
  console.log(name.padEnd(20), String(triangles).padStart(6), 'triangles')
}
const bin = Buffer.concat(chunks)
const gltf = { asset: { version: '2.0', generator: 'orbiter8 station-parts-build' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, extensionsUsed: ['KHR_materials_emissive_strength'], materials: MATERIALS, meshes, buffers: [{ byteLength: bin.length }], bufferViews, accessors }
const json = pad4(Buffer.from(JSON.stringify(gltf)), 0x20)
const header = Buffer.alloc(12)
header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8)
const chunk = (type, data) => { const h = Buffer.alloc(8); h.writeUInt32LE(data.length, 0); h.writeUInt32LE(type, 4); return Buffer.concat([h, data]) }
fs.writeFileSync('station-parts.glb', Buffer.concat([header, chunk(0x4e4f534a, json), chunk(0x004e4942, bin)]))
console.log('station-parts.glb', (fs.statSync('station-parts.glb').size / 1024).toFixed(0), 'KB')
