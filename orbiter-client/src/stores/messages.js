// Minerva's messages to you (Koda, 2026-12-23): what she has to tell you, kept until you've read it. An
// icon on her plate (hud/minerva-plate.vue) shows there's one; pressing it opens her menu on its page
// (hud/panels/minerva-panel.vue). They never open by themselves, but for the first: waking on your ship
// after the intro (stores/ui.js landArrival). Later: sieges, arrivals, the corporation's news.
// Kept in the browser per network and pilot, so they survive a reload.
import { defineStore } from 'pinia'

const keyFor = (chainId, account) => `o8.messages.${chainId}.${String(account ?? '').toLowerCase()}`
const LIMIT = 50

/**
 * @typedef {object} Message
 * @property {string} id     stable: posting one with the same id again does nothing
 * @property {string} title
 * @property {string} body
 * @property {number} at     when it came (ms)
 * @property {boolean} read
 */

export const useMessagesStore = defineStore('Messages', {
  state: () => ({
    /** @type {Message[]} newest first */
    items: [],
    /** The one open on Minerva's page, if any. */
    openId: null,
    key: null
  }),
  getters: {
    unread: (state) => state.items.filter((item) => !item.read).length
  },
  actions: {
    /** The messages of the pilot playing now (call on connecting, and when the account changes). */
    load(chainId, account, storage = globalThis.localStorage) {
      this.key = keyFor(chainId, account)
      try {
        const saved = JSON.parse(storage?.getItem(this.key) ?? '[]')
        this.items = Array.isArray(saved) ? saved : []
      } catch {
        this.items = []
      }
      this.openId = null
    },
    /** load, unless they're this pilot's already. */
    ensure(chainId, account) {
      if (account && this.key !== keyFor(chainId, account)) this.load(chainId, account)
    },
    save(storage = globalThis.localStorage) {
      try {
        if (this.key) storage?.setItem(this.key, JSON.stringify(this.items.slice(0, LIMIT)))
      } catch {
        // (private browsing, full storage: they last the session)
      }
    },
    /** A new message from Minerva. Returns it, or the one already posted with that id. */
    post({ id, title, body }) {
      const known = this.items.find((item) => item.id === id)
      if (known) return known
      const message = { id, title, body, at: Date.now(), read: false }
      this.items.unshift(message)
      this.save()
      return message
    },
    /** Opens one on her page: it's read now. */
    open(id) {
      this.openId = id
      const message = this.items.find((item) => item.id === id)
      if (message && !message.read) {
        message.read = true
        this.save()
      }
    },
    close() {
      this.openId = null
    }
  }
})
