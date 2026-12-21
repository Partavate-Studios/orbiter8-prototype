import { TIMING } from '@/constants'
import { defineStore } from 'pinia'
import Cookies from 'js-cookie'
import { needsReload } from '@/libs/three-mode'

/** The HUD's size choices (Settings), as multiples of its normal size. */
export const UI_SCALES = [0.75, 1, 1.25, 1.5]

/**
 * The hulls a pilot can try on (Settings, "Your ship"): the Orbiter 8 and the corporations' three
 * (three/ships/). A look only, kept in this browser (Koda, 2026-12-21: "a button that lets me change my
 * ship, we'll make them real later"). The keys are the designs' in sdk/src/ship-designs.js; the names
 * are the drafts in libs/corp-database.js.
 */
export const SHIP_LOOKS = [
  { key: 'orbiter8', name: 'Orbiter 8' },
  { key: 'polygon', name: 'Meridian' },
  { key: 'boba', name: 'Heirloom' },
  { key: 'moonbeam', name: 'Longshot' }
]
const savedShipLook = () => (SHIP_LOOKS.some((l) => l.key === Cookies.get('shipLook')) ? Cookies.get('shipLook') : 'orbiter8')

function savedUiScale() {
  const saved = Number(Cookies.get('uiScale'))
  return UI_SCALES.includes(saved) ? saved : 1
}

export const useConfigStore = defineStore('Config', {
  state: () => ({
    blockCheckDelay: TIMING.BLOCK_POLL_MS,
    // 1 = low (the SVG map), 2 = normal, 3 = high (both the 3D map). Saved in a cookie.
    graphicsQuality: Number(Cookies.get('graphicsQuality')) || 2,
    // How big the HUD is drawn (one of UI_SCALES). Saved in a cookie.
    uiScale: savedUiScale(),
    // Which hull my own ship is drawn with (one of SHIP_LOOKS' keys): a look only. Saved in a cookie.
    shipLook: savedShipLook()
  }),
  getters: {
    /** Minimum ms between game ticks: the low tier ticks at ~30 fps, the others every animation frame. */
    tickDelay: (state) => (state.graphicsQuality === 1 ? TIMING.LOW_TIER_TICK_MS : 0)
  },
  actions: {
    /** Steps down through the tiers (3 → 2 → 1 → 3); bound to the ~ key. */
    toggleGraphicsQuality() {
      this.setGraphicsQuality(((this.graphicsQuality + 1) % 3) + 1)
    },
    setGraphicsQuality(value) {
      const before = this.graphicsQuality
      this.graphicsQuality = Math.min(3, Math.max(1, value))
      Cookies.set('graphicsQuality', this.graphicsQuality, { expires: 30 })
      // The lowest setting is the SVG map and the others the 3D one (libs/three-mode.js), chosen when the page loads.
      if (needsReload(before, this.graphicsQuality)) globalThis.location?.reload()
    },
    setShipLook(key) {
      if (!SHIP_LOOKS.some((l) => l.key === key)) return
      this.shipLook = key
      Cookies.set('shipLook', key, { expires: 365 })
    },
    setUiScale(value) {
      if (!UI_SCALES.includes(value)) return
      this.uiScale = value
      Cookies.set('uiScale', value, { expires: 30 })
    }
  }
})
