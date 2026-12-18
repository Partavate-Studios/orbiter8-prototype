// A planet's map (sdk/game/planet-map.js) as small pictures, painted once per planet and kept: the
// planet's face in the star map, and the backdrop of its owner's menu. A demo (branch
// planet-maps-demo): the map is only looked at, nothing is built on it.
//
// The planet doesn't turn, so everything that would cost something every frame is painted into the
// picture instead: the map bent onto a sphere, its clouds, and a darkening toward the limb.
//
// `?maps=off` in the address draws planets as before, for comparing; `?clouds=off` leaves the clouds out.
import { TERRAINS, planetMap } from '@orbiter8/sdk/game/planet-map'

const params = typeof location === 'undefined' ? null : new URLSearchParams(location.search)
export const PLANET_MAPS = params?.get('maps') !== 'off'
export const PLANET_CLOUDS = params?.get('clouds') !== 'off'

/** Hexes around the equator: 32 by 16 is plenty for a planet to look like its own place. */
const COLS = 32
/** Pixels per hex, across: the flat map is 512 by 256. */
const PX = 16
/** The planet's face, in pixels across: enough for the selection card and a close zoom. */
const FACE = 384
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
  canvas.width = cols * PX
  canvas.height = (cols * PX) / 2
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

/** Clouds over the flat map: long soft streaks along the latitudes, each from a few overlapping puffs. */
function paintClouds(flat, seed) {
  const ctx = flat.getContext('2d')
  const rnd = stream(seed)
  const { width, height } = flat
  ctx.setTransform(1, 0, 0, 1, 0, 0)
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
  ctx.globalAlpha = 1
}

/**
 * The flat map bent onto a sphere: the face a planet shows. For every pixel of the disc, the point
 * of the map that lies there (longitudes bunch up toward the edge), a little darker toward the limb.
 * Lit evenly: the star's light is the sprite's own shading, which turns as the planet orbits.
 */
function paintFace(flat, seed) {
  const source = flat.getContext('2d').getImageData(0, 0, flat.width, flat.height).data
  const face = document.createElement('canvas')
  face.width = face.height = FACE
  const ctx = face.getContext('2d')
  const out = ctx.createImageData(FACE, FACE)
  const radius = FACE / 2
  // which side of the world faces us: the planet's own
  const turned = (Number(seed) % 97) / 97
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
      let u = Math.atan2(nx, nz) / (2 * Math.PI) + turned
      u -= Math.floor(u)
      const v = 0.5 + Math.asin(ny) / Math.PI
      const from = (Math.min(flat.height - 1, Math.floor(v * flat.height)) * flat.width + Math.floor(u * flat.width)) * 4
      const to = (y * FACE + x) * 4
      const light = 0.74 + 0.26 * Math.pow(nz, 0.55)
      out.data[to] = source[from] * light
      out.data[to + 1] = source[from + 1] * light
      out.data[to + 2] = source[from + 2] * light
      // (a soft edge, so the disc needs no clip)
      out.data[to + 3] = 255 * Math.min(1, Math.max(0, radius - d * radius + 0.5))
    }
  }
  ctx.putImageData(out, 0, 0)
  return face
}

/**
 * A planet's pictures, as data URLs: `map` (2:1, the whole world laid flat) and `face` (the round face
 * it shows in the star map, clouds and all). Null where there's no canvas to paint on (tests).
 * @param {number | string} id  the planet's id: the map's seed
 * @param {number} planetClass
 * @returns {{ map: string, face: string } | null}
 */
export function planetTexture(id, planetClass) {
  const key = planetClass + '|' + id
  if (!textures.has(key)) {
    let texture = null
    try {
      const flat = paint(planetMap(id, planetClass, COLS))
      if (flat) {
        const map = flat.toDataURL()
        if (PLANET_CLOUDS && CLOUDY.includes(Number(planetClass))) paintClouds(flat, id)
        texture = { map, face: paintFace(flat, id).toDataURL() }
      }
    } catch {
      // no canvas here: the planet keeps its plain look
    }
    textures.set(key, texture)
  }
  return textures.get(key)
}
