<template>
  <!-- The sheet every menu slides up in (trade, shipyard, armory, colony, siege, loadout, the list of
       what's here, chat, leaderboard, feed, help, settings). The menus are the game's own, drawn in the
       map's units; the sheet is only as tall as what the open one draws, and scrolls when that's
       taller than the screen. Its frame takes the menu's colors (libs/card-theme.js menuTheme). -->
  <Transition :name="holoShown ? 'holo' : 'sheet'" @after-enter="reportPlace" @after-leave="holoShown = holo">
    <div v-if="menu" ref="sheet" :key="menu" class="menu-sheet" :class="{ phone, holo, beside }" :style="[frame, origin, besidePlace]" role="dialog" :aria-label="menu + ' menu'">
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
      <!-- the way out: a tab on the window's bottom edge, by Minerva, that puts it away (Koda, 2026-12-21:
           no X, "it feels like it's trying to be a desktop computer") -->
      <button type="button" class="close" title="Put it away (Esc)" aria-label="Close" @click="close">
        <svg viewBox="-12 -8 24 16" aria-hidden="true"><path d="M-8 -3L0 5L8 -3" /></svg>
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
    <!-- light running up the lines, from her to the window -->
    <path class="run" :d="beams.lines" />
    <!-- what the window is about: a line from it to the selection's ring -->
    <g v-if="beams.tie" class="tie">
      <path class="lines" :d="beams.tie.d" />
      <path class="run" :d="beams.tie.d" />
      <circle :cx="beams.tie.x1" :cy="beams.tie.y1" r="3.2" />
      <circle :cx="beams.tie.x2" :cy="beams.tie.y2" r="3.2" />
    </g>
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
import { onFrame } from '@/libs/frame-loop'
import { RING_MARGIN_PX, RING_MIN_PX, reachOf, ringOnScreen } from './ring-geometry'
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
import InfoPanel from './info/info-panel.vue'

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
  info: InfoPanel,
  minerva: MinervaPanel
}

/** (Every menu is HTML now; this is kept for a menu still drawn in the map's units, should one return.) */
const MENUS = {}
/** The menus that are about the selected thing. */
const ABOUT_SELECTION = ['trade', 'info', 'shipyard', 'armory', 'colony', 'loadout', 'siege', 'asteroid']
/** The beams end this far inside the window's box: its corners are round. */
const BEAM_INSET = 12
/** A window beside the selection keeps at least this far from the right edge (the More gem's column). */
const MIN_RIGHT_PX = 76
// The menus were drawn for a panel this wide at most, a screen (960 units) tall, centered on 0.
const MAX_WIDTH = 800
const HALF_HEIGHT = 480
// Room around what a menu draws, in its units.
const PAD_TOP = 34
// On wide screens the close button sits in the sheet's top right corner: lists start under it.
const PAD_TOP_WIDE = 34
const PAD_BOTTOM = 30

