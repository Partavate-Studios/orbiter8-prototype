// A planet's map (sdk/game/planet-map.js) as small pictures, painted once per planet and kept: the
// planet's face in the star map, and the backdrop of its owner's menu. A demo (branch
// planet-maps-demo): the map is only looked at, nothing is built on it.
//
// The planet doesn't turn, so everything that would cost something every frame is painted into the
// picture instead: the map bent onto a sphere, its clouds, and a darkening toward the limb. The face
// reads the map's cells directly, pixel by pixel (drawing 8,000 hexes first took 100 ms a planet);
// the flat picture is only painted when a menu asks for it.
//
// `?maps=off` in the address draws planets as before, for comparing; `?clouds=off` leaves the clouds out.
import { TERRAINS, mapColumns, planetMap } from '@orbiter8/sdk/game/planet-map'

const params = typeof location === 'undefined' ? null : new URLSearchParams(location.search)
export const PLANET_MAPS = params?.get('maps') !== 'off'
export const PLANET_CLOUDS = params?.get('clouds') !== 'off'

// Hexes around the equator: by the planet's size (the SDK's mapColumns), 32 for the smallest worlds to
// 256 for gas giants. `?tiles=128` (or 32, 64, 256, 512) in the address gives every planet
// that size instead, for comparing.
const TILES = [32, 64, 128, 256, 512].find((size) => size === Number(params?.get('tiles')))
/** The flat map (the menu's backdrop), in pixels across, whatever the map's size. */
const FLAT = 1024
/** The planet's face, in pixels across: enough for the selection card and a close zoom. */
const FACE = 512
// Worlds with weather: Terrestrial, Oceanic, Ice, Swamp.
const CLOUDY = [0, 2, 4, 9]

const SQRT3 = Math.sqrt(3)
// A hex's corners from its center, clockwise from the top, for a hex of size 1 (pointy top).
const CORNERS = [
  [0, -1],
  [SQRT3 / 2, -0.5],
  [SQRT3 / 2, 0.5],
  [0, 1],
  [-SQRT3 / 2, 0.5],
  [-SQRT3 / 2, -0.5]
]

const textures = new Map()

function paint(map) {
  const { cols, rows, cells } = map
  const width = cols * SQRT3
  const height = rows * 1.5
  const canvas = document.createElement('canvas')
  canvas.width = FLAT
  canvas.height = FLAT / 2
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
  ctx.lineWidth = 0.08
  ctx.lineJoin = 'round'
  for (let terrain = 0; terrain < TERRAINS.length; terrain++) {
    let any = false
    ctx.beginPath()
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (cells[r * cols + c] !== terrain) continue
        any = true
        const cx = (c + 0.5 * (r & 1)) * SQRT3
        const cy = r * 1.5
        // a hex that pokes over an edge is painted again on the far side, so the picture loops
        for (const ox of cx - 1 < 0 ? [0, width] : cx + 1 > width ? [0, -width] : [0]) {
          for (const oy of cy - 1 < 0 ? [0, height] : cy + 1 > height ? [0, -height] : [0]) {
            CORNERS.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](cx + ox + x, cy + oy + y))
            ctx.closePath()
          }
        }
      }
    }
    if (!any) continue
    // (stroked in its own color too, so no hairline shows between neighbors)
    ctx.fillStyle = ctx.strokeStyle = TERRAINS[terrain].color
    ctx.fill()
    ctx.stroke()
  }
  return canvas
}

