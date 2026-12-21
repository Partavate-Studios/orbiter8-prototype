<template>
  <!-- The sheet every menu slides up in (trade, shipyard, armory, colony, siege, loadout, the list of
       what's here, chat, leaderboard, feed, help, settings). The menus are the game's own, drawn in the
       map's units; the sheet is only as tall as what the open one draws, and scrolls when that's
       taller than the screen. Its frame takes the menu's colors (libs/card-theme.js menuTheme). -->
  <Transition :name="holoShown ? 'holo' : 'sheet'" @after-enter="reportPlace" @after-leave="holoShown = holo">
    <div v-if="menu" ref="sheet" :key="menu" class="menu-sheet" :class="{ phone, holo }" :style="[frame, origin]" role="dialog" :aria-label="menu + ' menu'">
      <!-- a menu built in HTML (the trade menu): as wide and tall as it lays itself out -->
      <div v-if="htmlMenu" ref="scroller" class="inside html" data-own-scroll>
        <component :is="htmlMenu" :object-id="selected" :narrow="phone" />
      </div>
      <div v-else ref="scroller" class="inside" data-own-scroll>
        <svg ref="svg" :viewBox="viewBox" :style="size" font-family="Ubuntu, sans-serif" xmlns="http://www.w3.org/2000/svg">
          <g ref="content">
            <component :is="menuComponent" :object-id="selected" />
          </g>
        </svg>
      </div>
      <button type="button" class="close" title="Close (Esc)" aria-label="Close" @click="close">
        <svg viewBox="-12 -12 24 24" aria-hidden="true">
          <path v-if="phone" d="M-8 -3L0 5L8 -3" />
          <path v-else d="M-6 -6L6 6M6 -6L-6 6" />
        </svg>
      </button>
    </div>
  </Transition>
  <!-- The trade menu is a hologram (docs/mockups/in-world-ui, Koda 2026-12-20): projected from the station,
       as the title prototype's display is from its console (title/title-lab.vue). Faint lines from the
       station to the panel's corners, and a cone of light along its near edge. In screen pixels. -->
  <svg v-if="holo && beams" class="beams" :viewBox="'0 0 ' + screenSize.width + ' ' + screenSize.height" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="holo-beam" gradientUnits="userSpaceOnUse" :x1="beams.from.x" :y1="beams.from.y" :x2="beams.far.x" :y2="beams.far.y">
        <stop offset="0" stop-color="#cdbfff" stop-opacity="0.4" />
        <stop offset="1" stop-color="#cdbfff" stop-opacity="0.08" />
      </linearGradient>
    </defs>
    <path class="cone" :d="beams.cone" />
    <path class="lines" :d="beams.lines" stroke="url(#holo-beam)" />
    <circle :cx="beams.from.x" :cy="beams.from.y" r="9" class="halo" />
    <circle :cx="beams.from.x" :cy="beams.from.y" r="3.5" class="lens" />
  </svg>
</template>

<script>
import { mapActions, mapState } from 'pinia'
import { useStarMapStore } from '@/stores/starmap'
import { useUIStore, openMenuName } from '@/stores/ui'
import { CARD_THEMES, menuTheme, mixHex } from '@/libs/card-theme'
import { CARD_GRAY } from '@/libs/palette'
import { ART, spriteScaleOf } from '@/libs/sprite-types'
import { WORLD_OFFSET_Y } from '@/constants'
import { onFrame } from '@/libs/frame-loop'
import TradePanel from './trade/trade-panel.vue'
import ObjectsPanel from './objects/objects-panel.vue'
import YardsPanel from './yards/yards-panel.vue'
import ProfilePanel from './profile/profile-panel.vue'
import ArmoryPanel from './armory/armory-panel.vue'
import HelpPanel from './panels/help-panel.vue'
import ChatPanel from './panels/chat-panel.vue'
import FeedPanel from './panels/feed-panel.vue'
import RanksPanel from './panels/ranks-panel.vue'
import SettingsPanel from './panels/settings-panel.vue'
import SiegePanel from './panels/siege-panel.vue'
import AsteroidPanel from './panels/asteroid-panel.vue'
import ColonyPanel from './panels/colony-panel.vue'
import ShipPanel from './panels/ship-panel.vue'
import MinervaPanel from './panels/minerva-panel.vue'

/**
 * Every menu's inside: the quiet blue-gray the station's menus had (Koda, 2026-11-21: "I love the color
 * of the background on those menus as a default color"). The frame still takes each menu's own colors.
 */
const MENU_INSIDE = mixHex(CARD_THEMES.station.deep, CARD_GRAY, 0.6)

/** Menus built in HTML rather than the map's SVG units (round 2): they size themselves. */
const HTML_MENUS = {
  trade: TradePanel,
  objects: ObjectsPanel,
  shipyard: YardsPanel,
  profile: ProfilePanel,
  armory: ArmoryPanel,
  help: HelpPanel,
  chat: ChatPanel,
  feed: FeedPanel,
  leaderboard: RanksPanel,
  settings: SettingsPanel,
  siege: SiegePanel,
  asteroid: AsteroidPanel,
  colony: ColonyPanel,
  loadout: ShipPanel,
  minerva: MinervaPanel
}

/** (Every menu is HTML now; this is kept for a menu still drawn in the map's units, should one return.) */
const MENUS = {}
// The menus were drawn for a panel this wide at most, a screen (960 units) tall, centered on 0.
const MAX_WIDTH = 800
const HALF_HEIGHT = 480
// Room around what a menu draws, in its units.
const PAD_TOP = 34
// On wide screens the close button sits in the sheet's top right corner: lists start under it.
const PAD_TOP_WIDE = 62
const PAD_BOTTOM = 30

export default {
  name: 'MenuSheet',
  props: {
    phone: { type: Boolean, default: false }
  },
  data() {
    return { top: -HALF_HEIGHT, bottom: HALF_HEIGHT, beams: null, origin: null, holoShown: false }
  },
  computed: {
    ...mapState(useUIStore, ['selected', 'viewport', 'groupPixels', 'screenSize']),
    /** The trade menu in the in-world interface (wide screens; `?hud=classic` keeps the sheet): a hologram. */
    holo() {
      return this.menu === 'trade' && useUIStore().ringHud
    },
    menu() {
      const name = openMenuName(useUIStore())
      return MENUS[name] || HTML_MENUS[name] ? name : null
    },
    htmlMenu() {
      return HTML_MENUS[this.menu] ?? null
    },
    menuComponent() {
      return MENUS[this.menu]
    },
    theme() {
      return menuTheme(this.menu, useStarMapStore().systemObjects[this.selected])
    },
    /** The sheet's width in the menus' units: theirs, or the screen's when that's narrower. */
    width() {
      return Math.min(MAX_WIDTH, this.viewport.width) - (this.phone ? 14 : 25)
    },
    viewBox() {
      return `${-this.width / 2} ${this.top} ${this.width} ${this.bottom - this.top}`
    },
    /** Drawn at the map's scale, so every menu is the size it always was. */
    size() {
      return { width: this.width * this.groupPixels + 'px', height: (this.bottom - this.top) * this.groupPixels + 'px' }
    },
    frame() {
      const t = this.theme
      return {
        '--mid': t.mid,
        '--deep': t.deep,
        // (for a menu's own buttons and marks: the thing's color, and a light step of it)
        '--base': t.base,
        '--accent': t.accent,
        '--inside': MENU_INSIDE
      }
    }
  },
  watch: {
    holo: {
      immediate: true,
      handler(on) {
        this.stopBeams?.()
        this.stopBeams = null
        this.beams = null
        this.origin = null
        // (it goes as it came: the closing hologram folds away, it doesn't slide)
        if (on) this.holoShown = true
        if (on) this.stopBeams = onFrame(this.trackBeams)
      }
    },
    menu() {
      this.top = -HALF_HEIGHT
      this.bottom = HALF_HEIGHT
      this.$nextTick(() => {
        this.watchContent()
        this.watchPlace()
      })
    }
  },
  mounted() {
    this.watchContent()
    this.watchPlace()
  },
  unmounted() {
    this.observer?.disconnect()
    this.placeObserver?.disconnect()
    cancelAnimationFrame(this.measuring)
    this.stopBeams?.()
    useUIStore().setMenuBox(null)
  },
  methods: {
    ...mapActions(useUIStore, ['closeMenu']),
    close() {
      this.o8audio.playEffect('click')
      this.closeMenu()
    },
    /**
     * Where the hologram's light comes from: the selection's edge nearest the panel, in screen pixels,
     * for the live camera. Null when nothing is selected or it's off the screen.
     */
    projector(box) {
      const ui = useUIStore()
      const map = useStarMapStore()
      const sprite = map.sprites[this.selected]
      const object = map.systemObjects[this.selected]
      if (!sprite?.position || !object) return null
      const pixels = ui.livePixelsPerUnit
      const x = this.screenSize.width / 2 + (sprite.position.x + this.viewport.x) * pixels
      const y = this.screenSize.height / 2 + (sprite.position.y + this.viewport.y) * pixels + WORLD_OFFSET_Y * this.groupPixels
      if (x < 0 || y < 0 || x > this.screenSize.width || y > this.screenSize.height) return null
      // (from the thing's rim, on the side facing the panel's middle)
      const radius = (ART[object.type] ?? 10) * spriteScaleOf(object, map.systemObjects) * pixels * 0.8
      const toward = { x: (box.left + box.right) / 2 - x, y: (box.top + box.bottom) / 2 - y }
      const length = Math.hypot(toward.x, toward.y) || 1
      const reach = Math.min(radius, length * 0.5)
      return { x: x + (toward.x / length) * reach, y: y + (toward.y / length) * reach }
    },
    /** Every frame while the hologram is up: its lines from the projector to the panel's four corners. */
    trackBeams() {
      const sheet = this.$refs.sheet
      const box = sheet?.getBoundingClientRect?.()
      const from = box?.width ? this.projector(box) : null
      if (!from) {
        this.beams = null
        return
      }
      // (the page's pixels, whatever the HUD's zoom: the beams' box is the whole screen)
      const corners = [
        [box.left, box.top],
        [box.right, box.top],
        [box.left, box.bottom],
        [box.right, box.bottom]
      ]
      const far = corners.reduce((a, c) => (Math.hypot(c[0] - from.x, c[1] - from.y) > Math.hypot(a[0] - from.x, a[1] - from.y) ? c : a))
      // the cone of light: along the panel's side nearest the projector
      const side = from.x < box.left ? [corners[0], corners[2]] : from.x > box.right ? [corners[1], corners[3]] : from.y < box.top ? [corners[0], corners[1]] : [corners[2], corners[3]]
      const f = (n) => n.toFixed(1)
      this.beams = {
        from,
        far: { x: far[0], y: far[1] },
        lines: corners.map(([x, y]) => `M${f(from.x)} ${f(from.y)}L${f(x)} ${f(y)}`).join(''),
        cone: `M${f(from.x)} ${f(from.y)}L${f(side[0][0])} ${f(side[0][1])}L${f(side[1][0])} ${f(side[1][1])}Z`
      }
      if (!this.origin) this.placeOrigin()
    },
    /** The panel unfolds from where the light comes from. */
    placeOrigin() {
      const box = this.$refs.sheet?.getBoundingClientRect?.()
      if (!this.holo || !this.beams || !box?.width) return
      const pct = (n) => Math.round(n * 100) + '%'
      this.origin = { transformOrigin: pct((this.beams.from.x - box.left) / box.width) + ' ' + pct((this.beams.from.y - box.top) / box.height) }
    },
    /**
     * Tells the camera where the sheet covers the screen (stores/ui.js setMenuBox), so the selection
     * can sit in the free space beside it instead of under it (Koda: the station "disappears" under the
     * shipyard). Again whenever the sheet's size changes.
     */
    watchPlace() {
      this.placeObserver?.disconnect()
      const sheet = this.$refs.sheet
      this.reportPlace()
      if (!sheet || typeof ResizeObserver === 'undefined') return
      this.placeObserver = new ResizeObserver(() => this.reportPlace())
      this.placeObserver.observe(sheet)
    },
    /**
     * (Again once it has opened: the hologram unfolds from a point, and its box while it does is no
     * guide to where it will stand.)
     */
    reportPlace() {
      const box = this.$refs.sheet?.getBoundingClientRect?.()
      useUIStore().setMenuBox(box && box.width ? { left: box.left, right: box.right } : null)
    },
    /** Measures the open menu now, and again whenever what it draws changes (pages, rows, lists). */
    watchContent() {
      this.observer?.disconnect()
      if (this.htmlMenu) return
      const content = this.$refs.content
      if (!content) return
      this.measure()
      if (typeof MutationObserver === 'undefined') return
      this.observer = new MutationObserver(() => {
        cancelAnimationFrame(this.measuring)
        this.measuring = requestAnimationFrame(this.measure)
      })
      this.observer.observe(content, { childList: true, subtree: true })
    },
    /** Fits the sheet to what the menu draws, inside the screen's height. */
    measure() {
      const content = this.$refs.content
      if (!content?.getBBox) return
      let box
      try {
        box = content.getBBox()
      } catch {
        return
      }
      if (!box.height) return
      const top = Math.max(-HALF_HEIGHT, Math.floor(box.y - (this.phone ? PAD_TOP : PAD_TOP_WIDE)))
      const bottom = Math.min(HALF_HEIGHT, Math.ceil(box.y + box.height + PAD_BOTTOM))
      if (Math.abs(top - this.top) > 1 || Math.abs(bottom - this.bottom) > 1) {
        this.top = top
        this.bottom = bottom
      }
    }
  }
}
</script>

<style scoped>
.menu-sheet {
  position: absolute;
  left: 50%;
  bottom: 14px;
  z-index: 20;
  display: flex;
  flex-direction: column;
  max-width: 100%;
  /* (clear of Minerva's plate at the top: hud/minerva-plate.vue) */
  max-height: calc(100% - 92px);
  box-sizing: border-box;
  transform: translateX(-50%);
  padding: 8px;
  /* lit glass in the menu's color (glass.css; the striped frame it had is the sheen now) */
  border: 1.5px solid color-mix(in srgb, var(--mid) 60%, #ffffff);
  border-radius: 20px;
  background:
    linear-gradient(112deg, transparent 0 30%, #ffffff0a 30% 40%, transparent 40% 46%, #ffffff06 46% 49%, transparent 49%),
    linear-gradient(180deg, color-mix(in srgb, var(--mid) 42%, #150f2b), color-mix(in srgb, var(--deep) 60%, #0d0920));
  box-shadow:
    0 0 0 1px #08061499,
    0 0 22px color-mix(in srgb, var(--mid) 60%, transparent),
    inset 0 0 0 4px #0a071850,
    inset 0 0 0 5px color-mix(in srgb, var(--mid) 45%, transparent);
  pointer-events: auto;
}
.inside {
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  border: 1px solid #ffffff2e;
  border-radius: 14px;
  background: var(--inside);
  scrollbar-width: thin;
  scrollbar-color: var(--mid) transparent;
}
.inside.html {
  /* the trade menu's own text and buttons: the menu's quiet inside, a step darker */
  background: var(--inside);
}
.inside svg {
  display: block;
  max-width: 100%;
  shape-rendering: geometricPrecision;
  text-rendering: geometricPrecision;
  user-select: none;
}
.close {
  position: absolute;
  top: 18px;
  right: 18px;
  width: 38px;
  height: 38px;
  padding: 0;
  border: 1.5px solid color-mix(in srgb, var(--mid) 50%, #ffffff);
  border-radius: 50%;
  background: radial-gradient(circle at 34% 26%, #ffffff55 0 7%, #ffffff00 34%), radial-gradient(circle at 50% 60%, var(--mid), var(--deep) 80%);
  box-shadow: 0 0 10px color-mix(in srgb, var(--mid) 70%, transparent);
  cursor: pointer;
}
.close:hover {
  border-color: #ffffff;
}
.close svg {
  display: block;
  width: 100%;
  height: 100%;
}
.close path {
  fill: none;
  stroke: #ffffff;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
}
/* a phone: the full width, up from the bottom edge, the close under the thumb */
.phone {
  bottom: 0;
  width: 100%;
  /* under the pilot's strip: credits and cargo stay in view */
  /* (under the pilot strip and Minerva's plate) */
  max-height: calc(100% - 114px - env(safe-area-inset-top));
  padding: 6px 6px calc(6px + env(safe-area-inset-bottom));
  border-radius: 18px 18px 0 0;
}
.phone .close {
  border-radius: 12px;
  position: static;
  flex: none;
  align-self: center;
  width: 150px;
  height: 40px;
  margin-top: 6px;
}
.sheet-enter-active,
.sheet-leave-active {
  transition:
    transform 0.2s ease-out,
    opacity 0.2s;
}
.sheet-enter-from,
.sheet-leave-to {
  transform: translate(-50%, 60%);
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .sheet-enter-active,
  .sheet-leave-active {
    transition: none;
  }
}

/* The hologram (the trade menu on a wide screen): glass over the window, scan lines, a slow flicker. It
   unfolds from where its light comes from (a flat line first, then up to its height), as the title
   prototype's display does. The world shows through it a little. */
.menu-sheet.holo {
  padding: 8px;
  border: 1.5px solid #cdbfffcc;
  border-radius: 20px;
  background:
    linear-gradient(112deg, transparent 0 30%, #ffffff0a 30% 40%, transparent 40% 46%, #ffffff06 46% 49%, transparent 49%),
    linear-gradient(180deg, #2a2060d9, #171038dd 50%, #0f0a26e6);
  box-shadow:
    0 0 0 1px #08061499,
    0 0 26px #b9a0ff66,
    inset 0 0 0 4px #0a071850,
    inset 0 0 0 5px #cdbfff40,
    inset 0 0 34px #b9a0ff30;
  animation: holo-flicker 3.4s ease-in-out 0.8s infinite alternate;
}
.menu-sheet.holo::after {
  /* scan lines, over everything and taking no clicks */
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: repeating-linear-gradient(0deg, #cdbfff0c 0 1px, transparent 1px 4px);
  pointer-events: none;
}
.holo .inside {
  border: 1px solid #cdbfff33;
  border-radius: 14px;
  background: color-mix(in srgb, var(--inside) 72%, transparent);
}
.holo .close {
  top: 16px;
  right: 16px;
  border: 1.5px solid #cdbfff88;
  border-radius: 50%;
  background: #1b1240cc;
  box-shadow: 0 0 10px #b9a0ff55;
}
.holo .close:hover {
  background: #3a2c7acc;
}
@keyframes holo-flicker {
  to {
    box-shadow:
      0 0 0 1px #08061499,
      0 0 18px #b9a0ff44,
      inset 0 0 0 4px #0a071850,
      inset 0 0 0 5px #cdbfff30,
      inset 0 0 28px #b9a0ff22;
  }
}
/* (`scale`, not `transform`: the sheet's transform centers it) */
.menu-sheet.holo.holo-enter-active {
  animation: holo-project 0.5s cubic-bezier(0.2, 0.7, 0.2, 1) both;
}
.menu-sheet.holo.holo-leave-active {
  animation: holo-project 0.28s ease-in reverse both;
}
@keyframes holo-project {
  0% {
    opacity: 0;
    scale: 0.05 0.02;
  }
  45% {
    opacity: 1;
    scale: 1 0.04;
  }
  100% {
    scale: 1 1;
  }
}
.beams {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 19;
  pointer-events: none !important;
  animation: holo-beams 3.4s ease-in-out 0.8s infinite alternate;
}
.beams .lines {
  fill: none;
  stroke-width: 1.2;
}
.beams .cone {
  fill: #cdbfff;
  opacity: 0.07;
}
.beams .halo {
  fill: #cdbfff;
  opacity: 0.35;
}
.beams .lens {
  fill: #ffffff;
}
@keyframes holo-beams {
  to {
    opacity: 0.6;
  }
}
@media (prefers-reduced-motion: reduce) {
  .menu-sheet.holo,
  .beams,
  .menu-sheet.holo.holo-enter-active,
  .menu-sheet.holo.holo-leave-active {
    animation: none;
  }
}
</style>