export default {
  name: 'MenuSheet',
  props: {
    phone: { type: Boolean, default: false }
  },
  data() {
    return { top: -HALF_HEIGHT, bottom: HALF_HEIGHT, beams: null, origin: null, holoShown: false, sheetWidth: 0 }
  },
  computed: {
    ...mapState(useUIStore, ['selected', 'viewport', 'groupPixels', 'screenSize']),
    /**
     * In the in-world interface (wide screens; `?hud=classic` keeps the sheet) every menu is a hologram
     * in the middle of the screen, projected by Minerva from the bottom middle (Koda, 2026-12-21).
     */
    holo() {
      return this.menu != null && useUIStore().ringHud
    },
    /**
     * A menu about the selection stands to one side, so the thing it's about (its ring still on it) has
     * the room beside it (Koda, 2026-12-21). The camera puts it there (stores/ui.js selectionShiftPx).
     */
    beside() {
      return this.holo && ABOUT_SELECTION.includes(this.menu) && this.selected != null
    },
    /**
     * Where a window beside the selection stands: so the screen's edge, the ring, the window and the
     * other edge are evenly spaced (Koda, 2026-12-21: the right margin no smaller than the gap between
     * the thing and its window). By the ring's size at the selection's own zoom, so a turn of the wheel
     * doesn't move the window.
     */
    besidePlace() {
      if (!this.beside || !this.sheetWidth) return null
      const ui = useUIStore()
      const starMap = useStarMapStore()
      const sprite = starMap.sprites[this.selected]
      if (!sprite) return null
      const k = ui.hudScale || 1
      const pixels = this.groupPixels / (sprite.cameraScale || 1)
      const ring = Math.max(RING_MIN_PX, reachOf(sprite, starMap.systemObjects, starMap.sprites) * pixels + RING_MARGIN_PX)
      const gap = (this.screenSize.width - this.sheetWidth * k - 2 * ring) / 3
      return { right: Math.round(Math.max(MIN_RIGHT_PX, gap) / k) + 'px' }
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
    besidePlace() {
      // (the camera is told where the window stands now)
      this.$nextTick(() => this.reportPlace())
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
    /** Where the hologram's light comes from: Minerva, at the bottom middle (the top of her plate), in screen pixels. */
    projector() {
      const her = document.querySelector('.hud .minerva')?.getBoundingClientRect?.()
      if (her?.width) return { x: her.left + her.width / 2, y: her.top + 2 }
      return { x: this.screenSize.width / 2, y: this.screenSize.height - 60 }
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
        [box.left + BEAM_INSET, box.top + BEAM_INSET],
        [box.right - BEAM_INSET, box.top + BEAM_INSET],
        [box.left + BEAM_INSET, box.bottom - BEAM_INSET],
        [box.right - BEAM_INSET, box.bottom - BEAM_INSET]
      ]
      const far = corners.reduce((a, c) => (Math.hypot(c[0] - from.x, c[1] - from.y) > Math.hypot(a[0] - from.x, a[1] - from.y) ? c : a))
      // the cone of light: along the panel's side nearest the projector
      const side = from.x < box.left ? [corners[0], corners[2]] : from.x > box.right ? [corners[1], corners[3]] : from.y < box.top ? [corners[0], corners[1]] : [corners[2], corners[3]]
      const f = (n) => n.toFixed(1)
      this.beams = {
        tie: this.tie(box),
        from,
        far: { x: far[0], y: far[1] },
        lines: corners.map(([x, y]) => `M${f(from.x)} ${f(from.y)}L${f(x)} ${f(y)}`).join(''),
        cone: `M${f(from.x)} ${f(from.y)}L${f(side[0][0])} ${f(side[0][1])}L${f(side[1][0])} ${f(side[1][1])}Z`
      }
      if (!this.origin) this.placeOrigin()
    },
    /** The line from a window about the selection to the selection's ring (null when they overlap). */
    tie(box) {
      const ring = this.beside ? ringOnScreen() : null
      if (!ring) return null
      const cx = this.screenSize.width / 2 + ring.x
      const cy = this.screenSize.height / 2 + ring.y
      const x2 = box.left
      const y2 = Math.max(box.top + 28, Math.min(box.bottom - 28, cy))
      const d = Math.hypot(x2 - cx, y2 - cy)
      if (x2 - cx < ring.r + 24) return null
      const x1 = cx + ((x2 - cx) / d) * (ring.r + 5)
      const y1 = cy + ((y2 - cy) / d) * (ring.r + 5)
      const f = (n) => n.toFixed(1)
      return { x1, y1, x2, y2, d: `M${f(x2)} ${f(y2)}L${f(x1)} ${f(y1)}` }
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
      this.sheetWidth = this.$refs.sheet?.offsetWidth ?? 0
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
  /* (room under it for its tab) */
  bottom: 44px;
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
/* the tab that puts it away: hung from the window's bottom edge, in its middle */
.close {
  position: absolute;
  top: calc(100% - 1px);
  left: 50%;
  width: 136px;
  height: 28px;
  padding: 0;
  translate: -50% 0;
  border: 1.5px solid color-mix(in srgb, var(--mid) 60%, #ffffff);
  border-top: 0;
  border-radius: 0 0 16px 16px;
  background: linear-gradient(180deg, color-mix(in srgb, var(--deep) 60%, #0d0920), color-mix(in srgb, var(--mid) 55%, #150f2b));
  box-shadow: 0 6px 14px color-mix(in srgb, var(--mid) 50%, transparent);
  cursor: pointer;
}
.close:hover {
  background: linear-gradient(180deg, color-mix(in srgb, var(--mid) 50%, #0d0920), var(--mid));
}
.close svg {
  display: block;
  width: 30px;
  height: 20px;
  margin: 0 auto;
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
  border-top: 1.5px solid color-mix(in srgb, var(--mid) 60%, #ffffff);
  border-radius: 12px;
  translate: none;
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
/* about the selection: to the right, the thing it's about on its left */
.menu-sheet.holo.beside {
  left: auto;
  /* (its distance from the right edge is worked out: besidePlace) */
  right: 76px;
  transform: none;
  max-width: calc(100% - 100px);
}
.menu-sheet.holo {
  /* in the middle of the screen, over Minerva and its own tab */
  top: calc(50% - 44px);
  bottom: auto;
  translate: 0 -50%;
  max-height: calc(100% - 132px);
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
  border-color: #cdbfffcc;
  background: linear-gradient(180deg, #171038, #2a2060);
  box-shadow: 0 6px 14px #b9a0ff55;
}
.holo .close:hover {
  background: linear-gradient(180deg, #2a2060, #4a3a9a);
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
.beams .run {
  fill: none;
  stroke: #efe7ff;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-dasharray: 16 120;
  opacity: 0.7;
  animation: holo-run 1.5s linear infinite;
}
@keyframes holo-run {
  from {
    stroke-dashoffset: 136;
  }
  to {
    stroke-dashoffset: 0;
  }
}
.beams .tie .lines {
  stroke: #cdbfff;
  stroke-width: 1.3;
  opacity: 0.75;
}
.beams .tie .run {
  stroke-dasharray: 12 70;
  animation-name: holo-tie;
  animation-duration: 1.2s;
}
.beams .tie circle {
  fill: #ffffff;
}
@keyframes holo-tie {
  from {
    stroke-dashoffset: 82;
  }
  to {
    stroke-dashoffset: 0;
  }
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
  .beams .run,
  .menu-sheet.holo.holo-enter-active,
  .menu-sheet.holo.holo-leave-active {
    animation: none;
  }
}
</style>
