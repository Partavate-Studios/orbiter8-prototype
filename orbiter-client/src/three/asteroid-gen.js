// An asteroid grown from a seed: a natural rock, not a drawing. Plain JavaScript, no libraries, so the
// game can grow each asteroid where it's needed (nothing to download) and a test can run it in Node.
//
//   growAsteroid({ seed, kind, detail }) → { position, normal, color, index, triangles }
//
// kind: 0 carbonaceous (dark, rounded rubble, soft old craters, a little ice in some crater floors),
//       1 silicate (tan stone, lumpy, sharper craters, a few broken faces),
//       2 metallic (grey-blue, a shard of something bigger: many flat broken faces, few craters).
// detail: how many times the starting 20-sided ball is split (4: 5,120 triangles; 5: 20,480; 6: 81,920).
// The rock is centered, and scaled so its farthest point is 1 from the middle. `color` is per corner,
// in linear light (what three.js vertex colours want).
//
// How it's made: every point of a ball is moved in or out along its own direction, by, in order: the
// overall shape (a stretched ball, sometimes with a second lobe), big lumps, flat breaks (planes that
// cut it), craters (a bowl and a raised rim each), and fine roughness.
//
// (Approved as docs/mockups/asteroids-3d/asteroid-gen.mjs; the 3D layer's asteroid is three/bodies/asteroid.js.)
import { BELT } from '@/libs/palette'

export const KINDS = ['carbonaceous', 'silicate', 'metallic']
const RECIPES = [
  { lobe: 0.4, lumps: 0.2, cuts: [1, 3], cutAt: [0.6, 0.85], cutSoft: 0.14, craters: 46, fresh: [0.3, 0.75], rough: 0.016, boulders: 0.03, grooves: 0, ice: 0.25, dim: 0.8 },
  { lobe: 0.25, lumps: 0.2, cuts: [4, 7], cutAt: [0.5, 0.8], cutSoft: 0.05, craters: 60, fresh: [0.45, 1], rough: 0.016, boulders: 0.008, grooves: 0.008, ice: 0, dim: 0.95 },
  { lobe: 0.08, lumps: 0.14, cuts: [12, 18], cutAt: [0.42, 0.72], cutSoft: 0.015, craters: 18, fresh: [0.5, 1], rough: 0.007, boulders: 0, grooves: 0.012, ice: 0, dim: 0.9 }
]
const ICE = [0.66, 0.81, 0.91]

function generator(seed) { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) }
/** Smooth noise in three dimensions, about -1 to 1 (Perlin's, with its table shuffled by the seed). */
function noise(random) {
  const p = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [p[i], p[j]] = [p[j], p[i]] }
  const perm = new Uint8Array(512)
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10), lerp = (a, b, t) => a + (b - a) * t
  const grad = (hash, x, y, z) => { const h = hash & 15, u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v) }
  return (x, y, z) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z)
    const u = fade(x), v = fade(y), w = fade(z)
    const A = perm[X] + Y, AA = perm[A] + Z, AB = perm[A + 1] + Z, B = perm[X + 1] + Y, BA = perm[B] + Z, BB = perm[B + 1] + Z
    return lerp(lerp(lerp(grad(perm[AA], x, y, z), grad(perm[BA], x - 1, y, z), u), lerp(grad(perm[AB], x, y - 1, z), grad(perm[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(grad(perm[AA + 1], x, y, z - 1), grad(perm[BA + 1], x - 1, y, z - 1), u), lerp(grad(perm[AB + 1], x, y - 1, z - 1), grad(perm[BB + 1], x - 1, y - 1, z - 1), u), v), w)
  }
}
/** A ball of triangles: a 20-sided one, each triangle split in four `detail` times. */
function ball(detail) {
  const t = (1 + Math.sqrt(5)) / 2
  let points = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((v) => { const l = Math.hypot(...v); return v.map((c) => c / l) })
  let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
  for (let level = 0; level < detail; level++) {
    const between = new Map(), next = []
    const middle = (a, b) => {
      const key = a < b ? a * 1e6 + b : b * 1e6 + a
      if (!between.has(key)) { const m = [0, 1, 2].map((k) => points[a][k] + points[b][k]), l = Math.hypot(...m); between.set(key, points.push(m.map((c) => c / l)) - 1) }
      return between.get(key)
    }
    for (const [a, b, c] of faces) { const ab = middle(a, b), bc = middle(b, c), ca = middle(c, a); next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]) }
    faces = next
  }
  return { points, faces }
}
const hex = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
const clamp = (x) => Math.min(1, Math.max(0, x))

