<template>
  <!-- The menu round the selection's ring (docs/mockups/in-world-ui, A: "the ring is the menu"; Koda,
       2026-12-20). A compass that never changes:
       - up is out: a bar over the ring with the way back (Sol › Earth › I.S.S.), ‹ › to step to what's
         beside it, and the button that opens and folds the menu;
       - down is in: what belongs to it, as chips under the ring on short stalks (a planet's station
         and moons, a station's docked ships, yours in yellow);
       - right is do: its actions down the ring's right side (the left, where the right has no room),
         every one a round well with its word, the main one picked out by a brighter rim.
       It's only up at the selection's own zoom: zooming away folds it to the bar, and the bar's Menu
       button (or pressing the thing) opens it again and brings the camera back (stores/ui.js). The ring itself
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
    <nav class="bar g-fr g-thin" :style="{ top: layout.barY + 'px' }" aria-label="Where this is">
      <i class="g-edge" aria-hidden="true" /><i class="g-jewel" aria-hidden="true" />
      <button v-if="beside" type="button" class="sib" :title="beside.prev.name" :aria-label="'Previous: ' + beside.prev.name" @click="go(beside.prev.key)">‹</button>
      <template v-for="step in crumbs" :key="step.key">
        <button type="button" class="step g-step" :title="'Up to ' + step.name" @click="go(step.key)">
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
      <button type="button" class="info g-med" title="Everything about it (I)" aria-label="Information" @click="info">i</button>
      <button type="button" class="tog g-pill" :class="{ held: ringMenuOpen }" :title="ringMenuOpen ? 'Fold the menu (Esc)' : 'Open the menu, at its own zoom'" :aria-pressed="ringMenuOpen ? 'true' : 'false'" @click="toggle">
        <span class="tog-in">
          <svg viewBox="-12 -12 24 24" aria-hidden="true"><path :d="ringMenuOpen ? FOLD : LINES" /></svg>
          <span>Menu</span>
        </span>
      </button>
    </nav>

    <!-- down is in -->
    <button
      v-for="kid in layout.kids"
      :key="kid.key"
      type="button"
      class="kid"
      :class="{ mine: kid.mine, besieged: kid.besieged, port: kid.port }"
      :style="{ left: kid.x + 'px', top: kid.y + 'px', width: kid.w + 'px', marginLeft: -kid.w / 2 + 'px' }"
      :title="'Down to ' + kid.name"
      @click="go(kid.key)"
    >
      <span class="gem g-med g-halo">
        <ring-art :art="kid.art" :size="kid.port ? 40 : 28" />
        <b v-if="kid.count" class="g-count">{{ kid.count }}</b>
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
      <span class="gem g-med"><small-icon :name="act.icon" /></span>
      <span class="words">
        <span class="word">{{ act.word }}</span>
        <small v-if="act.note" class="note" :class="{ pink: act.needsYou }">{{ act.note }}</small>
      </span>
      <kbd v-if="act.key <= 9" aria-hidden="true">{{ act.key }}</kbd>
      <i class="g-wash" />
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
import STATION_ART from '@/assets/art/station-wheel.svg'
import { ASTEROID_ART, DUST_ART, beltKeys, bodySphere, sphere } from '@/libs/body-art'
import SmallIcon from './small-icon.vue'
import { actionsFor, cardButtons, runAction } from './card-actions'
import { ringOnScreen, dockedAt, RING_MIN_PX } from './ring-geometry'
import { EDGE } from './layout'

const FOLD = 'M-6 3L0 -3L6 3'
const LINES = 'M-6 -5H6M-6 0H6M-6 5H6'
const TYPE_WORDS = { star: 'Star', planet: 'Planet', moon: 'Moon', station: 'Space station', ship: 'Ship', asteroid: 'Asteroid', section: 'Belt' }
/** A gem is this far across. */
const GEM = 46
/** The actions' column: how far it stands off the ring, how wide a row is at least, and from one row to the next. */
const ACT_GAP = 20
const ACT_WIDTH = 150
const ACT_STEP = 48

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
    return { FOLD, LINES }
  },
  computed: {
    ...mapState(useUIStore, ['selected', 'screenSize', 'hudScale', 'ringMenuOpen']),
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
      const starMap = useStarMapStore()
      const chip = (c, note, count = 0) => ({
        key: c.key,
        name: c.name,
        note,
        count,
        mine: Boolean(c.isMine),
        // (the port: the chip people look for most, so it's bigger and lit; Koda, 2026-12-21)
        port: c.type === 'station',
        besieged: Boolean((c.type === 'planet' || c.type === 'asteroid') && c.objectId != null && player.siegeAt?.(c.objectId)),
        art: this.art(c, 28)
      })
      const port = (owner) => {
        const station = objects[owner.stationKey]
        if (station?.type !== 'station') return []
        const docked = dockedAt(station.key, objects).length
        return [chip(station, docked ? 'port · ' + docked + ' docked' : 'port', docked)]
      }
      // My ship follows what I look at (stores/starmap.js followSelection): select a planet and it comes
      // to that planet's orbit, a station and it takes a pad there. So it's always one of the things
      // here, wherever the chain has it (Koda, 2026-12-21).
      const company = (list) => {
        const mine = objects[starMap.myShipId]
        if (!mine || list.some((c) => c.key === mine.key)) return list
        return [...list, chip(mine, o.type === 'station' ? 'yours' : 'yours · in orbit')]
      }
      if (o.type === 'star') {
        // the planets, and the belt (one chip for it: its places are beside each other once you're there)
        const belt = beltKeys(objects)[0]
        return [...(this.spriteIds.planets ?? []), ...(belt != null ? [belt] : [])].filter((key) => objects[key]).map((key) => chip(objects[key], objects[key].type === 'planet' ? '' : 'belt'))
      }
      if (o.type === 'planet') return company([...port(o), ...(o.moons ?? []).filter((m) => objects[m.moonId]).map((m) => chip(objects[m.moonId], 'moon'))])
      if (o.type === 'asteroid') return port(o)
      if (o.type === 'station') return company(dockedAt(o.key, objects).map((ship) => chip(ship, ship.isMine ? 'yours' : ship.ownerName || 'ship')))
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

      // right is do: one column of equal rows beside the ring, centered on it (Koda, 2026-12-21: on the
      // ring's curve, at different sizes, they had nothing to line up against and didn't flow)
      const n = this.buttons.length
      const ra = Rm + ACT_GAP
      const reach = ra + ACT_WIDTH
      // (the left is taken when the right has no room and it has)
      const left = cx + reach > W / 2 - EDGE && reach - cx < W / 2 - EDGE
      const side = left ? -1 : 1
      const acts = this.buttons.map((button, i) => ({ ...button, x: side * ra, y: Math.round((i - (n - 1) / 2) * ACT_STEP) }))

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
      const low = acts.filter((act) => act.y + ACT_STEP / 2 > rk - 34).map((act) => Math.abs(act.x) + GEM / 2)
      if (low.length && m) {
        const limit = Math.min(...low) - GEM / 2 - 6 - space / 2
        const edge = Math.max(...spots.map((spot) => side * spot.x))
        if (edge > limit) spots = spots.map((spot) => ({ x: spot.x - side * (edge - limit), y: spot.y }))
      }
      // (the port's bigger gem keeps its distance from the chip beside it)
      if (m > 1 && this.children[0].port) spots[0] = { x: spots[0].x - 10, y: spots[0].y }
      // (over Minerva and the strips along the bottom)
      const floor = H / 2 - cy - 132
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
      if (o.type === 'station') return { img: STATION_ART }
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
    info() {
      this.o8audio.playEffect('click')
      useUIStore().openMenu('info')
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
  /* lit glass in the selection's color (glass.css) */
  --r: 20px;
  --k: 16px;
  position: absolute;
  white-space: nowrap;
  transform: translate(-50%, -50%);
}
.step {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 9px 0 5px;
  border-radius: 14px;
  font-size: 12.5px;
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
.info {
  width: 28px;
  height: 28px;
  margin-left: 2px;
  color: #ffffff;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 16px;
  font-style: italic;
  font-weight: bold;
  line-height: 1;
}
.tog {
  height: 28px;
  margin-left: 4px;
  padding: 0 10px 0 8px;
  border-radius: 14px;
  color: #bdb5d4;
  font-size: 11px;
}
.tog:hover {
  color: #ffffff;
}
.tog.held {
  border-color: #e2d8ff;
  color: #ffffff;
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
/* a round gem that holds a picture or an icon (docs/style-guide.md, the lit glass) */
.gem {
  width: 46px;
  height: 46px;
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
  --c: inherit;
}
.kid:hover .gem {
  border-color: #ffffff;
}
.kid.mine .gem {
  --c: var(--o8-yellow);
}
/* under siege: pink dashes round it (pink needs you) */
.kid.besieged .gem::after {
  inset: -6px;
  border: 1.6px dashed var(--o8-pink-light);
}
/* the port: the one people look for. A bigger gem, lit from inside, its halo breathing; still one of
   the family (the same glass, the same purples) */
.kid.port {
  margin-top: -30px;
  font-size: 13px;
}
.kid.port .gem {
  width: 60px;
  height: 60px;
  border-width: 2px;
  border-color: #efe7ff;
  background:
    radial-gradient(circle at 34% 24%, #ffffff88 0 6%, #ffffff00 36%),
    radial-gradient(circle at 50% 58%, #8b5cf6, #3a2580 62%, #1a1138 92%);
  box-shadow:
    0 0 18px #9d7bffaa,
    inset 0 0 12px #c9b8ff88;
}
.kid.port.mine .gem {
  border-color: var(--o8-yellow-light);
  box-shadow:
    0 0 18px color-mix(in srgb, var(--o8-yellow) 60%, transparent),
    inset 0 0 12px #c9b8ff88;
}
.kid.port .gem::after {
  inset: -7px;
  border-color: #cdbfffaa;
  animation: port-breathe 2.6s ease-in-out infinite alternate;
}
.kid.port.besieged .gem::after {
  animation: none;
}
.kid.port .kid-name {
  overflow: visible;
  font-weight: 700;
  color: #ffffff;
}
.kid.port small {
  color: #cdbfff;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  font-size: 9.5px;
  white-space: nowrap;
}
@keyframes port-breathe {
  from {
    opacity: 0.45;
    scale: 1;
  }
  to {
    opacity: 1;
    scale: 1.07;
  }
}
@media (prefers-reduced-motion: reduce) {
  .kid.port .gem::after {
    animation: none;
  }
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

/* right is do: every action a row of the bar's own dark glass, all one size in one column; the main
   one is picked out by a lit gem and a brighter edge, never a bigger or a louder shape */
.act {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 150px;
  height: 40px;
  box-sizing: border-box;
  padding: 0 12px 0 4px;
  border: 1.5px solid color-mix(in srgb, var(--c) 45%, #5a4c8c);
  border-radius: 20px;
  background:
    linear-gradient(112deg, transparent 0 34%, #ffffff0b 34% 43%, transparent 43% 49%, #ffffff07 49% 52%, transparent 52%),
    linear-gradient(180deg, color-mix(in srgb, var(--c) 14%, #150f2bee), #130d27ee 55%, #0d0920f2);
  box-shadow:
    0 0 0 1px #08061499,
    0 0 10px color-mix(in srgb, var(--c) 22%, transparent);
  white-space: nowrap;
  text-align: left;
  transform: translate(0, -50%);
}
.left .act {
  flex-direction: row-reverse;
  padding: 0 4px 0 12px;
  text-align: right;
  transform: translate(-100%, -50%);
}
.act:hover {
  border-color: #ffffff;
}
.act .gem {
  --c: #7d6bc0;
  width: 30px;
  height: 30px;
  color: #ffffff;
}
.act .gem .small-icon {
  width: 17px;
  height: 17px;
}
.act .words {
  flex: 1;
}
.act .word {
  display: block;
  color: #e6dcf5;
  font-size: 13.5px;
}
.act kbd {
  color: #9088aa;
  font: inherit;
  font-size: 10px;
}
/* the main action */
.act.main {
  border-color: color-mix(in srgb, var(--c) 55%, #ffffff);
  box-shadow:
    0 0 0 1px #08061499,
    0 0 14px color-mix(in srgb, var(--c) 50%, transparent),
    inset 0 0 14px color-mix(in srgb, var(--c) 18%, transparent);
}
.act.main .gem {
  --c: #8b5cf6;
  border-color: #efe7ff;
}
.act.main .word {
  color: #ffffff;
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
</style>
