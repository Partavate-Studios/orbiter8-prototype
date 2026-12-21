// Who's winning: every pilot with their planets, ports and credits. The connected client reads it with
// the wallet (sdk/client.js getLeaderboard); before connecting, loadLeaderboard reads it through a
// network's public RPC, as the network's stats are (sdk/network-stats.js).
import { JsonRpcProvider } from 'ethers'
import { createGame } from './contracts'
import { KIND, kindOf } from './body-id'

/**
 * @typedef {object} LeaderboardPlayer
 * @property {string} address  lowercase
 * @property {string} name  call sign
 * @property {number} planets
 * @property {number} ports  planets with a port
 * @property {number} credits
 */

/**
 * Orders players for the board: most of `by` first, ties broken by the other measure, then by name.
 * @param {LeaderboardPlayer[]} players
 * @param {'planets' | 'credits'} by
 */
export function rankPlayers(players, by = 'planets') {
  const other = by === 'planets' ? 'credits' : 'planets'
  return players
    .sort((a, b) => b[by] - a[by] || b[other] - a[other] || a.name.localeCompare(b.name))
}

/**
 * Reads the board: each of `pilots` with their call sign, planets, ports and credits.
 * @param {ReturnType<typeof createGame>} game
 * @param {string[]} pilots  every registered pilot's address, lowercase
 * @returns {Promise<LeaderboardPlayer[]>}
 */
export async function readLeaderboard(game, pilots) {
  const [names, bodies] = await Promise.all([game.callsigns(pilots), game.claimedPlanets()])
  // Planets only: asteroids are claimed too (D72) but don't count as planets here.
  const claimed = bodies.filter((c) => kindOf(c.id) === KIND.PLANET)
  const views = await Promise.all(claimed.map((c) => game.planetView(c.id)))
  return Promise.all(
    pilots.map(async (address) => ({
      address,
      name: names[address],
      planets: claimed.filter((c) => c.owner === address).length,
      ports: claimed.filter((c, i) => c.owner === address && views[i].level >= 4).length,
      credits: await game.balance(address)
    }))
  )
}

const MAX_AGE_MS = 60_000
/** chainId → { players, loadedAt } */
const cache = new Map()

/**
 * The board of one network, read without a wallet through its public RPC (the first that answers).
 * Kept for a minute, as the connected client's is.
 * @param {import('./chain/networks').Network} network
 * @returns {Promise<{ players: LeaderboardPlayer[], loadedAt: number }>}
 */
export async function loadLeaderboard(network, { refresh = false } = {}) {
  const cached = cache.get(network.chainId)
  if (cached && !refresh && Date.now() - cached.loadedAt < MAX_AGE_MS) return cached
  let failure = new Error('no RPC for this network')
  for (const url of network.rpc) {
    // staticNetwork and no batching, as for the network's stats (some free RPCs refuse batches).
    const provider = new JsonRpcProvider(url, network.chainId, { staticNetwork: true, batchMaxCount: 1 })
    try {
      const game = createGame(provider, network.contracts, { startBlock: network.startBlock, logChunk: network.logChunkBlocks })
      const { pilots } = await game.pilotsSince((network.startBlock ?? 0) - 1)
      const board = { players: await readLeaderboard(game, [...new Set(pilots)]), loadedAt: Date.now() }
      cache.set(network.chainId, board)
      return board
    } catch (error) {
      failure = error
    } finally {
      provider.destroy()
    }
  }
  throw failure
}