export function growAsteroid({ seed = 1, kind = 0, detail = 5 } = {}) {
  const recipe = RECIPES[kind], random = generator(seed * 7919 + kind * 104729 + 17), n = noise(random)
  const between = (from, to) => from + (to - from) * random()
  const direction = () => { const z = between(-1, 1), a = between(0, Math.PI * 2), s = Math.sqrt(1 - z * z); return [Math.cos(a) * s, Math.sin(a) * s, z] }
  const layers = (x, y, z, count) => { let sum = 0, size = 1, scale = 1; for (let i = 0; i < count; i++) { sum += n(x * scale, y * scale, z * scale) * size; size *= 0.5; scale *= 2.03 } return sum }

  // the overall shape: a stretched ball, and sometimes a second lobe (two rocks that settled together)
  const axes = [1, between(0.68, 0.92), between(0.55, 0.8)]
  const lobe = random() < recipe.lobe ? { center: direction().map((c, i) => c * between(0.5, 0.68) * (i === 0 ? 1.3 : 0.6)), radius: between(0.72, 0.86) } : null
  const where = [between(0, 50), between(0, 50), between(0, 50)]
  // flat breaks
  const cuts = Array.from({ length: Math.round(between(...recipe.cuts)) }, () => ({ normal: direction(), height: between(...recipe.cutAt) }))
  // craters: many small, a few large; each as old (soft) or fresh (sharp) as it happens to be
  const craters = Array.from({ length: recipe.craters }, (_, i) => {
    const size = i < 2 ? between(0.4, 0.75) : 0.085 + 0.38 * Math.pow(random(), 2.4)
    return { center: direction(), size, fresh: between(...recipe.fresh) * (i < 2 ? 0.6 : 1), icy: random() < recipe.ice }
  })
  const softMax = (a, b, k) => 0.5 * (a + b + Math.sqrt((a - b) * (a - b) + k * k)), softMin = (a, b, k) => 0.5 * (a + b - Math.sqrt((a - b) * (a - b) + k * k))

  const { points, faces } = ball(detail)
  const count = points.length
  const position = new Float32Array(count * 3), color = new Float32Array(count * 3), normal = new Float32Array(count * 3)
  const dark = hex(BELT.rock[kind]), light = hex(BELT.rockLight[kind])
  for (let i = 0; i < count; i++) {
    const [x, y, z] = points[i]
    let r = 1 / Math.sqrt((x / axes[0]) ** 2 + (y / axes[1]) ** 2 + (z / axes[2]) ** 2)
    if (lobe) { const along = x * lobe.center[0] + y * lobe.center[1] + z * lobe.center[2], inside = along * along - lobe.center.reduce((s, c) => s + c * c, 0) + lobe.radius ** 2; if (inside > 0) r = softMax(r, along + Math.sqrt(inside), 0.16) }
    r *= 1 + recipe.lumps * layers(x * 1.25 + where[0], y * 1.25 + where[1], z * 1.25 + where[2], 2)
    let broken = 0
    for (const cut of cuts) {
      const facing = x * cut.normal[0] + y * cut.normal[1] + z * cut.normal[2]
      if (facing > 0.08) { const to = cut.height / facing, before = r; r = softMin(r, to, recipe.cutSoft); broken = Math.max(broken, clamp((before - r) / 0.08)) }
    }
    let floor = 0, rim = 0, ice = 0
    for (const crater of craters) {
      const dot = x * crater.center[0] + y * crater.center[1] + z * crater.center[2]
      if (dot < Math.cos(crater.size * 2.2)) continue
      const across = Math.acos(Math.min(1, dot)) / crater.size, depth = crater.size * 0.3 * crater.fresh
      const raised = Math.exp(-(((across - 1) / 0.28) ** 2))
      r += depth * 0.3 * raised
      rim = Math.max(rim, raised * crater.fresh)
      if (across < 1) { const bowl = 1 - across * across; r -= depth * bowl; floor = Math.max(floor, bowl * crater.fresh); if (crater.icy && crater.size > 0.07 && crater.size < 0.3) ice = Math.max(ice, clamp((bowl - 0.6) * 4)) }
    }
    const fine = layers(x * 6 + where[1], y * 6 + where[2], z * 6 + where[0], 4)
    r *= 1 + recipe.rough * fine + recipe.boulders * Math.abs(layers(x * 22 + where[2], y * 22, z * 22, 2)) - recipe.grooves * (1 - Math.abs(n(x * 9 + where[0], y * 9, z * 9)))
    position[i * 3] = x * r; position[i * 3 + 1] = y * r; position[i * 3 + 2] = z * r
    // colour: the rock's two tones in patches, speckled; crater floors darker, fresh rims and fresh breaks paler
    let tone = mix(dark, light, clamp(0.5 + 0.9 * layers(x * 2.1 + where[2], y * 2.1 + where[0], z * 2.1 + where[1], 3)))
    const shade = recipe.dim * (0.9 + 0.22 * fine) * (1 - 0.3 * floor) * (1 + 0.22 * rim) * (1 + (kind === 2 ? 0.3 : 0.12) * broken)
    tone = tone.map((v) => v * shade)
    if (ice > 0) tone = mix(tone, ICE, ice * clamp(0.35 + 0.9 * n(x * 30, y * 30, z * 30)) * 0.75)
    for (let k = 0; k < 3; k++) color[i * 3 + k] = Math.pow(clamp(tone[k]), 2.2)
  }
  // centered, and its farthest point 1 from the middle
  const middle = [0, 0, 0]
  for (let i = 0; i < count * 3; i++) middle[i % 3] += position[i] / count
  let far = 0
  for (let i = 0; i < count; i++) { for (let k = 0; k < 3; k++) position[i * 3 + k] -= middle[k]; far = Math.max(far, Math.hypot(position[i * 3], position[i * 3 + 1], position[i * 3 + 2])) }
  for (let i = 0; i < count * 3; i++) position[i] /= far
  // smooth normals: each corner's is the sum of its triangles' (bigger triangles count for more)
  const index = new Uint32Array(faces.length * 3)
  faces.forEach(([a, b, c], f) => {
    index[f * 3] = a; index[f * 3 + 1] = b; index[f * 3 + 2] = c
    const ax = position[a * 3], ay = position[a * 3 + 1], az = position[a * 3 + 2]
    const ux = position[b * 3] - ax, uy = position[b * 3 + 1] - ay, uz = position[b * 3 + 2] - az, vx = position[c * 3] - ax, vy = position[c * 3 + 1] - ay, vz = position[c * 3 + 2] - az
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    for (const corner of [a, b, c]) { normal[corner * 3] += nx; normal[corner * 3 + 1] += ny; normal[corner * 3 + 2] += nz }
  })
  for (let i = 0; i < count; i++) { const l = Math.hypot(normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) normal[i * 3 + k] /= l }
  return { position, normal, color, index, triangles: faces.length }
}
