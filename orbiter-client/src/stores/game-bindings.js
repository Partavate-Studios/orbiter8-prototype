// Keeps the Pinia stores in step with the SDK's game client (sdk/client.js). The client owns loading
// and refreshing; the stores only mirror what it reports, plus the UI's own reactions (sprites,
// the jump animation).
import { useChainStore } from '@/stores/chain'
import { useGameStateStore } from '@/stores/gamestate'
import { useStarMapStore } from '@/stores/starmap'
import { usePlayerStore } from '@/stores/player'
import { gameAudio } from '@/libs/08audio'

const FAILURE_MESSAGES = {
  player: 'Loading game state failed:',
  events: 'Loading recent events failed:',
  system: 'Loading the star map failed:'
}

// Broadcasts already heard of: the first load only fills it, so only new ones are announced.
let heardBroadcasts = null

/**
 * Minerva announces a broadcast from another pilot that arrived since the last load, if it names the
 * player (their call sign or their ship's name). Galaxy chat is everyone's: in a busy galaxy she was
 * announcing every line (Koda, 2026-12-23: "incoming transmission" with no messages for him).
 */
function announceBroadcasts(chatEvents, account, names = []) {
  if (!chatEvents) return
  const keys = chatEvents.map((event) => event.transactionHash)
  const fresh = heardBroadcasts
    ? chatEvents.filter(
        (event) =>
          !heardBroadcasts.has(event.transactionHash) &&
          String(event.returnValues._sender).toLowerCase() !== String(account).toLowerCase()
      )
    : []
  heardBroadcasts = new Set([...(heardBroadcasts ?? []), ...keys])
  if (!fresh.some((event) => namesYou(event.returnValues._message, names))) return
  // Minerva says it in the game; in the apartment (the intro) it's a ping, and on the title nothing
  const where = typeof location !== 'undefined' ? location.hash : ''
  if (where.startsWith('#/play')) gameAudio().speak('transmission')
  else if (where.startsWith('#/intro')) gameAudio().playPing()
}

/** Whether a message names one of `names`, as a whole word, in any case (an @ before it or not). */
export function namesYou(message, names) {
  const text = String(message ?? '').toLowerCase()
  return names.some((name) => {
    const wanted = String(name ?? '').trim().toLowerCase()
    if (!wanted) return false
    const escaped = wanted.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, 'u').test(text)
  })
}

/** @param {ReturnType<import('@orbiter8/sdk/client').createGameClient>} game */
export function bindStoresToGame(game) {
  return game.subscribe((change, state) => {
    const chain = useChainStore()
    const gameState = useGameStateStore()
    const starMap = useStarMapStore()

    if (typeof change === 'object') {
      console.error(FAILURE_MESSAGES[change.what], change.error)
      return
    }
    // The pilot's own state (sessions, planets, battle) follows every change.
    const player = usePlayerStore()
    player.sync()
    if (change === 'cells') player.cellsVersion++
    // A scan's round is out: record it (through the session key when there is one, so no popup).
    if (change === 'scanDue') {
      const cell = state.scan?.cell
      player.resolveScans().then((recorded) => {
        if (!recorded && cell != null) game.scanDeclined(cell)
        else if (recorded) gameAudio().playChime()
      })
    }
    switch (change) {
      case 'connected':
        chain.chainId = state.chainId
        chain.account = state.account
        chain.balance = state.balance
        break
      case 'contracts':
        chain.contracts = { ...state.contracts }
        chain.planetTokenAddress = state.contracts.deeds
        chain.shipTokenAddress = state.contracts.ships
        chain.creditTokenAddress = state.contracts.credits
        break
      case 'balance':
        chain.balance = state.balance
        break
      case 'block':
        chain.currentBlockId = state.blockNumber
        break
      case 'loading':
        gameState.gameDataLoading = state.loading.player
        starMap.isLoading = state.loading.system
        break
      case 'player':
        gameState.importPlayer(state.player)
        break
      case 'events':
        gameState.events = state.events
        announceBroadcasts(state.events.chatEvents, chain.account, [state.pilot?.callsign, state.pilot?.ship?.name])
        break
      case 'systemProgress':
        starMap.loadProgress = state.systemProgress
        break
      case 'system':
        starMap.importSystem(state.system, String(chain.account).toLowerCase())
        break
    }
  })
}
