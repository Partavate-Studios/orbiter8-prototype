// A planet's surface map, grown from one seed: a small grid of hexes, each with a terrain, that loops
// at its edges. The same seed and class always give the same map, so nothing needs storing: the
// planet's id is the seed. Only for drawing so far (the planet's skin in the star map); the idea of
// building on it is in docs/mockups/planet-maps/.
//
// Cells are in rows, odd rows shifted half a hex right (pointy-top hexes). `rows` is even, so the
// shift lines up where the top row meets the bottom one.

/**
 * How many hexes go around a planet's equator, by its size (contracts' SystemGen: 1–16, gas giants
 * 16–63; Sol: Pluto 1, Mercury 3, Mars 6, Earth 12, Uranus 24, Saturn 36, Jupiter 54). The map is
 * half as many rows. Each step up is four times the tiles, about what twice the size is in surface.
 * Every gas giant gets the biggest, 256 by 128: Koda found 512 by 256 too huge a map.
 * (A trial, 2026-12-18: the steps are a guess for Koda to tune.)
 */
export function mapColumns(size) {
  if (size <= 3) return 32
  if (size <= 8) return 64
  if (size <= 16) return 128
  return 256
}

/** Every terrain: its key, display name, color, and whether it's liquid (nothing stands on it). */
export const TERRAINS = [
  ['ocean', 'Deep ocean', '#1f4f8f', true],
  ['shallows', 'Shallows', '#3b82c4', true],
  ['reef', 'Reef', '#3fb8b0', true],
  ['seaice', 'Sea ice', '#cfe3ee'],
  ['sand', 'Beach', '#d9c98a'],
  ['grass', 'Grassland', '#6fae54'],
  ['forest', 'Forest', '#2f7a45'],
  ['tundra', 'Tundra', '#8fa08a'],
  ['desert', 'Desert', '#cdb06a'],
  ['mountain', 'Mountains', '#7d7468'],
  ['peak', 'Snowy peaks', '#eef2f6'],
  ['snow', 'Snow', '#e3ecf2'],
  ['dunes', 'Dunes', '#d8b56a'],
  ['hardpan', 'Hardpan', '#b98f55'],
  ['saltflat', 'Salt flat', '#e6dcc4'],
  ['mesa', 'Mesa', '#a5613d'],
  ['crag', 'Crags', '#6f4634'],
  ['oasis', 'Oasis', '#5fae7a'],
  ['frost', 'Polar frost', '#e9e4dc'],
  ['frozensea', 'Frozen sea', '#a9c7dc'],
  ['openwater', 'Open water', '#2c5f8f', true],
  ['snowfield', 'Snowfield', '#e6eef5'],
  ['glacier', 'Glacier', '#86cfe6'],
  ['icerock', 'Bare rock', '#77808f'],
  ['magma', 'Magma', '#ff8a2a', true],
  ['lavacrust', 'Cooling crust', '#b5361e', true],
  ['basalt', 'Basalt', '#3a2f38'],
  ['obsidian', 'Obsidian', '#221a2e'],
  ['volcano', 'Volcano', '#5a3a34'],
  ['ash', 'Ash plain', '#6b6570'],
  ['sulfur', 'Sulfur field', '#b59a3c'],
  ['caldera', 'Caldera', '#7a2f24'],
  ['murk', 'Murky water', '#2f5d5a', true],
  ['bog', 'Bog', '#5d6b3a'],
  ['mud', 'Mud flat', '#7a6448'],
  ['mangrove', 'Mangrove', '#2f5a3a'],
  ['moss', 'Moss', '#7f9a4a'],
  ['hill', 'Hills', '#8a8a5a'],
  ['mare', 'Mare', '#55525e'],
  ['regolith', 'Regolith', '#8b8792'],
  ['highland', 'Highlands', '#aeaab5'],
  ['ridge', 'Ridge', '#cfccd6'],
  ['craterfloor', 'Crater floor', '#5f5b68'],
  ['rim', 'Crater rim', '#c2bec9'],
  ['ironflat', 'Iron flat', '#4a5360'],
  ['rust', 'Rust plain', '#a4552f'],
  ['rustdark', 'Oxide hills', '#7a3b22'],
  ['ore', 'Ore vein', '#9fb4c8'],
  ['band1', 'Cream band', '#e8d6b0', true],
  ['band2', 'Tan band', '#d8b98a', true],
  ['band3', 'Amber band', '#c49a6a', true],
  ['band4', 'Umber band', '#a87850', true],
  ['storm', 'Storm', '#c75a3a', true]
].map(([key, name, color, liquid]) => ({ key, name, color, liquid: !!liquid }))

const T = Object.fromEntries(TERRAINS.map((t, i) => [t.key, i]))
const GAS_BANDS = ['band1', 'band2', 'band3', 'band2', 'band1', 'band4']
const GASEOUS = 6

