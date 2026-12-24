// Events read a page at a time, and from then on only what's new. Public RPC providers cap how
// many blocks one eth_getLogs may span (Infura 10,000; some nodes 2,000), so every range is read
// in chunks; and a log keeps its place, so each reload reads only the blocks since.

/** Blocks per eth_getLogs call by default: under every provider's cap seen so far. */
export const CHUNK_BLOCKS = 2000

/**
 * Reads `filter`'s events from `fromBlock` to `toBlock` (inclusive), `chunk` blocks at a time. A network
 * whose node takes long ranges says so (networks.js `logChunkBlocks`): at 2,000 a call, a testnet a week
 * old took over a hundred calls and a minute and a half to count its pilots (2026-11-24). If the node
 * refuses a long chunk, that chunk is read again CHUNK_BLOCKS at a time.
 * @param {import('ethers').BaseContract} contract
 * @param {unknown} filter  a contract filter, or '*' for every event
 * @param {number} [chunk]  blocks per call
 */
/** How far back (blocks) a capped log's first read looks first (createEventLog's `most`). */
const FIRST_STRETCH_BLOCKS = 200

export async function queryChunked(contract, filter, fromBlock, toBlock, chunk = CHUNK_BLOCKS, { raw = false } = {}) {
  pinTopicHashes(contract.interface)
  const logs = []
  for (let from = fromBlock; from <= toBlock; from += chunk) {
    const to = Math.min(toBlock, from + chunk - 1)
    try {
      logs.push(...(await (raw ? rawLogs(contract, filter, from, to) : contract.queryFilter(filter, from, to))))
    } catch (error) {
      if (chunk <= CHUNK_BLOCKS) throw error
      logs.push(...(await queryChunked(contract, filter, from, to, CHUNK_BLOCKS, { raw })))
    }
  }
  return logs
}

/** The logs as the node gives them, undecoded: for counting, where decoding each would be wasted. */
async function rawLogs(contract, filter, fromBlock, toBlock) {
  const topics = await filter.getTopicFilter()
  return contract.runner.provider.getLogs({ address: await contract.getAddress(), topics, fromBlock, toBlock })
}

/**
 * ethers works out an event's topic hash (a keccak of its signature) every time it's asked, and asks for
 * every event of the contract for every log it decodes: with thousands of logs (a lived-in galaxy's
 * discoveries) that was seconds of hashing at the title's power key (Koda, 2026-12-23). Each event's
 * hash is worked out once here and kept on it.
 */
const pinned = new WeakSet()
function pinTopicHashes(contractInterface) {
  if (!contractInterface || pinned.has(contractInterface)) return
  pinned.add(contractInterface)
  contractInterface.forEachEvent((fragment) => Object.defineProperty(fragment, 'topicHash', { value: fragment.topicHash }))
}

/**
 * A rolling window of events: the last `lookback` blocks on the first read, then only the new
 * blocks on each `update`, with what fell out of the window dropped.
 * @template T
 * @param {object} options
 * @param {(fromBlock: number, toBlock: number) => Promise<T[]>} options.read  events in a block range, oldest first, each with a `block`
 * @param {number} options.lookback  how many blocks back the window reaches
 * @param {number} [options.startBlock]  the chain has no game events before this block (the deployment)
 * @param {number} [options.most]  keep at most this many, the latest. The first read then goes back from
 *   the newest block a stretch at a time and stops once it has them: a busy chain packs tens of thousands
 *   of trades into the window (Koda's lived world: 41,000), and reading and decoding them all held the
 *   title up for seconds (2026-12-23).
 */
export function createEventLog({ read, lookback, startBlock = 0, most = Infinity }) {
  /** @type {T[]} oldest first */
  let items = []
  let readTo = -1
  return {
    /** The events in the window, oldest first. */
    get items() {
      return items
    },
    /** Reads up to `latest` and returns the window. A failed read leaves the window as it was. */
    async update(latest) {
      const windowStart = Math.max(startBlock, latest - lookback + 1)
      if (readTo < 0 && most < Infinity) {
        // newest first, a stretch at a time, the stretch doubling while it finds little
        let found = []
        let stretch = FIRST_STRETCH_BLOCKS
        for (let to = latest; to >= windowStart && found.length < most; ) {
          const from = Math.max(windowStart, to - stretch + 1)
          const fresh = await read(from, to)
          found = [...fresh, ...found]
          if (fresh.length < most / 4) stretch *= 2
          to = from - 1
        }
        items = found
        readTo = latest
      }
      const from = readTo < 0 ? windowStart : readTo + 1
      if (from <= latest) {
        const fresh = await read(from, latest)
        items = [...items, ...fresh]
        readTo = latest
      }
      items = items.filter((item) => item.block >= windowStart)
      if (items.length > most) items = items.slice(-most)
      return items
    }
  }
}
