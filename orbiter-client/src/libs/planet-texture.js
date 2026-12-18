// A planet's map (sdk/game/planet-map.js) as a small picture, painted once per planet and kept: the
// planet's skin in the star map, and the backdrop of its owner's menu. A demo (branch
// planet-maps-demo): the map is only looked at, nothing is built on it.
//
// `?maps=off` in the address draws planets as before, for comparing; `?clouds=on` keeps thin cloud
// streaks over the map.
import { TERRAINS, planetMap } from '@orbiter8/sdk/game/planet-map'

const params = typeof location === 'undefined' ? null : new URLSearchParams(location.search)
export const PLANET_MAPS = params?.get('maps') !== 'off'
export const PLANET_CLOUDS = params?.get('clouds') === 'on'

/** Hexes around the equator: 32 by 16 is plenty for a planet to look like its own place. */
const COLS = 32
/** Pixels per hex, across. The picture is 384 by 192: small enough to keep one for every planet seen. */
const PX = 12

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
  // The star map slides the picture behind the planet's disc as it turns: two copies side by side,
  // in one picture, so no join can show.
  const twice = document.createElement('canvas')
  twice.width = canvas.width * 2
  twice.height = canvas.height
  const ctx2 = twice.getContext('2d')
  ctx2.drawImage(canvas, 0, 0)
  ctx2.drawImage(canvas, canvas.width, 0)
  return { once: canvas.toDataURL(), twice: twice.toDataURL() }
}

/**
 * The picture of a planet's map, as data URLs: `once` (2:1, the whole world) and `twice` (4:1, the
 * world side by side with itself, for sliding). Null where there's no canvas to paint on (tests).
 * @param {number | string} id  the planet's id: the map's seed
 * @param {number} planetClass
 * @returns {{ once: string, twice: string } | null}
 */
export function planetTexture(id, planetClass) {
  const key = planetClass + '|' + id
  if (!textures.has(key)) {
    let texture = null
    try {
      texture = paint(planetMap(id, planetClass, COLS))
    } catch {
      // no canvas here: the planet keeps its plain look
    }
    textures.set(key, texture)
  }
  return textures.get(key)
}