/** A small seeded random stream (for the clouds: the map itself comes from the SDK). */
function stream(seed) {
  let a = (Number(seed) * 2654435761) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Clouds, as a small picture of their own (white, only its alpha is read): long soft streaks along
 *  the latitudes, each from a few overlapping puffs. Returns the alpha of each pixel. */
const CLOUD_W = 512
const CLOUD_H = 256
function paintClouds(seed) {
  const canvas = document.createElement('canvas')
  const width = (canvas.width = CLOUD_W)
  const height = (canvas.height = CLOUD_H)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const rnd = stream(seed)
  ctx.fillStyle = '#ffffff'
  for (let band = 0; band < 9; band++) {
    const y = height * (0.12 + rnd() * 0.76)
    const x = rnd() * width
    const length = width * (0.1 + rnd() * 0.16)
    const thick = height * (0.018 + rnd() * 0.022)
    ctx.globalAlpha = 0.3 + rnd() * 0.2
    for (let puff = 0; puff < 5; puff++) {
      const px = x + (puff / 4 - 0.5) * length + (rnd() - 0.5) * length * 0.2
      const rx = length * (0.16 + rnd() * 0.1)
      // (drawn again a map's width away, so a streak over the edge comes back on the far side)
      for (const ox of [0, -width, width]) {
        ctx.beginPath()
        ctx.ellipse(px + ox, y + (rnd() - 0.5) * thick, rx, thick * (0.7 + rnd() * 0.6), 0, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  const data = ctx.getImageData(0, 0, width, height).data
  const alpha = new Uint8Array(width * height)
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3]
  return alpha
}

/** Each terrain's color as [r, g, b]. */
const RGB = TERRAINS.map(({ color }) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16)))

/** The cell under a point of the map (u around the world, v pole to pole, both 0 to 1): the hex whose
 *  center is nearest, which is the hex the point is in. */
function cellAt(map, u, v) {
  const { cols, rows, cells } = map
  const x = u * cols
  const y = v * rows
  const near = Math.round(y)
  let best = 0
  let bestDistance = Infinity
  for (let row = near - 1; row <= near + 1; row++) {
    const shift = 0.5 * (row & 1)
    const col = Math.round(x - shift)
    const dx = (x - shift - col) * SQRT3
    const dy = (y - row) * 1.5
    const distance = dx * dx + dy * dy
    if (distance < bestDistance) {
      bestDistance = distance
      best = (((row % rows) + rows) % rows) * cols + (((col % cols) + cols) % cols)
    }
  }
  return cells[best]
}

/** Where each pixel of the face looks on the world, worked out once for every planet: how far round
 *  from the middle (u) and from pole to pole (v), its light (darker toward the limb) and its alpha
 *  (a soft edge, so the disc needs no clip). */
let lens = null
function faceLens() {
  if (lens) return lens
  const u = new Float32Array(FACE * FACE)
  const v = new Float32Array(FACE * FACE)
  const light = new Float32Array(FACE * FACE)
  const alpha = new Uint8Array(FACE * FACE)
  const radius = FACE / 2
  for (let y = 0; y < FACE; y++) {
    for (let x = 0; x < FACE; x++) {
      let nx = (x + 0.5 - radius) / radius
      let ny = (y + 0.5 - radius) / radius
      const d = Math.hypot(nx, ny)
      if (d * radius > radius + 0.5) continue
      if (d > 0.999) {
        nx *= 0.999 / d
        ny *= 0.999 / d
      }
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
      const at = y * FACE + x
      u[at] = Math.atan2(nx, nz) / (2 * Math.PI) + 0.25
      v[at] = 0.5 + Math.asin(ny) / Math.PI
      light[at] = 0.74 + 0.26 * Math.pow(nz, 0.55)
      alpha[at] = 255 * Math.min(1, Math.max(0, radius - d * radius + 0.5))
    }
  }
  return (lens = { u, v, light, alpha })
}

/**
 * The map bent onto a sphere: the face a planet shows. For every pixel of the disc, the point of the
 * map that lies there (longitudes bunch up toward the edge), under its clouds, a little darker toward
 * the limb. Lit evenly: the star's light is the sprite's own shading, which turns as the planet orbits.
 */
function paintFace(map, seed, clouds) {
  const face = document.createElement('canvas')
  face.width = face.height = FACE
  const ctx = face.getContext('2d')
  if (!ctx) return null
  const out = ctx.createImageData(FACE, FACE)
  const data = out.data
  const { u, v, light, alpha } = faceLens()
  // which side of the world faces us: the planet's own
  const turned = (Number(seed) % 97) / 97
  for (let at = 0; at < alpha.length; at++) {
    if (!alpha[at]) continue
    let around = u[at] + turned
    if (around >= 1) around -= 1
    const color = RGB[cellAt(map, around, v[at])]
    const white = clouds ? clouds[Math.min(CLOUD_H - 1, Math.floor(v[at] * CLOUD_H)) * CLOUD_W + Math.floor(around * CLOUD_W)] / 255 : 0
    const to = at * 4
    data[to] = (color[0] + (255 - color[0]) * white) * light[at]
    data[to + 1] = (color[1] + (255 - color[1]) * white) * light[at]
    data[to + 2] = (color[2] + (255 - color[2]) * white) * light[at]
    data[to + 3] = alpha[at]
  }
  ctx.putImageData(out, 0, 0)
  return face
}

/**
 * A planet's pictures, as data URLs: `face` (the round face it shows in the star map, clouds and all)
 * and `map` (2:1, the whole world laid flat; painted when first asked for). Null where there's no
 * canvas to paint on (tests).
 * @param {number | string} id  the planet's id: the map's seed
 * @param {number} planetClass
 * @param {number} size  the planet's size: bigger worlds have more tiles
 * @returns {{ face: string, map: string | null } | null}
 */
export function planetTexture(id, planetClass, size) {
  const key = planetClass + '|' + id
  if (!textures.has(key)) {
    let texture = null
    try {
      const started = performance.now()
      const map = planetMap(id, planetClass, TILES ?? mapColumns(Number(size)))
      const clouds = PLANET_CLOUDS && CLOUDY.includes(Number(planetClass)) ? paintClouds(id) : null
      const face = paintFace(map, id, clouds)
      if (face) {
        let flat
        texture = {
          face: face.toDataURL(),
          get map() {
            flat ??= paint(map)?.toDataURL() ?? null
            return flat
          }
        }
        if (params?.has('maptime')) console.log('[maptime] planet ' + id + ', ' + map.cols + ' across: ' + (performance.now() - started).toFixed(0) + ' ms')
      }
    } catch {
      // no canvas here: the planet keeps its plain look
    }
    textures.set(key, texture)
  }
  return textures.get(key)
}

/** The sphere's map, in pixels around the world: twice the face's, as only half of it is seen at once. */
const WRAP = 1024

/** The whole map laid flat, pixel by pixel as the face is painted, so it wraps a sphere without a seam. */
function paintWrap(map) {
  const canvas = document.createElement('canvas')
  const width = (canvas.width = WRAP)
  const height = (canvas.height = WRAP / 2)
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const out = ctx.createImageData(width, height)
  const data = out.data
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = RGB[cellAt(map, (x + 0.5) / width, (y + 0.5) / height)]
      const to = (y * width + x) * 4
      data[to] = color[0]
      data[to + 1] = color[1]
      data[to + 2] = color[2]
      data[to + 3] = 255
    }
  }
  ctx.putImageData(out, 0, 0)
  // (its pixels kept with it, for whoever reads them: the city lights; reading a canvas back is slow)
  canvas.pixels = out
  return canvas
}

