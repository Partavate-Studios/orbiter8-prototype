import { describe, expect, it } from 'vitest'
import { TERRAINS, mapColumns, neighbor, planetMap } from './planet-map'

const share = (map, keys) => map.cells.filter((t) => keys.includes(TERRAINS[t].key)).length / map.cells.length

describe('planetMap', () => {
  it('makes the same map from the same seed, every time', () => {
    expect(planetMap(65539, 0).cells).toEqual(planetMap(65539, 0).cells)
    expect(planetMap('65539', 0).cells).toEqual(planetMap(65539, 0).cells)
  })

  it('makes a different map for another planet, and for another class', () => {
    expect(planetMap(65540, 0).cells).not.toEqual(planetMap(65539, 0).cells)
    expect(planetMap(65539, 2).cells).not.toEqual(planetMap(65539, 0).cells)
  })

  it('fills every cell with a terrain, for every class, and falls back for an unknown one', () => {
    for (const cls of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 42]) {
      const map = planetMap(7, cls)
      expect(map).toMatchObject({ cols: 32, rows: 16 })
      expect(map.cells).toHaveLength(512)
      expect([...map.cells].every((t) => t < TERRAINS.length)).toBe(true)
    }
  })

  it('gives each class its own kind of world', () => {
    // thresholds are shares of the map, so these hold for any seed (loosely: tidying moves a few tiles)
    expect(share(planetMap(11, 0), ['ocean', 'shallows', 'seaice'])).toBeGreaterThan(0.4)
    expect(share(planetMap(11, 2), ['ocean', 'shallows', 'reef', 'seaice'])).toBeGreaterThan(0.65)
    expect(share(planetMap(11, 6), ['band1', 'band2', 'band3', 'band4', 'storm'])).toBe(1)
    expect(share(planetMap(11, 8), ['magma', 'lavacrust'])).toBeGreaterThan(0.25)
  })

  it('loops at its edges: the seams are no rougher than the middle', () => {
    // count neighbors of a different terrain across the east–west seam and across a column in the middle
    let seam = 0
    let middle = 0
    for (let seed = 0; seed < 20; seed++) {
      const { cols, rows, cells } = planetMap(seed, 0)
      for (let r = 0; r < rows; r++) {
        seam += cells[r * cols + cols - 1] !== cells[neighbor(cols - 1, r, 1, cols, rows)]
        middle += cells[r * cols + 15] !== cells[neighbor(15, r, 1, cols, rows)]
      }
    }
    expect(seam).toBeLessThan(middle * 1.6 + 10)
  })

  it('gives bigger planets bigger maps: Pluto 32 across, Earth 128, gas giants 256', () => {
    expect([1, 3, 6, 12, 24, 36, 54].map(mapColumns)).toEqual([32, 32, 64, 128, 256, 256, 256])
  })

  it('finds neighbors across the edges', () => {
    expect(neighbor(31, 0, 1, 32, 16)).toBe(0) // east of the last column is the first
    expect(neighbor(0, 0, 4, 32, 16)).toBe(31)
    expect(Math.floor(neighbor(5, 0, 0, 32, 16) / 32)).toBe(15) // north of the top row is the bottom row
  })
})
