// Whose ships a star system reads, in a crowded galaxy (Koda, 2026-11-29: "say 20,000 people started
// playing"). Reading every registered pilot's ship to find the ones at one star is a call per pilot on
// every jump. Past a few hundred pilots, the system instead reads only the pilots the recent events
// place there, most recently active first, as earlier demos showed only the most recent activity.
//
// The events are the client's rolling windows (sdk/event-log.js): a pilot whose last move was before the
// window is not found that way, so a quiet galaxy (up to EXACT_UP_TO pilots) still reads everyone.

/** Up to this many registered pilots, every pilot is read (exact, as it always was). */
export const EXACT_UP_TO = 200
/** In a crowded galaxy, at most this many pilots are read for one system (some will have moved on). */
export const READ_AT_MOST = 60

/**
 * The pilots to read for the system at `cell`.
 * @param {object} p
 * @param {number} p.cell
 * @param {string[]} p.pilots  every registered pilot (lowercase)
 * @param {{ pilot: string, cell: number, block: number }[]} p.arrivals  oldest first (the window)
 * @param {Map<string, number>} p.lastSeen  the block each pilot last did anything in the window
 * @param {string[]} [p.always]  read whatever the events say: me, the star's keeper, anyone besieging here
 * @param {number} [p.exactUpTo]
 * @param {number} [p.readAtMost]
 * @returns {{ read: string[], more: number }}  read: the addresses to read; more: pilots the events
 *   place here that weren't read (an estimate of the ships not shown)
 */
export function shipCandidates({ cell, pilots, arrivals, lastSeen, always = [], exactUpTo = EXACT_UP_TO, readAtMost = READ_AT_MOST }) {
  if (pilots.length <= exactUpTo) return { read: pilots, more: 0 }
  // where each pilot last arrived, in the window
  const lastArrival = new Map()
  for (const a of arrivals) lastArrival.set(a.pilot, a.cell)
  const recent = (a, b) => (lastSeen.get(b) ?? -1) - (lastSeen.get(a) ?? -1)
  // arrived here and haven't left; then pilots active in the window who haven't arrived anywhere in it
  // (they may be parked here since before it, or new at Sol, where every ship starts)
  const here = [...lastArrival].filter(([, at]) => at === cell).map(([pilot]) => pilot).sort(recent)
  const unplaced = [...lastSeen.keys()].filter((pilot) => !lastArrival.has(pilot)).sort(recent)
  const firsts = always.filter(Boolean).map((a) => String(a).toLowerCase())
  const read = [...new Set([...firsts, ...here, ...unplaced])].slice(0, Math.max(readAtMost, firsts.length))
  const taken = new Set(read)
  return { read, more: here.filter((pilot) => !taken.has(pilot)).length }
}