/** The clouds as a picture of their own: white, as thick as paintClouds made them. */
function cloudCanvas(alpha) {
  const canvas = document.createElement('canvas')
  canvas.width = CLOUD_W
  canvas.height = CLOUD_H
  const ctx = canvas.getContext('2d')
  const out = ctx.createImageData(CLOUD_W, CLOUD_H)
  out.data.fill(255)
  for (let i = 0; i < alpha.length; i++) out.data[i * 4 + 3] = alpha[i]
  ctx.putImageData(out, 0, 0)
  return canvas
}

/**
 * A planet's pictures for a real sphere (the 3D trial, three/bodies/planet.js): the same map and
 * clouds as its face, each laid flat (2:1, north at the top, once round the world from left to
 * right) and left unlit, as the sphere is lit and turned where it's drawn. Painted anew each time:
 * whoever asks keeps them (they are big, and a planet in 3D holds its own for as long as it's drawn).
 * Null with `?maps=off`, or where there's no canvas.
 * @param {number | string} id  the planet's id: the map's seed
 * @param {number} planetClass
 * @param {number} size
 * @returns {{ map: HTMLCanvasElement, clouds: HTMLCanvasElement | null, turned: number } | null}
 *   turned: how far round the world (0 to 1) the middle of the SVG face looks
 */
export function planetSphere(id, planetClass, size) {
  if (!PLANET_MAPS) return null
  try {
    const started = performance.now()
    const world = planetMap(id, planetClass, TILES ?? mapColumns(Number(size)))
    const map = paintWrap(world)
    if (!map) return null
    const clouds = PLANET_CLOUDS && CLOUDY.includes(Number(planetClass)) ? cloudCanvas(paintClouds(id)) : null
    if (params?.has('maptime'))
      console.log(
        '[maptime] planet ' +
          id +
          "'s sphere, " +
          world.cols +
          ' across: ' +
          (performance.now() - started).toFixed(0) +
          ' ms'
      )
    return { map, clouds, turned: (Number(id) % 97) / 97 }
  } catch {
    // no canvas here: the planet keeps its plain look
    return null
  }
}