// One rule per planet class, in the contracts' order (planet-types.js): Terrestrial, Rocky, Oceanic,
// Desert, Ice, Volcanic, Gaseous, Ferrous, Lava, Swamp.
// e is height and m moisture, both as a rank from 0 to 1 (so "e < 0.55" is 55% of the map);
// lat is 0 at the equator and 1 at a pole; cold is lat with some noise, so ice caps have ragged edges.
const CLASSIFY = [
  ({ e, m, lat, cold }) => {
    if (e < 0.55) return cold > 0.86 ? 'seaice' : e < 0.4 ? 'ocean' : 'shallows'
    if (cold > 0.84) return 'snow'
    if (e > 0.955) return 'peak'
    if (e > 0.89) return 'mountain'
    if (e < 0.575) return 'sand'
    if (cold > 0.68) return 'tundra'
    if (lat < 0.42 && m < 0.3) return 'desert'
    return m > 0.58 ? 'forest' : 'grass'
  },
  ({ e }) => (e < 0.28 ? 'mare' : e < 0.74 ? 'regolith' : e < 0.92 ? 'highland' : 'ridge'),
  ({ e, m, cold }) => {
    if (e < 0.8) return cold > 0.9 ? 'seaice' : e < 0.55 ? 'ocean' : e < 0.73 ? 'shallows' : 'reef'
    if (cold > 0.9) return 'snow'
    if (e < 0.835) return 'sand'
    if (e > 0.975) return 'mountain'
    return m > 0.5 ? 'forest' : 'grass'
  },
  ({ e, m, cold }) => {
    if (cold > 0.93) return 'frost'
    if (m > 0.93 && e < 0.45) return 'oasis'
    return e < 0.1 ? 'saltflat' : e < 0.5 ? 'dunes' : e < 0.74 ? 'hardpan' : e < 0.9 ? 'mesa' : 'crag'
  },
  ({ e, m }) => (e < 0.3 ? (m < 0.22 ? 'openwater' : 'frozensea') : e < 0.62 ? 'snowfield' : e < 0.8 ? 'glacier' : e < 0.93 ? 'icerock' : 'peak'),
  ({ e, m }) => (e < 0.1 ? 'magma' : e < 0.17 ? 'lavacrust' : e > 0.93 ? 'caldera' : m > 0.78 ? 'sulfur' : e < 0.55 ? 'ash' : e < 0.85 ? 'basalt' : 'volcano'),
  ({ e, m, lat, v }) => {
    if (m > 0.975 && lat < 0.6) return 'storm'
    const band = Math.floor(v * 12 + (e - 0.5) * 2.2)
    return GAS_BANDS[((band % 6) + 6) % 6]
  },
  ({ e, m }) => (m > 0.86 ? 'ore' : e < 0.24 ? 'ironflat' : e < 0.7 ? 'rust' : e < 0.92 ? 'rustdark' : 'ridge'),
  ({ e }) => (e < 0.34 ? 'magma' : e < 0.42 ? 'lavacrust' : e < 0.76 ? 'basalt' : e < 0.9 ? 'obsidian' : 'volcano'),
  ({ e, m }) => (e < 0.32 ? 'murk' : e < 0.5 ? 'bog' : e > 0.94 ? 'hill' : e < 0.6 ? 'mud' : m > 0.5 ? 'mangrove' : 'moss')
]
// Impact craters, one per this many tiles, on the airless classes (Rocky, Ferrous).
const CRATERS = { 1: 150, 7: 320 }

// A hex's six neighbors, by edge, as steps in half-columns and thirds of a row: whole numbers.
const NEIGHBOR_STEPS = [
  [1, -3],
  [2, 0],
  [1, 3],
  [-1, 3],
  [-2, 0],
  [-1, -3]
]
const SQRT3 = Math.sqrt(3)

function hashString(text) {
  let h = 1779033703 ^ text.length
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return (h ^= h >>> 16) >>> 0
  }
}

function random(seed) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function lattice(x, y, seed) {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1013904223)) | 0
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

// Value noise summed over octaves. u and v run 0 to 1 and the lattice wraps at fx by fy cells, so the
// result loops seamlessly both ways. The low frequencies carry most of the weight: that's what clumps
// land and water into regions.
function noise(u, v, fx, fy, seed, octaves) {
  let sum = 0
  let weight = 1
  let total = 0
  for (let o = 0; o < octaves; o++) {
    const x = u * fx
    const y = v * fy
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const tx = x - xi
    const ty = y - yi
    const sx = tx * tx * (3 - 2 * tx)
    const sy = ty * ty * (3 - 2 * ty)
    const x0 = ((xi % fx) + fx) % fx
    const x1 = (x0 + 1) % fx
    const y0 = ((yi % fy) + fy) % fy
    const y1 = (y0 + 1) % fy
    const s = seed + o * 101
    const a = lattice(x0, y0, s)
    const b = lattice(x1, y0, s)
    const c = lattice(x0, y1, s)
    const d = lattice(x1, y1, s)
    sum += weight * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy)
    total += weight
    weight *= 0.5
    fx *= 2
    fy *= 2
  }
  return sum / total
}

