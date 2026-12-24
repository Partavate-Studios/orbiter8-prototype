import { defineStore } from 'pinia'
import { game } from '@orbiter8/sdk/client'
import { useUIStore } from '@/stores/ui'
import { usePlayerStore } from '@/stores/player'
import { useTransactionsStore } from '@/stores/transactions'
import { gameAudio } from '@/libs/08audio'
import { BLACK_HOLE_ENTRY_MS } from '@/constants'

/** Shows a transaction's progress in the tray (stores/transactions.js). */
const track = (words, send) => useTransactionsStore().track(words, send)

export const useGameStateStore = defineStore('GameState', {
  state: () => ({
    gameDataLoading: false,
    gameDataLoaded: false,
    gameState: {
      avatarCount: null,
      starSystemCount: null,
      avatar: {
        registered: false,
        name: '',
        shipId: 0,
        ship: {
          name: null,
          location: null,
          orbit: null,
          holds: null,
          cargo: [],
          usedHolds: 0,
          owner: null
        },
        credits: 0
      }
    },
    haveAvatar: false,
    haveShip: false,
    events: {
      avatarEvents: null,
      shipEvents: null,
      tradeEvents: null
    }
  }),
  getters: {
    avatar: (state) => state.gameState.avatar,
    /** The goods' names, by id. */
    goods: (state) => state.gameState.goods ?? []
  },
  actions: {
    /** Reloads the player's avatar, ship and credits; the result arrives through importPlayer. */
    loadGameState() {
      console.debug('Loading game state...')
      return game.refreshPlayer()
    },
    /** Takes in freshly loaded player data (sdk/load.js loadPlayer) from the game client. */
    importPlayer(player) {
      if (player.avatar.registered) this.haveAvatar = true
      if (player.avatar.shipId > 0) this.haveShip = true
      this.gameState = player
      this.gameDataLoaded = true
    },
    /** Recent avatar sign-ups, ship launches, trades and chat, for the HUD counters and the chat menu. */
    loadEvents() {
      return game.refreshEvents()
    },
    /** player actions (registering is stores/onboarding.js; the pilot's own moves are stores/player.js) */
    /**
     * Jumps the player's ship to a neighboring system. The jump animation starts as soon as the wallet
     * has sent the move (committed, not yet mined) and plays until the new system loads (StarMap
     * importSystem). Resolves true if the jump went through.
     */
    async moveToSystem(system) {
      const ui = useUIStore()
      ui.jumpPending = true
      ui.jumpTarget = { from: usePlayerStore().ship?.cell ?? 0, to: Number(system) }
      try {
        await game.actions.moveTo(system, {
          onSent: () => {
            ui.jumpAnimationOn()
          }
        })
      } catch (error) {
        ui.jumpPending = false
        const reason = error.shortMessage ?? error.message
        console.error('Jump failed:', reason)
        // Sent, then failed (reverted, dropped or replaced): the jump animation stalls and explains.
        // Rejected in the wallet: nothing was sent, and the neighbor view says so itself.
        if (ui.jumpAnimationState) ui.jumpStalled(reason)
        return false
      }
      return true
    },
    /**
     * Through the black hole the ship is at, to its partner: once the move is sent, the ship stretches
     * into the hole (black-hole-entry.vue), then the passage (libs/hole-passage.js) plays until the far side loads.
     * Resolves true if it went through.
     */
    async traverseBlackHole() {
      const ui = useUIStore()
      ui.jumpPending = true
      const here = usePlayerStore().ship?.cell ?? 0
      const partner = game.state.cells.get(here)?.partner
      ui.jumpTarget = partner != null ? { from: here, to: partner } : null
      try {
        await game.actions.traverse({
          onSent: () => {
            ui.jumpThroughHole = true
            ui.blackHoleEntry = Date.now()
            // The passage starts under the entry's last moments, so the entry fades out onto it (and
            // not at all if the move has already failed).
            setTimeout(() => {
              if (ui.jumpThroughHole && !ui.hud.jumpAnimationState) ui.jumpAnimationOn()
            }, BLACK_HOLE_ENTRY_MS * 0.9)
          }
        })
      } catch (error) {
        ui.jumpPending = false
        ui.blackHoleEntry = null
        console.error('Going through failed:', error.shortMessage ?? error.message)
        if (ui.jumpAnimationState) ui.jumpStalled(error.shortMessage ?? error.message)
        else ui.jumpThroughHole = false
        return false
      }
      return true
    },
    // The rest show their progress in the transaction tray, and resolve true if they went through.
    sendChat(message) {
      return track(
        { doing: 'Sending your message', done: 'Message sent', failed: "Couldn't send your message" },
        (options) => game.actions.sendChat(message, options)
      )
    },
    claimPlanet({ planetId, name }) {
      return track(
        { doing: 'Claiming ' + name, done: name + ' is yours', failed: "Couldn't claim " + name, voice: 'claimRegistered' },
        (options) => game.actions.claimPlanet(planetId, name, options)
      )
    },
    /** `amounts`: units by good id (+ buy, - sell). */
    tradeAtPort({ planetId, amounts }) {
      const lines = Object.entries(amounts)
        .map(([good, units]) => ({ good: Number(good), units }))
        .filter((line) => line.units !== 0)
      return track({ doing: 'Trading', done: 'Trade done', failed: "The trade didn't go through" }, (options) =>
        game.actions.trade(planetId, lines, options)
      )
    },
    async addHoldsToShip({ planetId, amount }) {
      const holds = amount === 1 ? '1 cargo hold' : amount + ' cargo holds'
      const added = await track(
        { doing: 'Buying ' + holds, done: holds + ' added', failed: "Couldn't buy the cargo holds" },
        (options) => game.actions.buyHolds(planetId, amount, options)
      )
      if (added) gameAudio().speak('upgraded')
      return added
    },
    /** Renames a star, planet, moon, station or the player's ship. `parentId` is a moon's planet. */
    renameAsset({ name, type, objectId, parentId }) {
      return track(
        { doing: 'Renaming to ' + name, done: 'Renamed to ' + name, failed: "Couldn't rename to " + name },
        (options) => game.actions.rename({ type, objectId, parentId, name }, options)
      )
    }
  }
})
