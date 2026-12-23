<template>
  <!-- The sheet every menu slides up in (trade, shipyard, armory, colony, siege, loadout, the list of
       what's here, chat, leaderboard, feed, help, settings). The menus are the game's own, drawn in the
       map's units; the sheet is only as tall as what the open one draws, and scrolls when that's
       taller than the screen. It is the title's display (title/title-deck.vue; Koda, 2026-12-21): one
       pane of lit glass, switched on and off like an old television. Its frame keeps a tint of the
       menu's colors (libs/card-theme.js menuTheme). -->
  <Transition name="tv" @after-enter="reportPlace" @before-leave="leaving = $event" @after-leave="left">
    <div v-if="menu" ref="sheet" :key="menu" class="menu-sheet" :class="{ phone, holo, beside }" :style="[frame, besidePlace]" role="dialog" :aria-label="menu + ' menu'">
      <!-- the white of the tube as it warms up, and its scan lines -->
      <i class="tube" aria-hidden="true"></i>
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
  <!-- Every menu is a hologram, projected by Minerva as the title's display is by its console
       (title/title-deck.vue; Koda, 2026-12-23: its fan of light, not the lines to the corners this had):
       a soft fan from the top of her plate, which stays put, to the window's near edge, as that edge is
       drawn at the moment: it follows the window while it switches on and off (trackBeams), and is no
       part of it, so the window's own scaling never squeezes it. In screen pixels. -->
  <svg v-if="beams" class="beams" :viewBox="'0 0 ' + screenSize.width + ' ' + screenSize.height" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="holo-fan" gradientUnits="userSpaceOnUse" :x1="beams.from.x" :y1="beams.from.y" :x2="beams.to.x" :y2="beams.to.y">
        <stop offset="0" stop-color="#e2d8ff" :stop-opacity="0.77 * beams.strength" />
        <stop offset="1" stop-color="#cdbfff" :stop-opacity="0.22 * beams.strength" />
      </linearGradient>
    </defs>
    <path class="fan" :d="beams.fan" fill="url(#holo-fan)" />
    <path class="lip" :d="beams.lip" />
    <!-- what the window is about: a line from it to the selection's ring -->
    <g v-if="beams.tie" class="tie">
      <path class="lines" :d="beams.tie.d" />
      <path class="run" :d="beams.tie.d" />
      <circle :cx="beams.tie.x1" :cy="beams.tie.y1" r="3.2" />
      <circle :cx="beams.tie.x2" :cy="beams.tie.y2" r="3.2" />
    </g>
  </svg>
</template>

<script>
import { mapActions, mapState } from 'pinia'
import { useStarMapStore } from '@/stores/starmap'
import { useUIStore, openMenuName } from '@/stores/ui'
import { menuTheme } from '@/libs/card-theme'
import { MENU_INSIDE } from '@/libs/palette'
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
/** The fan stops this far short of the window's edge, and this far in from its (round) corners. */
const FAN_GAP = 3
const FAN_INSET = 0.03
/** Half the width of the fan's base on Minerva's plate, at most (px). */
const FAN_BASE = 110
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
    return { top: -HALF_HEIGHT, bottom: HALF_HEIGHT, beams: null, sheetWidth: 0, leaving: null }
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
        // (switched off, the fan follows the window down until it is gone: trackBeams stops itself)
        if (on && !this.stopBeams) this.stopBeams = onFrame(this.trackBeams)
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
    /** The window has switched off. */
    left() {
      this.leaving = null
    },
    /**
     * Where the hologram's light comes from: the top of Minerva's plate, at the bottom middle, in screen
     * pixels: its middle, and half its width.
     */
    projector() {
      const her = document.querySelector('.hud .minerva')?.getBoundingClientRect?.()
      if (her?.width) return { x: her.left + her.width / 2, y: her.top + 2, half: Math.min(FAN_BASE, her.width * 0.4) }
      return { x: this.screenSize.width / 2, y: this.screenSize.height - 60, half: FAN_BASE }
    },
    /**
     * Every frame while the hologram is up, switching on or switching off: the fan from the projector
     * to the window's near edge, where that edge is on screen right now (a dot, a line, a picture).
     */
    trackBeams() {
      const sheet = this.holo ? this.$refs.sheet : this.leaving
      const box = sheet?.getBoundingClientRect?.()
      const from = box?.width ? this.projector() : null
      if (!from) {
        this.beams = null
        if (!this.holo) {
          this.stopBeams?.()
          this.stopBeams = null
        }
        return
      }
      // (the page's pixels, whatever the HUD's zoom: the fan's box is the whole screen)
      // The window's edge nearest the projector: its lower edge when it stands over her, else the side
      // toward her. Two points along it, the first joined to the base's far end.
      const inX = box.width * FAN_INSET
      const inY = box.height * FAN_INSET
      let edge
      if (from.x < box.left) edge = [[box.left - FAN_GAP, box.top + inY], [box.left - FAN_GAP, box.bottom - inY]] // prettier-ignore
      else if (from.x > box.right) edge = [[box.right + FAN_GAP, box.bottom - inY], [box.right + FAN_GAP, box.top + inY]] // prettier-ignore
      else {
        const y = Math.min(box.bottom + FAN_GAP, from.y)
        edge = [[box.left + inX, y], [box.right - inX, y]] // prettier-ignore
      }
      const to = { x: (edge[0][0] + edge[1][0]) / 2, y: (edge[0][1] + edge[1][1]) / 2 }
      const f = (n) => n.toFixed(1)
      const lip = `M${f(edge[0][0])} ${f(edge[0][1])}L${f(edge[1][0])} ${f(edge[1][1])}`
      this.beams = {
        tie: this.holo ? this.tie(box) : null,
        from,
        to,
        // (a long throw is fainter: the title's fan is a few dozen pixels, this can cross the map)
        strength: Math.min(1, 0.3 + 50 / Math.max(1, Math.hypot(to.x - from.x, to.y - from.y))),
        lip,
        fan: `${lip}L${f(from.x + from.half)} ${f(from.y)}L${f(from.x - from.half)} ${f(from.y)}Z`
      }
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
     * (Again once it has opened: the display switches on from a point, and its box while it does is no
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
/* The title's display (title/title-deck.vue `.you` and its `.fr` frame): a solid pane of lit glass with a
   double border and brighter corners, faint scan lines over it, a soft glow round it. `--c` is the
   frame's light: lavender, with a tint of the menu's own color. */
.menu-sheet {
  --c: color-mix(in srgb, var(--mid) 30%, #b9a0ff);
  --r: 20px;
  --k: 24px;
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
  /* (`translate`, not `transform`: the switch-on scales it about its own middle) */
  translate: -50% 0;
  padding: 8px;
  border: 1.5px solid color-mix(in srgb, var(--c) 72%, transparent);
  border-radius: var(--r);
  background:
    linear-gradient(112deg, transparent 0 34%, #ffffff0b 34% 43%, transparent 43% 49%, #ffffff07 49% 52%, transparent 52%),
    linear-gradient(180deg, color-mix(in srgb, var(--c) 17%, #150f2b), #130d27 55%, #0d0920);
  box-shadow:
    0 0 0 1px #08061499,
    0 0 14px color-mix(in srgb, var(--c) 42%, transparent),
    0 0 26px #8b5cf655,
    inset 0 0 0 1px #0a071880,
    inset 0 0 20px color-mix(in srgb, var(--c) 16%, transparent);
  opacity: 0.96;
  pointer-events: auto;
}
/* the corners, lit */
.menu-sheet::after {
  content: '';
  position: absolute;
  inset: -2.5px;
  border: 2px solid color-mix(in srgb, var(--c) 55%, #ffffff);
  border-radius: calc(var(--r) + 1.5px);
  filter: drop-shadow(0 0 3px var(--c));
  pointer-events: none;
  --corner: linear-gradient(#000 0 0);
  -webkit-mask:
    var(--corner) 0 0 / var(--k) var(--k) no-repeat,
    var(--corner) 100% 0 / var(--k) var(--k) no-repeat,
    var(--corner) 0 100% / var(--k) var(--k) no-repeat,
    var(--corner) 100% 100% / var(--k) var(--k) no-repeat;
  mask:
    var(--corner) 0 0 / var(--k) var(--k) no-repeat,
    var(--corner) 100% 0 / var(--k) var(--k) no-repeat,
    var(--corner) 0 100% / var(--k) var(--k) no-repeat,
    var(--corner) 100% 100% / var(--k) var(--k) no-repeat;
}
/* faint scan lines over everything (taking no clicks)… */
.tube {
  position: absolute;
  inset: 0;
  z-index: 3;
  border-radius: calc(var(--r) - 2px);
  background: repeating-linear-gradient(#ffffff0a 0 1px, transparent 1px 3px);
  pointer-events: none;
}
/* …and the white of the tube as it warms up */
.tube::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: #fff;
  opacity: 0;
}
.inside {
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  /* (the frame's inner hairline) */
  border: 1px solid color-mix(in srgb, var(--c) 34%, transparent);
  border-radius: 14px;
  background: var(--inside);
  scrollbar-width: thin;
  scrollbar-color: var(--mid) transparent;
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
  border: 1.5px solid color-mix(in srgb, var(--c) 72%, transparent);
  border-top: 0;
  border-radius: 0 0 16px 16px;
  background: linear-gradient(180deg, #0d0920, color-mix(in srgb, var(--c) 30%, #150f2b));
  box-shadow: 0 6px 14px color-mix(in srgb, var(--c) 36%, transparent);
  cursor: pointer;
}
.close:hover {
  background: linear-gradient(180deg, color-mix(in srgb, var(--c) 24%, #0d0920), color-mix(in srgb, var(--c) 62%, #150f2b));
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
.phone::after {
  /* (only the top corners are lit: the sheet runs off the bottom edge) */
  inset: -2.5px 0 0;
  border-bottom: 0;
  border-radius: 18px 18px 0 0;
  -webkit-mask:
    var(--corner) 0 0 / var(--k) var(--k) no-repeat,
    var(--corner) 100% 0 / var(--k) var(--k) no-repeat;
  mask:
    var(--corner) 0 0 / var(--k) var(--k) no-repeat,
    var(--corner) 100% 0 / var(--k) var(--k) no-repeat;
}
.phone .tube {
  border-radius: 16px 16px 0 0;
}
.phone .close {
  border-top: 1.5px solid color-mix(in srgb, var(--c) 72%, transparent);
  border-radius: 12px;
  translate: none;
  position: static;
  flex: none;
  align-self: center;
  width: 150px;
  height: 40px;
  margin-top: 6px;
}

/* It switches on like the title's display, an old television: a dot, a white line, then the picture
   opens out from it; and off the other way round. (`scale`, not `transform`, about the pane's middle.) */
.tv-enter-active {
  animation: tv-on 0.55s both;
}
.tv-enter-active .tube::after {
  animation: tv-flash 0.55s both;
}
.tv-leave-active {
  animation: tv-off 0.42s both;
  pointer-events: none;
}
.tv-leave-active .tube::after {
  animation: tv-flash 0.42s reverse both;
}
@keyframes tv-on {
  0% {
    opacity: 1;
    scale: 0.012 0.012;
    animation-timing-function: cubic-bezier(0.2, 0.7, 0.2, 1);
  }
  38% {
    opacity: 1;
    scale: 1 0.008;
    animation-timing-function: cubic-bezier(0.3, 0, 0.2, 1);
  }
  100% {
    opacity: 0.96;
    scale: 1 1;
  }
}
@keyframes tv-off {
  0% {
    opacity: 0.96;
    scale: 1 1;
    animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.4);
  }
  55% {
    opacity: 1;
    scale: 1 0.008;
    animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.4);
  }
  96% {
    opacity: 1;
    scale: 0.012 0.012;
  }
  100% {
    opacity: 0;
    scale: 0.012 0.012;
  }
}
@keyframes tv-flash {
  0%,
  40% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
@keyframes tv-fade {
  from {
    opacity: 0;
  }
}

/* On a wide screen (the in-world interface) the display stands in the middle of the screen, projected by
   Minerva: a fan of her light runs to its near edge (below). The same pane of glass, in plain lavender. */
/* about the selection: to the right, the thing it's about on its left */
.menu-sheet.holo.beside {
  left: auto;
  /* (its distance from the right edge is worked out: besidePlace) */
  right: 76px;
  translate: 0 -50%;
  max-width: calc(100% - 100px);
}
.menu-sheet.holo {
  --c: #b9a0ff;
  /* in the middle of the screen, over Minerva and its own tab */
  top: calc(50% - 44px);
  bottom: auto;
  translate: -50% -50%;
  max-height: calc(100% - 132px);
}
.beams {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 19;
  pointer-events: none !important;
}
.beams .lip {
  fill: none;
  stroke: #e9e2ff;
  stroke-opacity: 0.7;
  stroke-width: 1.5;
}
.beams .tie {
  /* (it comes up once the picture has opened) */
  animation: tv-fade 0.3s 0.3s both;
}
.beams .tie .run {
  fill: none;
  stroke: #efe7ff;
  stroke-width: 1.6;
  stroke-linecap: round;
  opacity: 0.7;
  animation: holo-tie 1.2s linear infinite;
}
.beams .tie .lines {
  fill: none;
  stroke: #cdbfff;
  stroke-width: 1.3;
  opacity: 0.75;
}
.beams .tie .run {
  stroke-dasharray: 12 70;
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
@media (prefers-reduced-motion: reduce) {
  /* a plain fade */
  .tv-enter-active {
    animation: tv-fade 0.2s both;
  }
  .tv-leave-active {
    animation: tv-fade 0.2s reverse both;
  }
  .tv-enter-active .tube::after,
  .tv-leave-active .tube::after,
  .beams .tie,
  .beams .tie .run {
    animation: none;
  }
}
</style>