/** Each value's rank among the others, 0 to 1: thresholds then mean shares of the map. */
function rank(values) {
  // (sorted as numbers, then each value looked up: far quicker on a big map than sorting indexes)
  const sorted = Float32Array.from(values).sort()
  const out = new Float32Array(values.length)
  const last = values.length - 1
  for (let i = 0; i <= last; i++) {
    let low = 0
    let high = last
    while (low < high) {
      const middle = (low + high) >> 1
      if (sorted[middle] < values[i]) low = middle + 1
      else high = middle
    }
    out[i] = low / last
  }
  return out
}

/** The cell across edge `edge` (0–5) of cell (col, row), looping at the map's edges. */
export function neighbor(col, row, edge, cols, rows) {
  const r = row + NEIGHBOR_STEPS[edge][1] / 3
  const c = (2 * col + (row & 1) + NEIGHBOR_STEPS[edge][0] - (r & 1)) / 2
  return (((r % rows) + rows) % rows) * cols + (((c % cols) + cols) % cols)
}

/**
 * The map of one planet.
 * @param {number | string} seed  the planet's id (sdk/body-id.js)
 * @param {number} planetClass  0–9 (planet-types.js)
 * @param {number} [cols]  hexes around the equator, a multiple of 4; rows are half of it
 * @returns {{ cols: number, rows: number, cells: Uint8Array }}  a TERRAINS index per cell, by rows
 */
export function planetMap(seed, planetClass, cols = 32) {
  const rows = cols / 2
  const count = cols * rows
  const classify = CLASSIFY[planetClass] ?? CLASSIFY[1]
  const next = hashString(planetClass + '|' + seed)
  const [s1, s2, s3] = [next(), next(), next()]
  const rnd = random(next())
  const gas = planetClass === GASEOUS

  let height = new Float32Array(count)
  let moisture = new Float32Array(count)
  const chill = new Float32Array(count)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const u = (c + 0.5 * (r & 1)) / cols
      const v = r / rows
      const i = r * cols + c
      // (a gas giant's weather is stretched along its bands)
      height[i] = gas ? noise(u, v, 3, 6, s1, 4) : noise(u, v, 6, 3, s1, 5)
      moisture[i] = noise(u, v, 8, 4, s2, 4)
      chill[i] = noise(u, v, 6, 3, s3, 3)
    }
  }
  height = rank(height)
  moisture = rank(moisture)

  const cells = new Uint8Array(count)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c
      const v = (r + 0.5) / rows
      const lat = Math.abs(v - 0.5) * 2
      cells[i] = T[classify({ e: height[i], m: moisture[i], lat, v, cold: lat + (chill[i] - 0.5) * 0.5 })]
    }
  }

  // Tidy stragglers: a tile mostly surrounded by one other terrain joins it.
  const before = cells.slice()
  const tally = new Uint8Array(TERRAINS.length)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      tally.fill(0)
      let most = 0
      let mostCount = 0
      for (let edge = 0; edge < 6; edge++) {
        const t = before[neighbor(c, r, edge, cols, rows)]
        if (++tally[t] > mostCount) {
          mostCount = tally[t]
          most = t
        }
      }
      if (mostCount >= 4) cells[r * cols + c] = most
    }
  }

  if (CRATERS[planetClass]) {
    // distances in hex widths, measured the short way around the map
    const width = cols * SQRT3
    const depth = rows * 1.5
    for (let k = Math.round(count / CRATERS[planetClass]); k > 0; k--) {
      const cc = Math.floor(rnd() * cols)
      const cr = Math.floor(rnd() * rows)
      const radius = 1 + rnd() * rnd() * Math.min(3.5, cols / 16)
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          let dx = Math.abs((c + 0.5 * (r & 1)) * SQRT3 - (cc + 0.5 * (cr & 1)) * SQRT3)
          let dy = Math.abs(r * 1.5 - cr * 1.5)
          dx = Math.min(dx, width - dx)
          dy = Math.min(dy, depth - dy)
          const d = Math.hypot(dx, dy) / SQRT3
          if (d < radius - 0.55) cells[r * cols + c] = T.craterfloor
          else if (d < radius + 0.45) cells[r * cols + c] = T.rim
        }
      }
    }
  }
  return { cols, rows, cells }
}
