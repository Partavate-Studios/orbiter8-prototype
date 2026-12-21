import { describe, expect, it } from 'vitest'
import { shipCandidates } from './crowd.js'

const addr = (i) => '0x' + String(i).padStart(40, '0')

describe('shipCandidates', () => {
  it('reads every pilot in a quiet galaxy', () => {
    const pilots = [addr(1), addr(2)]
    expect(shipCandidates({ cell: 5, pilots, arrivals: [], lastSeen: new Map() })).toEqual({ read: pilots, more: 0 })
  })

  it('reads only who the events place here once the galaxy is crowded, most recent first', () => {
    const pilots = Array.from({ length: 10 }, (_, i) => addr(i))
    const arrivals = [
      { pilot: addr(1), cell: 5, block: 10 },
      { pilot: addr(2), cell: 5, block: 11 },
      { pilot: addr(3), cell: 5, block: 12 },
      { pilot: addr(3), cell: 7, block: 13 } // moved on
    ]
    const lastSeen = new Map([[addr(1), 20], [addr(2), 11], [addr(3), 13], [addr(4), 15]])
    const { read, more } = shipCandidates({ cell: 5, pilots, arrivals, lastSeen, always: [addr(9)], exactUpTo: 3, readAtMost: 10 })
    // me first; then here by recency; then the active pilot with no arrival in the window
    expect(read).toEqual([addr(9), addr(1), addr(2), addr(4)])
    expect(more).toBe(0)
  })

  it('caps the reads and counts the rest the events place here', () => {
    const pilots = Array.from({ length: 50 }, (_, i) => addr(i))
    const arrivals = pilots.map((pilot, i) => ({ pilot, cell: 5, block: i }))
    const lastSeen = new Map(pilots.map((p, i) => [p, i]))
    const { read, more } = shipCandidates({ cell: 5, pilots, arrivals, lastSeen, exactUpTo: 10, readAtMost: 12 })
    expect(read).toHaveLength(12)
    expect(read[0]).toBe(addr(49))
    expect(more).toBe(38)
  })
})
