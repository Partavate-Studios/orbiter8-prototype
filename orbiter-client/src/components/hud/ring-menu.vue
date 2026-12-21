<template>
  <!-- The menu round the selection's ring (docs/mockups/in-world-ui, A: "the ring is the menu"; Koda,
       2026-12-20). A compass that never changes:
       - up is out: a bar over the ring with the way back (Sol › Earth › I.S.S.), ‹ › to step to what's
         beside it, and the button that opens and folds the menu;
       - down is in: what belongs to it, as chips under the ring on short stalks (a planet's station
         and moons, a station's docked ships, yours in yellow);
       - right is do: its actions down the ring's right side (the left, where the right has no room),
         every one a round well with its word, the main one picked out by a brighter rim.
       Folded, only the bar is left, and the wheel zooms again (stores/ui.js zoomHeld). The ring itself
       is drawn in the map's HUD layer (selection-ring.svg.vue); both take their place from
       ring-geometry.js. Positions are in the HUD's own pixels (the HUD is zoomed by its size setting). -->
  <div v-if="object && ring" class="ring-menu" :class="{ left: layout.left }" :style="rootStyle">
    <svg v-if="layout.stalks.length" class="stalks" aria-hidden="true">
      <g v-for="(s, i) in layout.stalks" :key="i">
        <line :x1="s.x1" :y1="s.y1" :x2="s.x2" :y2="s.y2" />
        <circle :cx="s.x1" :cy="s.y1" r="3" />
      </g>
    </svg>

    <!-- up is out -->
    <nav class="bar" :style="{ top: layout.barY + 'px' }" aria-label="Where this is">
      <button v-if="beside" type="button" class="sib" :title="beside.prev.name" :aria-label="'Previous: ' + beside.prev.name" @click="go(beside.prev.key)">‹</button>
      <template v-for="step in crumbs" :key="step.key">
        <button type="button" class="step" :title="'Up to ' + step.name" @click="go(step.key)">
          <ring-art :art="step.art" :size="18" />
          <span class="n">{{ step.name }}</span>
        </button>
        <span class="sep" aria-hidden="true">›</span>
      </template>
      <span class="me">
        <ring-art :art="art(object, 24)" :size="24" />
        <span class="words">
          <b>{{ object.name }}</b>
          <small :class="{ yours: object.isMine }">{{ caption }}</small>
        </span>
      </span>
      <button v-if="beside" type="button" class="sib" :title="beside.next.name" :aria-label="'Next: ' + beside.next.name" @click="go(beside.next.key)">›</button>
      <button type="button" class="tog" :class="{ held: ringMenuOpen }" :title="ringMenuOpen ? 'Close the menu to zoom (Esc)' : 'Open the menu'" :aria-pressed="ringMenuOpen ? 'true' : 'false'" @click="toggle">
        <span :key="zoomNudges" class="tog-in" :class="{ nudge: zoomNudges > 0 && ringMenuOpen }">
          <svg viewBox="-12 -12 24 24" aria-hidden="true"><path :d="ringMenuOpen ? LOCK : LINES" /></svg>
          <span>{{ ringMenuOpen ? 'Zoom held' : 'Menu' }}</span>
        </span>
      </button>
    </nav>

    <!-- down is in -->
    <button
      v-for="kid in layout.kids"
      :key="kid.key"
      type="button"
      class="kid"
      :class="{ mine: kid.mine, besieged: kid.besieged }"
      :style="{ left: kid.x + 'px', top: kid.y + 'px', width: kid.w + 'px', marginLeft: -kid.w / 2 + 'px' }"
      :title="'Down to ' + kid.name"
      @click="go(kid.key)"
    >
      <span class="gem">
        <ring-art :art="kid.art" :size="28" />
        <b v-if="kid.count" class="count">{{ kid.count }}</b>
      </span>
      <span class="kid-name">{{ kid.name }}</span>
      <small v-if="kid.note">{{ kid.note }}</small>
    </button>

    <!-- right is do -->
    <button
      v-for="act in layout.acts"
      :key="act.option.command"
      type="button"
      class="act"
      :class="{ main: act.isMain, dim: !act.option.enabled }"
      :style="{ left: act.x + 'px', top: act.y + 'px' }"
      :title="act.key <= 9 ? `${act.option.text} (${act.key})` : act.option.text"
      @click="run(act.option)"
    >
      <span class="gem"><small-icon :name="act.icon" /></span>
      <span class="words">
        <span class="word">{{ act.word }}</span>
        <small v-if="act.note" class="note" :class="{ pink: act.needsYou }">{{ act.note }}</small>
      </span>
    </button>
  </div>
</template>

<script>
import { h } from 'vue'
import { mapState } from 'pinia'
import { STAR_KEY } from '@orbiter8/sdk/system'
import { useStarMapStore } from '@/stores/starmap'
import { useUIStore } from '@/stores/ui'
import { usePlayerStore } from '@/stores/player'
import { CARD_THEMES, cardThemeKey } from '@/libs/card-theme'
import { STAR_CLASSES } from '@/libs/palette'
import { ASTEROID_ART, DUST_ART, PORT_ART, beltKeys, bodySphere, sphere } from '@/libs/body-art'
import SmallIcon from './small-icon.vue'
import { actionsFor, cardButtons, runAction } from './card-actions'
import { ringOnScreen, dockedAt, RING_MIN_PX } from './ring-geometry'
import { EDGE, CARD_WIDTH } from './layout'

const LOCK = 'M-5 -1H5V7H-5ZM-3 -1V-4A3 3 0 0 1 3 -4V-1'
const LINES = 'M-6 -5H6M-6 0H6M-6 5H6'
const TYPE_WORDS = { star: 'Star', planet: 'Planet', moon: 'Moon', station: 'Space station', ship: 'Ship', asteroid: 'Asteroid', section: 'Belt' }
/** A gem is this far across; an action's label needs about this much room beside it. */
const GEM = 46
const LABEL_ROOM = 120
/** The system strip over the card (selection-panel.vue .strip). */
const STRIP_WIDTH = 440

/** A thing's small picture: a sphere, the game's art, or a small icon. */
const RingArt = {
  name: 'RingArt',
  props: { art: { type: Object, required: true }, size: { type: Number, required: true } },
  render() {
    const box = { width: this.size + 'px', height: this.size + 'px', flex: 'none', display: 'block' }
    if (this.art.img) return h('img', { src: this.art.img, alt: '', style: box })
    if (this.art.icon) return h(SmallIcon, { name: this.art.icon, style: box })
    return h('span', { style: { ...box, borderRadius: '50%', ...this.art.style } })
  }
}

export default {
  name: 'RingMenu',
  components: { SmallIcon, RingArt },
  data() {
    return { LOCK, LINES }
  },
  computed: {
    ...mapState(useUIStore, ['selected', 'screenSize', 'hudScale', 'ringMenuOpen', 'zoomNudges']),
    ...mapState(useStarMapStore, ['gameTime', 'systemObjects', 'sprites', 'spriteIds']),
    object() {
      return this.selected != null && this.sprites[this.selected] ? (this.systemObjects[this.selected] ?? null) : null
    },
    /** The ring on screen, each frame (ring-geometry.js), in the HUD's pixels. */
    ring() {
      // Sprites are raw objects updated in place each frame; reading gameTime re-evaluates this per frame.
      void this.gameTime
      const ring = ringOnScreen()
      if (!ring) return null
      const k = 1 / (this.hudScale || 1)
      return { x: ring.x * k, y: ring.y * k, r: ring.r * k }
    },
    // (whole numbers, so the layout below is only worked out again when the ring really moves or resizes)
    cx() {
      return Math.round(this.ring?.x ?? 0)
    },
    cy() {
      return Math.round(this.ring?.y ?? 0)
    },
    radius() {
      return Math.round(this.ring?.r ?? RING_MIN_PX)
    },
    theme() {
      return CARD_THEMES[cardThemeKey(this.object)]
    },
    rootStyle() {
      return { transform: `translate(${this.cx}px, ${this.cy}px)`, '--c': this.theme.accent }
    },
    caption() {
      const o = this.object
      const home = (o.type === 'station' || o.type === 'moon') && this.systemObjects[o.orbiting]
      const words = [TYPE_WORDS[o.type] ?? o.type]
      if (home) words.push(home.name)
      if (o.isMine) words.push('yours')
      return words.join(' · ')
    },
    /** The way back up: the star, then each thing this one belongs to, nearest last. */
    crumbs() {
      const steps = []
      let key = this.parentKey(this.object)
      while (key != null && steps.length < 4) {
        const o = this.systemObjects[key]
        if (!o) break
        steps.unshift({ key, name: o.name, art: this.art(o, 18) })
        key = this.parentKey(o)
      }
      return steps
    },
    /** What's beside it (the other planets, the planet's other moons, the other ships at its station, the belt's other places). */
    beside() {
      const o = this.object
      let keys = []
      if (o.type === 'planet') keys = this.spriteIds.planets ?? []
      else if (o.type === 'moon') keys = (this.systemObjects[o.orbiting]?.moons ?? []).map((m) => m.moonId)
      else if (o.type === 'asteroid' || o.type === 'section') keys = beltKeys(this.systemObjects)
      else if (o.type === 'ship' && o.dock?.station) keys = dockedAt(o.dock.station, this.systemObjects).map((s) => s.key)
      const index = keys.indexOf(o.key)
      if (index < 0 || keys.length < 2) return null
      const at = (step) => this.systemObjects[keys[(index + step + keys.length) % keys.length]]
      const prev = at(-1)
      const next = at(1)
      return prev && next ? { prev, next } : null
    },
    /** What belongs to it, to step down to. */
    children() {
      const o = this.object
      const objects = this.systemObjects
      const player = usePlayerStore()
      const chip = (c, note, count = 0) => ({
        key: c.key,
        name: c.name,
        note,
        count,
        mine: Boolean(c.isMine),
        besieged: Boolean((c.type === 'planet' || c.type === 'asteroid') && c.objectId != null && player.siegeAt?.(c.objectId)),
        art: this.art(c, 28)
      })
      const port = (owner) => {
        const station = objects[owner.stationKey]
        if (station?.type !== 'station') return []
        const docked = dockedAt(station.key, objects).length
        return [chip(station, docked ? docked + ' docked' : 'station', docked)]
      }
      if (o.type === 'star') return (this.spriteIds.planets ?? []).filter((key) => objects[key]).map((key) => chip(objects[key], ''))
      if (o.type === 'planet') return [...port(o), ...(o.moons ?? []).filter((m) => objects[m.moonId]).map((m) => chip(objects[m.moonId], 'moon'))]
      if (o.type === 'asteroid') return port(o)
      if (o.type === 'station') return dockedAt(o.key, objects).map((ship) => chip(ship, ship.isMine ? 'yours' : ship.ownerName || 'ship'))
      return []
    },
    /** The card's actions (card-actions.js), in the order of their number keys. */
    buttons() {
      const { main, wells } = cardButtons(this.object, actionsFor(this.object))
      return [...(main ? [{ ...main, isMain: true }] : []), ...wells].sort((a, b) => a.key - b.key)
    },
    /** Where everything goes, from the ring's center. */
    layout() {
      const R = this.radius
      const { cx, cy } = this
      const k = 1 / (this.hudScale || 1)
      const W = this.screenSize.width * k
      const H = this.screenSize.height * k
      // The menu stands on the ring, but a ring bigger than the screen has room for (zoomed right in)
      // would carry it off the edges: then it stands on a ring that fits.
      const Rm = Math.max(RING_MIN_PX, Math.min(R, Math.min(W, H) / 2 - 150))
      const barY = Math.max(-Rm - 40, -H / 2 + 104 - cy)
      if (!this.ringMenuOpen) return { barY, left: false, kids: [], acts: [], stalks: [] }

      // right is do: on the ring's curve while they fit under the bar, else a straight column beside it
      const n = this.buttons.length
      const ra = Rm + 32
      const stepA = Math.asin(Math.min(1, 56 / ra))
      const onArc = ((n - 1) / 2) * stepA <= Math.asin(Math.max(0, Math.min(1, (Rm - 7) / ra)))
      const reach = ra + GEM / 2 + LABEL_ROOM
      // (the right has the card in its corner; the left is taken when the right has no room and it has)
      const left = cx + reach > W / 2 - (CARD_WIDTH + 2 * EDGE) && reach - cx < W / 2 - EDGE
      const side = left ? -1 : 1
      const top = Math.max((-(n - 1) / 2) * 54, -Rm + 8)
      const acts = this.buttons.map((button, i) => {
        const a = (i - (n - 1) / 2) * stepA
        const at = onArc ? { x: side * ra * Math.cos(a), y: ra * Math.sin(a) } : { x: side * ra, y: top + i * 54 }
        return { ...button, x: Math.round(at.x), y: Math.round(at.y) }
      })

      // down is in: on the curve while they fit under it, else a straight row
      const m = this.children.length
      const rk = Rm + 44
      const space = Math.max(56, Math.min(88, (W * 0.62) / Math.max(1, m)))
      const stepK = Math.asin(Math.min(1, space / rk))
      const curved = ((m - 1) / 2) * stepK <= 0.56
      let spots = this.children.map((kid, i) => {
        const a = Math.PI / 2 - (i - (m - 1) / 2) * stepK
        return curved ? { x: rk * Math.cos(a), y: rk * Math.sin(a) } : { x: (i - (m - 1) / 2) * space, y: rk }
      })
      // clear of the actions that come down beside them
      const low = acts.filter((act) => act.y + GEM / 2 > rk - 34).map((act) => Math.abs(act.x))
      if (low.length && m) {
        const limit = Math.min(...low) - GEM / 2 - 6 - space / 2
        const edge = Math.max(...spots.map((spot) => side * spot.x))
        if (edge > limit) spots = spots.map((spot) => ({ x: spot.x - side * (edge - limit), y: spot.y }))
      }
      // a straight row stays clear of the card and its strip in the bottom right corner
      if (!curved && m) {
        const limit = W / 2 - cx - (STRIP_WIDTH + 2 * EDGE) - space / 2
        const edge = Math.max(...spots.map((spot) => spot.x))
        if (edge > limit) spots = spots.map((spot) => ({ x: spot.x - (edge - limit), y: spot.y }))
      }
      const floor = H / 2 - cy - 64
      const kids = this.children.map((kid, i) => ({ ...kid, x: Math.round(spots[i].x), y: Math.round(Math.min(spots[i].y, floor)), w: Math.round(space - 4) }))
      // the stalks: from the ring to each chip on its curve (none for a row, where they'd cross, or
      // when the ring is bigger than the menu's)
      const stalks =
        R > Rm || !curved
          ? []
          : kids.map((kid) => {
              const d = Math.hypot(kid.x, kid.y) || 1
              const ux = kid.x / d
              const uy = kid.y / d
              const end = Math.max(R + 2, d - GEM / 2 - 2)
              return { x1: ux * R, y1: uy * R, x2: ux * end, y2: uy * end }
            })
      return { barY, left, kids, acts, stalks }
    }
  },
  methods: {
    /** What a thing belongs to (its key): a docked ship its station, a station or moon its planet, the rest the star. */
    parentKey(o) {
      if (!o || o.type === 'star') return null
      if (o.type === 'ship' && o.dock?.station && this.systemObjects[o.dock.station]) return o.dock.station
      if (o.orbiting != null && this.systemObjects[o.orbiting]) return o.orbiting
      return this.systemObjects[STAR_KEY] ? STAR_KEY : null
    },
    /** A thing's small picture (RingArt). */
    art(o, size) {
      if (o.type === 'star') {
        if (o.blackHole) return { style: { ...sphere('#05010d', '#05010d', '#05010d', size), boxShadow: '0 0 0 2px #af6fff' } }
        const star = STAR_CLASSES[o.spectral] ?? STAR_CLASSES.G
        return { style: { ...sphere(star.core, star.mid, star.glow, size), boxShadow: `0 0 6px ${star.glow}88` } }
      }
      if (o.type === 'station') return { img: PORT_ART }
      if (o.type === 'asteroid') return { img: ASTEROID_ART[o.composition] ?? ASTEROID_ART[0] }
      if (o.type === 'section') return { img: DUST_ART }
      if (o.type === 'ship') return { icon: 'ship' }
      return { style: bodySphere(o, size) }
    },
    go(key) {
      this.o8audio.playEffect('click')
      useUIStore().selectSprite(key)
    },
    toggle() {
      this.o8audio.playEffect('click')
      useUIStore().toggleScope()
    },
    run(option) {
      this.o8audio.playEffect('click')
      runAction(option, this.object, { showMoons: () => {} })
    }
  }
}
</script>

<style scoped>
.ring-menu {
  left: 50%;
  top: 50%;
  width: 0;
  height: 0;
  z-index: 1;
  color: #f1eefa;
  font-size: 13px;
}
.ring-menu > * {
  position: absolute;
}
button {
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
button:focus-visible {
  outline: 2.5px solid var(--o8-brand-300);
  outline-offset: 3px;
}
.stalks {
  left: 0;
  top: 0;
  width: 1px;
  height: 1px;
  overflow: visible;
  pointer-events: none;
}
.stalks line {
  stroke: #cdbfff;
  stroke-width: 1.2;
  opacity: 0.7;
}
.stalks circle {
  fill: #ffffff;
}

/* the bar: lit glass in the selection's color */
.bar {
  left: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  height: 40px;
  box-sizing: border-box;
  padding: 0 6px;
  border: 1.5px solid color-mix(in srgb, var(--c) 72%, transparent);
  border-radius: 20px;
  background:
    linear-gradient(112deg, transparent 0 34%, #ffffff0b 34% 43%, transparent 43% 49%, #ffffff07 49% 52%, transparent 52%),
    linear-gradient(180deg, #1b1531ee, #0d0920ee);
  box-shadow:
    0 0 12px color-mix(in srgb, var(--c) 28%, transparent),
    inset 0 1px 0 #ffffff26;
  white-space: nowrap;
  transform: translate(-50%, -50%);
}
.step {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 9px 0 5px;
  border: 1px solid #5a4c8c;
  border-radius: 14px;
  background: #0d0920;
  color: #bdb5d4;
  font-size: 12.5px;
}
.step:hover {
  border-color: #ffffff;
  color: #ffffff;
}
.step .n {
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sep {
  color: #9088aa;
}
.me {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 8px 0 4px;
  line-height: 1.05;
}
.me b {
  display: block;
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 15.5px;
  font-weight: 500;
}
.me small {
  display: block;
  margin-top: 2px;
  color: #bdb5d4;
  font-size: 8.5px;
  letter-spacing: 1.2px;
  text-transform: uppercase;
}
.me small.yours {
  color: var(--o8-yellow-light);
}
.sib {
  display: grid;
  place-items: center;
  width: 26px;
  height: 28px;
  border-radius: 14px;
  color: #bdb5d4;
  font-size: 17px;
}
.sib:hover {
  background: #ffffff14;
  color: #ffffff;
}
.tog {
  height: 28px;
  margin-left: 4px;
  padding: 0 10px 0 8px;
  border: 1px solid #b9a0ff88;
  border-radius: 14px;
  background: linear-gradient(180deg, #2a2150, #171033);
  color: #bdb5d4;
  font-size: 11px;
}
.tog:hover {
  border-color: #ffffff;
  color: #ffffff;
}
.tog.held {
  color: #efe7ff;
}
.tog-in {
  display: flex;
  align-items: center;
  gap: 6px;
}
.tog svg {
  width: 14px;
  height: 14px;
}
.tog path {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
/* the wheel was turned while the zoom is held: the button that frees it says so */
.nudge {
  animation: nudge 0.45s;
}
@keyframes nudge {
  25% {
    transform: translateX(-3px);
  }
  50% {
    transform: translateX(3px);
    color: #ffffff;
  }
  75% {
    transform: translateX(-2px);
  }
}

/* a round gem that holds a picture or an icon (docs/style-guide.md, the lit glass) */
.gem {
  --g: #b9a0ff;
  position: relative;
  flex: none;
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  box-sizing: border-box;
  border: 1.5px solid color-mix(in srgb, var(--g) 80%, #ffffff);
  border-radius: 50%;
  background:
    radial-gradient(circle at 34% 26%, #ffffff66 0 7%, #ffffff00 34%),
    radial-gradient(circle at 50% 60%, color-mix(in srgb, var(--g) 62%, #1b1531), #140e2a 78%);
  box-shadow:
    0 0 10px color-mix(in srgb, var(--g) 55%, transparent),
    inset 0 0 9px color-mix(in srgb, var(--g) 45%, transparent);
}

/* down is in */
.kid {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  margin-top: -23px;
  font-size: 11.5px;
  line-height: 1.15;
  text-align: center;
  text-shadow:
    0 0 6px #0b0916,
    0 0 3px #0b0916;
}
.kid .gem {
  --g: var(--c);
}
.kid:hover .gem,
.act:hover .gem {
  border-color: #ffffff;
}
.kid.mine .gem {
  --g: var(--o8-yellow);
}
/* under siege: pink dashes round it (pink needs you) */
.kid.besieged .gem::after {
  content: '';
  position: absolute;
  inset: -6px;
  border: 1.6px dashed var(--o8-pink-light);
  border-radius: 50%;
}
.kid-name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kid small {
  color: #9088aa;
  font-size: 10px;
}
.kid.mine small {
  color: var(--o8-yellow-light);
}
.count {
  position: absolute;
  right: -7px;
  top: -7px;
  min-width: 18px;
  height: 18px;
  box-sizing: border-box;
  padding: 0 4px;
  border: 1px solid #ffffff88;
  border-radius: 9px;
  background: #230b41;
  color: #ffffff;
  font-size: 11px;
  font-weight: normal;
  line-height: 16px;
}

/* right is do: every action a round well and its word */
.act {
  display: flex;
  align-items: center;
  gap: 9px;
  white-space: nowrap;
  text-align: left;
  text-shadow:
    0 0 6px #0b0916,
    0 0 3px #0b0916;
  transform: translate(-23px, -50%);
}
.left .act {
  flex-direction: row-reverse;
  text-align: right;
  transform: translate(calc(-100% + 23px), -50%);
}
.act .gem {
  --g: #6f5cb0;
  border-color: #7d6bc0;
  color: #efe7ff;
}
.act .word {
  display: block;
  color: #efe7ff;
}
/* the main action: the same well, lit (a brighter rim and a glow), never another shape */
.act.main .gem {
  --g: #8b5cf6;
  border: 2px solid #efe7ff;
  color: #ffffff;
  background:
    radial-gradient(circle at 34% 26%, #ffffff88 0 8%, #ffffff00 36%),
    radial-gradient(circle at 50% 60%, #8f6cf0, #5c1aae 82%);
  box-shadow:
    0 0 16px #8b5cf6cc,
    0 0 4px #efe7ff99,
    inset 0 0 9px #b9a0ff88;
}
.act.main .gem::after {
  content: '';
  position: absolute;
  inset: -6px;
  border: 1px solid #b9a0ff88;
  border-radius: 50%;
}
.act.main .word {
  color: #ffffff;
  font-size: 15px;
  font-weight: bold;
}
.note {
  display: block;
  color: #c3b3da;
  font-size: 11px;
  line-height: 13px;
}
.note.pink {
  color: var(--o8-pink-light, #ff6fb0);
}
/* can't be used now: dimmed, the note says why */
.dim .gem,
.dim .word {
  opacity: 0.45;
}
@media (prefers-reduced-motion: reduce) {
  .nudge {
    animation: none;
  }
}
</style>
