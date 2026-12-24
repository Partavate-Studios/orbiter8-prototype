<template>
  <!-- The galaxy map, the system view zoomed out (docs/demo4-plan.md section 8): the system's
       heliopause shrinks into its star while the neighbors fly in from the edges, over the same
       starfield, which pans with the map. The hex grid (the color study's look, Koda 2026-11-07), each
       charted star at its cell's center in its spectral class's color, your ship circling your star,
       your jump range, scans, sieges and black-hole partners. Hovering your star fans out every jump
       you can make; hovering a star in range draws its line. Regions load as you pan. -->
  <div
    class="galaxy-map"
    :class="{ jumping: !!jumpMap, windowed }"
    :style="{ '--space-center': MAP.spaceCenter, '--space-edge': MAP.spaceEdge, opacity: landFade }"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onUp"
    @wheel="onWheel"
  >
    <svg class="map" :viewBox="`0 0 ${width} ${height}`">
      <!-- Charted space (Koda, 2026-11-07): a hex around every cell a scan has decided, star or empty;
           space nobody has scanned stays open, so the frontier shows. -->
      <path v-if="gridPath" :d="gridPath" :fill="SPACE_NEBULA" fill-opacity="0.35" :stroke="SPACE_ORBIT" stroke-width="1" :opacity="gridOpacity" />
      <!-- your jump range: its cells, dashed in your yellow -->
      <path v-if="rangePath" :d="rangePath" fill="none" :stroke="MAP.route" stroke-opacity="0.35" stroke-width="1" stroke-dasharray="4 4" />
      <!-- stars that are yours to name (you discovered them and nobody owns them) or that you own:
           their hexes tinted and outlined in your yellow -->
      <path v-if="yoursPath" :d="yoursPath" :fill="MAP.route" fill-opacity="0.07" :stroke="MAP.route" stroke-opacity="0.55" stroke-width="1.3" :opacity="gridOpacity" />
      <!-- the system's heliopause, shrinking into its star as the map opens -->
      <circle
        v-if="opening < 1 && herePoint"
        :cx="herePoint.x"
        :cy="herePoint.y"
        :r="heliopauseRadius"
        fill="none"
        stroke="#ffffff"
        :stroke-opacity="0.85 * (1 - opening)"
        :stroke-width="10 * (1 - opening) + 1.5"
      />
      <!-- black holes and their partners -->
      <g v-for="link in partnerLinks" :key="'link' + link.key" class="link" @click.stop="followLink(link)">
        <line
          :x1="link.x1"
          :y1="link.y1"
          :x2="link.x2"
          :y2="link.y2"
          :stroke="MAP.partnerLink"
          :stroke-opacity="link.mine ? 0.8 : 0.45"
          :stroke-width="link.mine ? 1.8 : 1.2"
          stroke-dasharray="2 5"
        />
        <!-- a wider, invisible line to click -->
        <line :x1="link.x1" :y1="link.y1" :x2="link.x2" :y2="link.y2" stroke="transparent" stroke-width="14" />
      </g>
      <!-- jump lines: from your star to every star in range (hovering your star), or to one -->
      <line
        v-for="line in routeLines"
        :key="'route' + line.cell"
        :x1="line.x1"
        :y1="line.y1"
        :x2="line.x2"
        :y2="line.y2"
        :stroke="MAP.route"
        stroke-opacity="0.6"
        stroke-width="1.3"
        stroke-dasharray="5 5"
      />
      <!-- a jump under way (stores/ui.js jumpMap): its line, the part flown so far (placed every frame),
           and a ring on where it's going -->
      <g v-if="jumpLine" class="jump-line">
        <line :x1="jumpLine.x1" :y1="jumpLine.y1" :x2="jumpLine.x2" :y2="jumpLine.y2" :stroke="MAP.route" stroke-opacity="0.5" stroke-width="1.5" stroke-dasharray="5 5" />
        <line ref="trail" :stroke="MAP.route" stroke-width="2.4" stroke-linecap="round" />
        <circle :cx="jumpLine.x2" :cy="jumpLine.y2" :r="jumpLine.r" fill="none" :stroke="MAP.route" stroke-opacity="0.8" stroke-width="1.4" />
      </g>
      <g
        v-for="star in drawn"
        :key="star.cell"
        :transform="`translate(${star.x} ${star.y})`"
        class="star"
        :class="{ selected: star.cell === chosen }"
        @click.stop="choose(star.cell)"
        @pointerenter="hover = star.cell"
        @pointerleave="hover = hover === star.cell ? null : hover"
      >
        <circle v-if="star.here" :r="star.r + 7" fill="none" stroke="#ffffff" stroke-width="1.6" />
        <circle v-if="star.pending" :r="star.r + 4" class="scanning" />
        <!-- your planets here: a small yellow dot for each (up to four), arched over the star -->
        <circle
          v-for="(dot, i) in star.owned"
          :key="'own' + i"
          :cx="dot.x"
          :cy="dot.y"
          r="1.7"
          :fill="YELLOW_LIGHT"
          opacity="0.9"
        />
        <!-- under siege: a pink frame inside the hex (a ring when hexes are small) -->
        <path v-if="star.besieged && scale > 30" :d="hexInner" class="besieged" />
        <circle v-else-if="star.besieged" :r="star.r + 11" class="besieged" />
        <!-- the chosen star (Koda, 2026-11-14, row G1): a purple glow on its hex and a pointer above;
             yours stays the yellow outline, under siege the pink frame inside, so all three can show -->
        <template v-if="star.cell === chosen">
          <template v-if="scale > 30">
            <path :d="hexShape" fill="none" :stroke="BRAND_400" stroke-width="7" stroke-opacity="0.35" />
            <path :d="hexShape" fill="none" :stroke="BRAND_300" stroke-width="2" />
            <path :d="pointerShape" :fill="BRAND_300" />
          </template>
          <circle v-else :r="star.r + 8" fill="none" :stroke="BRAND_300" stroke-width="2" />
        </template>
        <portal v-if="star.blackHole" :radius="star.r * 1.15" :animate="false" />
        <!-- zoomed out (no names), a star is one circle, its invisible outline the place to click: with
             thousands on screen, three elements each made the map lag (Koda, 2026-12-23) -->
        <circle
          v-else-if="!labelled"
          :r="star.r"
          :fill="star.color"
          :opacity="star.visited ? 1 : 0.7"
          stroke="transparent"
          :stroke-width="2 * Math.max(6, (touch ? 18 : 12) - star.r)"
        />
        <template v-else>
          <circle :r="star.r * 2.4" :fill="star.color" opacity="0.14" />
          <circle :r="star.r" :fill="star.color" :opacity="star.visited ? 1 : 0.7" />
        </template>
        <!-- the whole hex takes the pointer -->
        <path v-if="labelled" :d="hexShape" fill="transparent" />
        <circle v-else-if="star.blackHole" :r="Math.max(star.r + 6, touch ? 18 : 12)" fill="transparent" />
        <!-- names and ports only while the hexes are big enough to read them (Koda, 2026-12-23): zoomed
             far out, just the stars; hovering one still names it -->
        <text v-if="labelled" :y="star.r + 13" class="name" :style="{ fontSize: star.label.size + 'px' }">{{ star.label.text }}</text>
        <!-- its ports, where they're known (round 2, item 8): a small station and the count -->
        <g v-if="star.ports && labelled" class="ports" :transform="`translate(${star.r + 8} ${-star.r - 5})`">
          <title>{{ star.ports }} {{ star.ports === 1 ? 'port' : 'ports' }}</title>
          <rect x="-8" y="-8" :width="star.ports > 9 ? 33 : 26" height="16" rx="8" />
          <circle cx="0" cy="0" r="4.2" />
          <path d="M-4.2 0H4.2M0 -4.2V4.2" />
          <text x="7" y="0.5">{{ star.ports }}</text>
        </g>
      </g>
      <!-- your ship, circling your star (racing round while a jump waits for the wallet); placed every frame -->
      <g v-if="!shipIn3d" ref="ship" class="ship" display="none">
        <g transform="scale(2.1)"><fleet-ship type="orbiter8" :engines="true" /></g>
      </g>
    </svg>
    <!-- (3D trial) the ship as its model, on a canvas over the map -->
    <canvas v-if="shipIn3d" ref="shipCanvas" class="map ship" />

    <!-- A jump under way: this same map is masked down to a window (the clip above) while the ship
         flies; this is the window's frame and where it's going. It opens out again on arrival. -->
    <div v-if="jumpMap" class="jump-window" :class="{ open: windowed }" :style="windowBox">
      <p class="route">
        <b>{{ nameOf(jumpMap.from) }}</b><span aria-hidden="true">→</span><b>{{ nameOf(jumpMap.to) }}</b>
      </p>
    </div>

    <!-- the hovered star: its name and where it stands, beside the pointer -->
    <div v-if="tip" class="tip" :style="{ left: tip.x + 'px', top: tip.y + 'px' }">
      <b>{{ tip.name }}</b>
      <i>{{ tip.note }}</i>
    </div>

    <!-- The chosen star's one move, beside its hex (Koda, 2026-12-23: the buttons by what they act on):
         jump there, through the black hole, or back into the system from your own star. Up while the
         pointer is on the star or the button; not while the map flies open. -->
    <button
      v-for="act in acts"
      :key="act.word"
      type="button"
      class="act"
      :class="{ main: act.main, dim: !act.run, west: act.west }"
      :style="{ left: act.x + 'px', top: act.y + 'px' }"
      :disabled="!act.run || waiting"
      @pointerenter="overAct = true"
      @pointerleave="leaveAct"
      @click.stop="act.run && act.run()"
    >
      <span class="gem g-med"><small-icon :name="act.icon" /></span>
      <span class="words">
        <span class="word">{{ act.word }}</span>
        <small v-if="act.note" class="note" :class="{ pink: act.pink }">{{ act.note }}</small>
      </span>
      <i class="g-wash" />
    </button>

    <header class="title">
      <h2>Galaxy Map</h2>
      <p v-if="scanningNow" class="scanning-now">{{ scanningNow }}</p>
    </header>

    <!-- The chosen star's card, in the frame the in-game dialog and the tech tree use (game-dialog.vue) -->
    <aside v-if="chosen !== null" class="card" :class="{ tinted: chosenTheme }" :style="chosenTheme">
      <!-- the star's color on the frame's corners, as on the game's cards (row I1) -->
      <span v-for="corner in ['tl', 'tr', 'bl', 'br']" :key="corner" class="corner" :class="corner" aria-hidden="true" />
      <div class="inside">
      <h3 class="pill">{{ chosenName }}</h3>
      <p class="sub">{{ chosenKind }} · {{ distanceAway }} {{ distanceAway === 1 ? 'step' : 'steps' }} away</p>
      <p v-if="chosenCell?.discoverer" class="sub">Discovered by {{ discovererName }}</p>
      <p v-if="chosenPorts != null" class="sub">{{ chosenPorts ? chosenPorts + (chosenPorts === 1 ? ' port' : ' ports') : 'No ports yet' }}</p>
      <p v-if="isPartnerHere && chosen !== shipCell" class="sub">The far side of the black hole you're at.</p>
      <p v-else-if="isPartnerHere" class="sub">You're at this black hole. Its far side: {{ nameOf(partnerHere) }}.</p>
      <p v-if="scanWords" class="scan">{{ scanWords }}</p>
      <p v-if="besieged" class="alert">A siege is under way here.</p>
      <p v-if="failed" class="alert">That didn't go through: the transaction tray says why.</p>
      <p v-if="distanceAway > range && !isPartnerHere" class="sub">Out of range: upgrade the engines at a shipyard.</p>
      </div>
    </aside>
  </div>
</template>

<script>
import { useConfigStore } from '@/stores/config'
import { mapActions } from 'pinia'
import { game } from '@orbiter8/sdk/client'
import { STATE } from '@orbiter8/sdk/client'
import { MAP, YELLOW_LIGHT, SPACE_NEBULA, SPACE_ORBIT, BRAND_300, BRAND_400, STAR_CLASSES } from '@/libs/palette'
import { position, cellAt, distance, neighbors } from '@orbiter8/sdk/hex'
import { REGION_RADIUS } from '@orbiter8/sdk/contracts'
import { CARD_THEMES } from '@/libs/card-theme'
import { fitText } from '@/libs/fit-text'
import { timeOf } from '@orbiter8/sdk/drand'
import { useStarMapStore } from '@/stores/starmap'
import { usePlayerStore } from '@/stores/player'
import { useGameStateStore } from '@/stores/gamestate'
import { useUIStore } from '@/stores/ui'
import { useChainStore } from '@/stores/chain'
import { usePortCounts, wantPortCounts } from '@/libs/port-counts'
import { onFrame, FRAME_ORDER } from '@/libs/frame-loop'
import { writeAttribute } from '@/libs/dom-writes'
import { HELIOPAUSE_RADIUS, WORLD_OFFSET_Y } from '@/constants'
import { JUMP_DEPART_MS, JUMP_LAND_MS, jumpMapProgress, slidesWanted } from '@/libs/jump-slide'
import FleetShip from '@/components/assets/fleet-ship.svg'
import { THREE_MODE } from '@/libs/three-mode'
import Portal from '@/components/star-map/sprites/portal.svg.vue'
import SmallIcon from '@/components/hud/small-icon.vue'

// Pixels between neighboring stars at zoom 1. The grid is regular, as in the color study (no squash).
const SPACING = 64
const FLAT = 1
const ROOT3 = Math.sqrt(3)
// A cell's hex: pointy-topped, its corners 1/√3 of a cell from its center, so neighbors share edges.
const HEX_R = 1 / ROOT3
/** A pointy-topped hex of radius r centered on (cx, cy), in screen pixels. */
const hexPath = (cx, cy, r) =>
  [0, 1, 2, 3, 4, 5]
    .map((i) => {
      const a = (Math.PI / 3) * i + Math.PI / 6
      return `${i ? 'L' : 'M'}${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`
    })
    .join('') + 'Z'
// The opening: the heliopause shrinks into the star and the neighbors fly in, over ENTER_MS, from
// FLY_IN times farther out (the old neighbor view's entrance).
const ENTER_MS = 1300
const FLY_IN = 3.5
// The ship's orbit around your star: a lap every ORBIT_SECONDS, RACING_SECONDS while a jump waits.
const ORBIT_SECONDS = 7
const RACING_SECONDS = 0.9
const ORBIT_GAP = 16
// (3D trial) the model's length on screen: a little longer than the SVG ship's 15, to show what it is.
const SHIP_3D_PX = 26
// The background's stars shift this share of the map's own movement (its parallax, as in the system).
const BACKGROUND_SHARE = 0.22
const BACKGROUND_PARALLAX = 20 // background-canvas.vue PARALLAX
const MAX_ZOOM = 3
/** At most this many regions read each time the view settles (loadView), and how far apart (in cells, about) it looks for them. */
const VIEW_REGIONS = 8
/** The charted-space grid's hexes show from this size on screen (px a cell), fading in over the next 16:
 * smaller, their lines are too fine to see, and they cost (Koda, 2026-12-23). */
const GRID_FROM = 28
const REGION_STEP = 8
const MIN_ZOOM = 0.15
const easeOut = (t) => 1 - Math.pow(1 - t, 3)
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const clamp01 = (t) => Math.min(1, Math.max(0, t))
// A jump under way (stores/ui.js jumpMap). On arrival the window waits UNMASK_DELAY_MS (the big ship
// flies off first), then opens out over UNMASK_MS;
// the Orbiter 8 leaves its orbit for the line, and takes up the new one, over JUMP_ORBIT_MS.
const UNMASK_DELAY_MS = 350
const UNMASK_MS = 1000
const JUMP_ORBIT_MS = 700
const JUMP_FINISH_MS = 900
/** Up to four dots in an arc over a star of radius r: one for each of your planets there. */
const ownedDots = (count, r) => {
  const n = Math.min(4, count)
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.42
    return { x: Math.cos(a) * (r + 11.5), y: Math.sin(a) * (r + 11.5) }
  })
}

export default {
  name: 'GalaxyMap',
  components: { FleetShip, Portal, SmallIcon },
  data() {
    return {
      player: usePlayerStore(),
      ui: useUIStore(),
      shipIn3d: THREE_MODE,
      width: window.innerWidth,
      height: window.innerHeight,
      camera: { x: 0, y: 0, zoom: 1.5 },
      /** one pointer's drag: where it started and the camera then; two pointers' pinch: the zoom and the world point between them */
      drag: null,
      pinch: null,
      chosen: null,
      preview: null,
      /** the heliopause's radius when the map opens (set in mounted; declared so the first render has a number) */
      heliopauseStart: 0,
      /** where the system's world sat when the map opened (set in mounted) */
      startShift: 0,
      waiting: false,
      failed: false,
      now: Date.now(),
      /** the star under the pointer, and where the pointer is (for the tooltip) */
      hover: null,
      /** a flight of the view (flyTo): from, to, how far out on the way, when it began, how long, and its resolve */
      flight: null,
      /** the pointer is on the chosen star's button; and the button lingers a moment after the pointer leaves the star */
      overAct: false,
      actLinger: false,
      /** no hover: a touch screen (the hint says to tap) */
      touch: window.matchMedia?.('(hover: none)').matches ?? false,
      pointer: { x: 0, y: 0 },
      YELLOW_LIGHT,
      SPACE_NEBULA,
      SPACE_ORBIT,
      BRAND_300,
      BRAND_400,
      /** the opening, 0 to 1: the heliopause shrinking, the neighbors flying in */
      opening: 0,
      MAP
    }
  },
  computed: {
    client() {
      return game.state
    },
    /** A jump under way with this map kept up through it (stores/ui.js), or null. */
    jumpMap() {
      return this.ui.jumpMap
    },
    /** The map is masked down to the jump's window (until the arrival opens it out again). */
    windowed() {
      return !!this.jumpMap && this.jumpMap.stage === 'window' && this.ui.jumpPhase !== 'arrive'
    },
    /** The jump's window: a comfortable size at the top left, clear of the ship and the words; a phone's is a band across the top. */
    windowRect() {
      if (this.width < 600) return { x: 12, y: 12, w: this.width - 24, h: Math.round(Math.min(230, this.height * 0.28)) }
      return { x: 20, y: 20, w: Math.round(Math.min(480, this.width * 0.36)), h: Math.round(Math.min(360, this.height * 0.42)) }
    },
    windowBox() {
      const w = this.windowRect
      return { left: w.x + 'px', top: w.y + 'px', width: w.w + 'px', height: w.h + 'px' }
    },
    /** Landing a jump, the map thins away at the end of its dive, onto the system under it. */
    landFade() {
      return this.jumpMap?.stage === 'land' ? Math.min(1, this.opening / 0.3) : null
    },
    /** The jump's line on screen, from where you left to where you're going. */
    jumpLine() {
      const jump = this.jumpMap
      if (!jump || jump.stage === 'land') return null
      const [x1, y1] = this.project(jump.from)
      const [x2, y2] = this.project(jump.to)
      return { x1, y1, x2, y2, r: (this.points.get(jump.to)?.r ?? 5) + 7 }
    },
    /** Ports by star, where known (libs/port-counts.js). */
    portCounts() {
      return usePortCounts(useChainStore().chainId)
    },
    /** The drawn stars someone has been to: the ones whose ports can be counted. */
    countable() {
      return this.drawn.filter((star) => star.visited || star.here).map((star) => star.cell)
    },
    scale() {
      return SPACING * this.camera.zoom
    },
    /** Whether the stars wear their names: not once the hexes are too small to read them. */
    labelled() {
      return this.scale >= 60
    },
    shipCell() {
      return this.player.ship?.cell ?? 0
    },
    range() {
      const ship = this.player.ship
      return ship ? Math.max(1, ship.range - ship.rangeLost) : 1
    },
    /** A hex the size of one cell, around (0, 0): a star's pointer area. */
    hexShape() {
      return hexPath(0, 0, HEX_R * this.scale)
    },
    /** A smaller hex inside it: the pink frame of a star under siege. */
    hexInner() {
      return hexPath(0, 0, HEX_R * this.scale * 0.8)
    },
    /** The chosen star's pointer: a small triangle above its hex's top corner. */
    pointerShape() {
      const top = HEX_R * this.scale + 5
      return `M0 ${-top}l-6 -9h12z`
    },
    /** Every decided cell on screen (star, black hole or empty) as one path of hexes. */
    gridPath() {
      void this.player.cellsVersion
      if (this.scale < GRID_FROM) return null
      const r = HEX_R * this.scale
      let d = ''
      for (const c of this.client.cells.values()) {
        if (c.state === STATE.UNDECIDED || c.state === undefined) continue
        const [x, y] = this.project(c.cell)
        if (x < -r || y < -r || x > this.width + r || y > this.height + r) continue
        d += hexPath(x, y, r)
      }
      return d || null
    },
    /** Your stars' hexes: the ones you own, or discovered while nobody owns them. */
    yoursPath() {
      void this.player.cellsVersion
      if (this.scale < GRID_FROM) return null
      const me = this.player.account
      const r = HEX_R * this.scale
      let d = ''
      for (const c of this.client.cells.values()) {
        if (c.state !== STATE.STAR) continue
        if (!(c.keeper === me || (!c.keeper && c.discoverer === me))) continue
        const [x, y] = this.project(c.cell)
        if (x < -r || y < -r || x > this.width + r || y > this.height + r) continue
        d += hexPath(x, y, r)
      }
      return d || null
    },
    /** The grid fades in as the cells grow big enough to read, and with the opening. */
    gridOpacity() {
      return Math.min(1, Math.max(0, (this.scale - GRID_FROM) / 16)) * (0.35 + 0.65 * this.opening)
    },
    /** Your jump range's cells as one path (at most a few dozen). */
    rangePath() {
      if (this.opening < 1) return null
      const cells = []
      const here = this.shipCell
      const near = new Set([here])
      let frontier = [here]
      for (let step = 0; step < this.range; step++) {
        const next = []
        for (const cell of frontier) for (const n of neighbors(cell)) if (!near.has(n)) (near.add(n), next.push(n))
        frontier = next
      }
      for (const cell of near) if (cell !== here) cells.push(cell)
      return cells
        .map((cell) => {
          const [x, y] = this.project(cell)
          return hexPath(x, y, HEX_R * this.scale)
        })
        .join('')
    },
    /** The heliopause's radius on screen: as big as the system showed it, shrinking to the star. */
    heliopauseRadius() {
      const star = this.points.get(this.shipCell)
      const end = star ? star.r + 7 : 10
      return end + (this.heliopauseStart - end) * (1 - easeOut(this.opening))
    },
    drawn() {
      void this.player.cellsVersion
      const seed = this.client.universe?.seed
      if (!seed) return []
      const out = []
      for (const c of this.client.cells.values()) {
        if (c.state !== STATE.STAR && c.state !== STATE.BLACK_HOLE) continue
        const traits = game.traitsOf(c.cell)
        const [x, y] = this.project(c.cell)
        if (x < -40 || y < -40 || x > this.width + 40 || y > this.height + 40) continue
        const steps = distance(this.shipCell, c.cell)
        out.push({
          cell: c.cell,
          x,
          y,
          r: (2.5 + traits.size * 5) * Math.min(1.6, Math.max(0.6, this.camera.zoom)),
          color: STAR_CLASSES[traits.spectral].mid,
          blackHole: c.state === STATE.BLACK_HOLE,
          visited: c.visited,
          pending: c.visited && !c.scanned,
          here: c.cell === this.shipCell,
          reachable: steps > 0 && steps <= this.range,
          besieged: this.player.besiegedCells.has(c.cell),
          owned: ownedDots(this.client.ownedAt?.get(c.cell) ?? 0, (2.5 + traits.size * 5) * Math.min(1.6, Math.max(0.6, this.camera.zoom))),
          name: this.nameOf(c.cell),
          ports: this.portCounts.get(c.cell)?.count ?? 0,
          // a long name shrunk or cut, so it doesn't run into its neighbors' (libs/fit-text.js)
          label: fitText(this.nameOf(c.cell), 11, Math.min(96, this.scale * 0.95))
        })
      }
      return out
    },
    /** Screen points of the drawn stars, by cell. */
    points() {
      return new Map(this.drawn.map((star) => [star.cell, star]))
    },
    /** The ship's star on screen (drawn or not), at its cell's center. */
    herePoint() {
      if (!this.client.universe) return null
      const [x, y] = this.project(this.shipCell)
      return { x, y }
    },
    /** As in the prototype: hovering your star fans out to every star in range; hovering (or choosing) one in range draws its line. */
    routeLines() {
      const from = this.herePoint
      if (!from || this.jumpMap) return []
      const reachable = this.drawn.filter((star) => star.reachable)
      let targets = []
      if (this.hover === this.shipCell) targets = reachable
      else {
        const one = reachable.find((star) => star.cell === this.hover) ?? reachable.find((star) => star.cell === this.chosen)
        if (one) targets = [one]
      }
      return targets.map((star) => ({ cell: star.cell, x1: from.x, y1: from.y, x2: star.x, y2: star.y }))
    },
    /** Black holes on screen joined to their partners (the partner may be off screen: the line runs off the edge). */
    partnerLinks() {
      const seed = this.client.universe?.seed
      if (!seed) return []
      const links = []
      for (const star of this.drawn) {
        if (!star.blackHole) continue
        const partner = this.client.cells.get(star.cell)?.partner
        if (!partner || (this.points.has(partner) && partner < star.cell)) continue // each pair once
        const [x2, y2] = this.project(partner)
        links.push({ key: star.cell, a: star.cell, b: partner, mine: star.cell === this.shipCell || partner === this.shipCell, x1: star.x, y1: star.y, x2, y2 })
      }
      return links
    },

    partnerHere() {
      return this.client.cells.get(this.shipCell)?.partner ?? null
    },
    /** The hovered star's name and where it stands. */
    tip() {
      // A mouse thing: on touch the tapped star's card names it, and there's no pointer to sit beside.
      if (this.touch || this.hover === null || this.drag?.moved || this.jumpMap) return null
      // (the chosen star's card and button already say it)
      if (this.hover === this.chosen) return null
      const c = this.client.cells.get(this.hover)
      if (!c) return null
      const steps = distance(this.shipCell, this.hover)
      const inRange = steps > 0 && steps <= this.range
      let note
      if (this.hover === this.shipCell) note = 'you are here'
      else if (c.state === STATE.BLACK_HOLE)
        note = this.isPartnerOf(this.hover) ? 'the far side of this black hole' : inRange ? 'black hole · in range' : 'black hole'
      else if (c.visited) note = inRange ? 'visited · in range' : 'visited'
      const ports = this.portCounts.get(this.hover)?.count
      if (ports != null && c.state === STATE.STAR && (c.visited || this.hover === this.shipCell)) note += ports ? ` · ${ports} ${ports === 1 ? 'port' : 'ports'}` : ' · no ports'
      else note = inRange ? 'unsurveyed · in range' : 'unsurveyed'
      const me = this.player.account
      if (c.state === STATE.STAR && (c.keeper === me || (!c.keeper && c.discoverer === me))) note += c.keeper === me ? ' · your star' : ' · yours to name'
      const mine = this.client.ownedAt?.get(this.hover) ?? 0
      if (mine) note += ` · ${mine} of your planets`.replace('1 of your planets', 'your planet')
      // Beside the pointer, flipped near the edges.
      const x = this.pointer.x + 16 + 200 > this.width ? this.pointer.x - 216 : this.pointer.x + 16
      const y = this.pointer.y + 16 + 60 > this.height ? this.pointer.y - 76 : this.pointer.y + 16
      return { name: this.nameOf(this.hover), note, x, y }
    },
    /** The chosen star is the black hole the ship is at, or its partner: offer to go through. */
    isPartnerHere() {
      if (this.chosen === null) return false
      const here = this.client.cells.get(this.shipCell)
      return here?.state === STATE.BLACK_HOLE && (this.chosen === here.partner || this.chosen === this.shipCell)
    },

    hereName() {
      return this.nameOf(this.shipCell)
    },
    chosenCell() {
      void this.player.cellsVersion
      return this.chosen === null ? null : (this.client.cells.get(this.chosen) ?? null)
    },
    chosenName() {
      return this.nameOf(this.chosen)
    },
    /** The chosen star's port count, where known. */
    chosenPorts() {
      if (this.chosen === null || this.chosenCell?.state !== STATE.STAR) return null
      return this.portCounts.get(this.chosen)?.count ?? null
    },
    chosenKind() {
      if (this.chosenCell?.state === STATE.BLACK_HOLE) return 'Black hole'
      return this.chosen === 0 ? 'Home star' : 'Star'
    },
    /** The chosen star's card colors, as CSS variables (see .card). */
    chosenTheme() {
      if (this.chosen === null) return null
      const theme = this.chosenCell?.state === STATE.BLACK_HOLE ? CARD_THEMES.blackHole : CARD_THEMES['star-' + game.traitsOf(this.chosen).spectral]
      if (!theme) return null
      return { '--card-base': theme.base, '--card-mid': theme.mid, '--card-deep': theme.deep, '--card-stroke': theme.stroke }
    },
    distanceAway() {
      return distance(this.shipCell, this.chosen)
    },
    /** The chosen star's one move and where its button stands, or null when it's down. */
    acts() {
      if (this.chosen === null || this.opening < 1 || this.flight || this.drag?.moved || this.pinch || this.jumpMap) return []
      if (!this.touch && this.hover !== this.chosen && !this.overAct && !this.actLinger) return []
      const star = this.points.get(this.chosen)
      if (!star) return []
      const acts = []
      const enter = () => ({ icon: 'traverse', word: this.waiting ? 'Traversing…' : 'Traverse', note: 'to ' + this.nameOf(this.partnerHere), main: true, run: () => this.enterBlackHole() })
      if (this.chosen === this.shipCell) {
        // (at a black hole: in, or through)
        acts.push({ icon: 'planet', word: 'Explore', note: this.hereName, main: !this.partnerHere, run: () => this.back() })
        if (this.partnerHere) acts.push(enter())
      } else if (this.isPartnerHere)
        // (from its far side: the view flies back to your ship first, then the passage starts)
        acts.push({ ...enter(), note: 'from ' + this.hereName, run: () => this.enterFromFarSide() })
      else if (this.canJump)
        acts.push({
          icon: 'jump',
          word: this.waiting ? 'Jumping…' : 'Jump',
          note: `${this.chosenName} · ${this.distanceAway} ${this.distanceAway === 1 ? 'step' : 'steps'}`,
          main: true,
          run: () => this.jump()
        })
      else acts.push({ icon: 'jump', word: 'Jump', note: 'out of range', run: null })
      const move = acts.at(-1)
      if (this.failed && move.icon !== 'planet') Object.assign(move, { note: "didn't go through", pink: true })
      // beside the hex's right edge (its left, near the screen's edge), stacked about its middle
      const reach = this.scale > 30 ? this.scale / 2 + 6 : star.r + 14
      const west = star.x + reach + 190 > this.width
      return acts.map((act, i) => ({ ...act, x: west ? star.x - reach : star.x + reach, y: star.y + (i - (acts.length - 1) / 2) * 46, west }))
    },
    canJump() {
      return this.distanceAway > 0 && this.distanceAway <= this.range
    },
    /** The pilot's scan in progress: "Scanning Lulin-851… 23 s", or null. */
    scanningNow() {
      const scan = this.player.scan
      if (!scan) return null
      const where = this.nameOf(scan.cell)
      if (scan.status === 'due') return `Recording the scan of ${where}…`
      const seconds = Math.max(0, Math.ceil((scan.readyAt - this.now) / 1000))
      return seconds > 0 ? `Scanning ${where}… ${seconds} s` : `Scanning ${where}…`
    },
    besieged() {
      return this.player.besiegedCells.has(this.chosen)
    },
    discovererName() {
      const who = this.chosenCell.discoverer
      if (who === this.player.account) return 'you'
      return game.callsignOf(who) ?? who.slice(0, 6) + '…' + who.slice(-4)
    },
    scanWords() {
      const c = this.chosenCell
      if (!c || !c.visited || c.scanned) return null
      if (!this.preview) return 'Long-range scan in progress…'
      if (!this.preview.stars && !this.preview.holes)
        return "Long-range scan: nothing new nearby. It's recorded with your next move."
      const holes = this.preview.holes ? ` and ${this.preview.holes} black hole${this.preview.holes === 1 ? '' : 's'}` : ''
      return `Long-range scan: ${this.preview.stars} new ${this.preview.stars === 1 ? 'star' : 'stars'}${holes} found. It's recorded with your next move.`
    }
  },
  watch: {
    // The button stays a moment after the pointer leaves the star, so it can be reached.
    hover(cell) {
      clearTimeout(this.lingerTimer)
      if (cell === this.chosen) this.actLinger = false
      else if (this.chosen !== null) {
        this.actLinger = true
        this.lingerTimer = setTimeout(() => (this.actLinger = false), 450)
      }
    },
    // the plate's ship (or Space): to your star
    'ui.galaxyFindShip'() {
      this.centerOnShip()
      this.choose(this.shipCell)
    },
    // Count the ports of the visited stars on screen (read a few at a time, then remembered).
    countable: {
      handler(cells) {
        wantPortCounts(cells)
      },
      immediate: true
    }
  },
  created() {
    // Pointers down on the map (id → position). Not reactive.
    this.pointers = new Map()
  },
  mounted() {
    this.onResize = () => {
      this.width = window.innerWidth
      this.height = window.innerHeight
    }
    window.addEventListener('resize', this.onResize)
    this.seconds = setInterval(() => (this.now = Date.now()), 1000)
    this.centerOnShip()
    game.loadAround(this.shipCell)
    // and Sol's, always: home, however far you've come (Koda: far from Earth, lost)
    game.loadAround(0)
    // (and what the screen shows, once the opening has pulled out)
    this.viewTimer = setTimeout(() => this.loadView(), 2000)
    // The opening carries on the system view's zoom: the heliopause starts as big as the system drew
    // it, where it drew it (the world sits a little above the screen's center), and shrinks into the
    // star while the camera pulls out from FLY_IN times closer to the zoom that frames your range.
    const ui = useUIStore()
    this.heliopauseStart = (HELIOPAUSE_RADIUS * ui.groupPixels) / ui.viewport.scale
    this.startShift = WORLD_OFFSET_Y * ui.groupPixels
    this.zoomEnd = this.framingZoom()
    this.camera.zoom = Math.min(MAX_ZOOM * 2, this.zoomEnd * FLY_IN)
    this.zoomStart = this.camera.zoom
    this.openedAt = performance.now()
    this.orbit = { angle: -Math.PI / 2 - 0.3, speed: (2 * Math.PI) / ORBIT_SECONDS }
    this.stopFrames = onFrame(this.onFrame, FRAME_ORDER.render)
    if (this.shipIn3d) {
      import('@/three/lone-ship.js').then(({ createLoneShip }) => {
        if (this.$refs.shipCanvas) this.ship3d = createLoneShip(this.$refs.shipCanvas, { fitted: useStarMapStore().systemObjects?.['ship:' + this.player.ship?.id]?.fitted ?? null }, { look: useConfigStore().shipLook })
      })
    }
  },
  unmounted() {
    this.ship3d?.dispose()
    window.removeEventListener('resize', this.onResize)
    clearTimeout(this.timer)
    clearTimeout(this.lingerTimer)
    clearTimeout(this.viewTimer)
    clearInterval(this.seconds)
    this.stopFrames?.()
    useUIStore().galaxyPan = { x: 0, y: 0 }
  },
  methods: {
    ...mapActions(useUIStore, ['exitNeighborView', 'zoomInToSystem', 'wheelInToSystem']),
    ...mapActions(useGameStateStore, ['moveToSystem', 'traverseBlackHole']),
    nameOf(cell) {
      if (cell === null) return ''
      void this.player.cellsVersion
      return game.starName(cell)
    },
    project(cell) {
      const [x, y] = position(cell)
      // (During the opening, the view drifts from where the system showed its star to the center.)
      const shift = (this.startShift ?? 0) * (1 - easeOut(this.opening))
      return [this.width / 2 + (x - this.camera.x) * this.scale, this.height / 2 + shift + (y - this.camera.y) * this.scale * FLAT]
    },
    /** The zoom at which your jump range, and a ring beyond it, fills a good part of the screen. */
    framingZoom() {
      const rings = this.range + 1.5
      // (a phone's narrow screen gets more of its width)
      const across = this.width < 600 ? 0.47 : 0.36
      const fit = Math.min((0.36 * this.height) / (rings * SPACING * (ROOT3 / 2)), (across * this.width) / (rings * SPACING))
      return Math.min(MAX_ZOOM, Math.max(0.6, fit))
    },
    /**
     * Each frame: the opening's progress and zoom, the ship's place on its orbit, and the background's
     * parallax. The ship is placed by writing its transform, so Vue doesn't re-render for it.
     */
    onFrame(now) {
      const jump = this.ui.jumpMap
      if (jump) this.jumpFrame(jump, now)
      else this.jumpRun = null
      if (this.flight) this.flyFrame(now)
      if (this.opening < 1 && !jump) {
        this.opening = Math.min(1, (now - this.openedAt) / ENTER_MS)
        const t = easeOut(this.opening)
        this.camera.zoom = this.zoomStart * Math.pow(this.zoomEnd / this.zoomStart, t)
      }
      const seconds = this.lastFrame ? Math.min(0.1, (now - this.lastFrame) / 1000) : 0
      this.lastFrame = now
      // (racing round while the move waits for the wallet; calm again once it has arrived)
      const arrived = jump && (this.ui.jumpPhase === 'arrive' || jump.stage === 'land')
      const target = (2 * Math.PI) / (this.waiting && !arrived ? RACING_SECONDS : ORBIT_SECONDS)
      this.orbit.speed += (target - this.orbit.speed) * Math.min(1, seconds * 2.5)
      this.orbit.angle += this.orbit.speed * seconds
      // Where the ship is: on its jump's line, or circling your star.
      let ship = jump && jump.stage !== 'land' ? this.jumpShip(jump, now, seconds) : null
      const center = this.herePoint
      const star = this.points.get(this.shipCell)
      if (!ship && center && star) {
        const reveal = easeOut(this.opening)
        const radius = (star.r + ORBIT_GAP) * reveal
        ship = {
          x: center.x + radius * Math.cos(this.orbit.angle),
          y: center.y + radius * Math.sin(this.orbit.angle),
          // Nose along the orbit (the art points up; angles grow clockwise on screen).
          heading: (this.orbit.angle * 180) / Math.PI + 180,
          reveal,
          light: { x: center.x, y: center.y, color: star.blackHole ? undefined : star.color },
          burning: this.waiting
        }
      }
      if (ship) {
        const { x, y, heading, reveal } = ship
        if (this.shipIn3d) {
          this.ship3d?.draw({ width: this.width, height: this.height, x, y, heading, length: reveal > 0.05 ? SHIP_3D_PX * reveal : 0, star: ship.light, burning: ship.burning, now })
        } else {
          writeAttribute(this.$refs.ship, 'display', reveal > 0.05 ? 'inline' : 'none')
          writeAttribute(this.$refs.ship, 'transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${heading.toFixed(1)}) scale(${reveal.toFixed(3)})`)
        }
      }
      // The starfield pans with the map, a share of its movement, as it does under the system.
      const [hx, hy] = position(this.shipCell)
      const unit = useUIStore().screenSize.height / useUIStore().viewport.resolution || 1
      const k = (BACKGROUND_SHARE * BACKGROUND_PARALLAX * this.scale) / unit
      const pan = useUIStore().galaxyPan
      // (The system's camera is the world's offset; this camera is a position: hence the sign.)
      const px = Math.round((hx - this.camera.x) * k)
      const py = Math.round((hy - this.camera.y) * k)
      if (pan.x !== px || pan.y !== py) useUIStore().galaxyPan = { x: px, y: py }
    },
    /**
     * The view through a jump (stores/ui.js jumpMap). Masked to its window, it frames the jump's line
     * there; on the arrival it opens out over the star you've come to, from above; landing, it dives
     * into that star: the map's opening run backwards, the heliopause growing out to where the system
     * view takes over (ui.jumpLanded).
     */
    jumpFrame(jump, now) {
      const ui = this.ui
      let run = this.jumpRun
      if (!run) {
        // the jump begins: whatever the view was doing stops
        this.opening = 1
        this.flight?.resolve(false)
        this.flight = this.drag = this.pinch = null
        this.hover = null
        this.pointers.clear()
        game.loadAround(jump.to)
        const [x0, y0] = position(jump.from)
        const [x1, y1] = position(jump.to)
        const box = this.windowRect
        // both ends inside the window, however far apart (a black hole's partner can be a long way off)
        const cells = Math.max(0.5, Math.hypot(x1 - x0, y1 - y0))
        const zoom = Math.min(MAX_ZOOM, this.framingZoom() * 1.8, (0.56 * Math.min(box.w, box.h)) / (cells * SPACING))
        const scale = SPACING * zoom
        run = this.jumpRun = {
          at: now,
          // (opened in the middle of a jump: no flight to the window, it's there)
          fresh: now - this.openedAt < 200 || !slidesWanted(),
          from: { ...this.camera },
          to: { x: (x0 + x1) / 2 - (box.x + box.w / 2 - this.width / 2) / scale, y: (y0 + y1) / 2 - (box.y + box.h / 2 - this.height / 2) / (scale * FLAT), zoom },
          ms: 0,
          p: 0
        }
      }
      // where it lands: the star you've come to (the one you left, if the jump stalled), from above
      const landing = () => {
        const [x, y] = position(ui.jumpShipGone ? jump.from : jump.to)
        return { x, y, zoom: this.framingZoom() }
      }
      if (jump.stage === 'land') {
        if (!run.landing) {
          run.landing = true
          Object.assign(this.camera, landing())
          this.mask(0)
          this.zoomEnd = this.camera.zoom
          this.zoomStart = Math.min(MAX_ZOOM * 2, this.zoomEnd * FLY_IN)
          this.heliopauseStart = (HELIOPAUSE_RADIUS * ui.groupPixels) / ui.neighborSwitchScale
          this.startShift = WORLD_OFFSET_Y * ui.groupPixels
        }
        this.opening = clamp01(1 - (Date.now() - jump.landAt) / JUMP_LAND_MS)
        this.camera.zoom = this.zoomStart * Math.pow(this.zoomEnd / this.zoomStart, easeOut(this.opening))
        return
      }
      let t
      if (ui.jumpPhase === 'arrive') {
        if (!run.arriveAt) Object.assign(run, { arriveAt: now, from: { ...this.camera }, to: landing(), pAt: run.p })
        t = easeInOut(clamp01((now - run.arriveAt - UNMASK_DELAY_MS) / UNMASK_MS))
      } else t = run.fresh ? 1 : easeInOut(clamp01((now - run.at) / JUMP_DEPART_MS))
      this.camera.x = run.from.x + (run.to.x - run.from.x) * t
      this.camera.y = run.from.y + (run.to.y - run.from.y) * t
      this.camera.zoom = run.from.zoom * Math.pow(run.to.zoom / run.from.zoom, t)
      this.mask(ui.jumpPhase === 'arrive' ? 1 - t : t)
    },
    /**
     * Masks the map down to the jump's window: `share` 0 is the whole screen, 1 the window. Set here,
     * frame by frame with the view (not a CSS transition), so the mask and what's under it can't part.
     */
    mask(share) {
      const box = this.windowRect
      const px = (value) => (value * share).toFixed(1) + 'px'
      const clip = share <= 0 ? '' : `inset(${px(box.y)} ${px(this.width - box.x - box.w)} ${px(this.height - box.y - box.h)} ${px(box.x)} round ${px(14)})`
      if (clip === this.clip) return
      this.clip = clip
      this.$el.style.clipPath = clip
    },
    /**
     * The Orbiter 8 on a jump's map: it spirals out of its orbit onto the line, eases part of the way
     * along and creeps (libs/jump-slide.js jumpMapProgress: the move takes as long as it takes), and
     * on the arrival finishes the line and takes up its orbit round the new star. A stalled jump stops
     * it where it is, and brings it back.
     */
    jumpShip(jump, now, seconds) {
      const run = this.jumpRun
      const ui = this.ui
      const [ax, ay] = this.project(jump.from)
      const [bx, by] = this.project(jump.to)
      let orbiting
      let around = jump.from
      let back = false
      if (ui.jumpPhase === 'arrive' && run.arriveAt) {
        back = ui.jumpShipGone
        const since = now - run.arriveAt
        run.p = run.pAt + ((back ? 0 : 1) - run.pAt) * easeInOut(clamp01(since / JUMP_FINISH_MS))
        orbiting = easeInOut(clamp01((since - (JUMP_FINISH_MS - JUMP_ORBIT_MS * 0.6)) / JUMP_ORBIT_MS))
        if (!back) around = jump.to
      } else {
        if (!ui.jumpStall) run.ms += seconds * 1000
        run.p = jumpMapProgress(run.ms)
        orbiting = 1 - easeInOut(clamp01((now - run.at) / JUMP_ORBIT_MS))
      }
      const lx = ax + (bx - ax) * run.p
      const ly = ay + (by - ay) * run.p
      const star = this.points.get(around)
      const radius = ((star?.r ?? 6) + ORBIT_GAP) * orbiting
      const along = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI + (back ? 270 : 90)
      const round = (this.orbit.angle * 180) / Math.PI + 180
      // (the nose turns the short way between the orbit and the line)
      const turn = ((((round - along) % 360) + 540) % 360) - 180
      const trail = this.$refs.trail
      if (trail) {
        writeAttribute(trail, 'x1', ax.toFixed(1))
        writeAttribute(trail, 'y1', ay.toFixed(1))
        writeAttribute(trail, 'x2', lx.toFixed(1))
        writeAttribute(trail, 'y2', ly.toFixed(1))
      }
      const [sx, sy] = around === jump.from ? [ax, ay] : [bx, by]
      return {
        x: lx + radius * Math.cos(this.orbit.angle),
        y: ly + radius * Math.sin(this.orbit.angle),
        heading: along + turn * orbiting,
        reveal: 1,
        light: { x: sx, y: sy, color: star && !star.blackHole ? star.color : undefined },
        burning: orbiting < 0.5
      }
    },
    /**
     * Flies the view to `cell` over `ms`, pulling out on the way when it's far (so where you were and
     * where you're going both show). Resolves true on arrival, false if a drag or pinch took over.
     */
    flyTo(cell, ms = 1400) {
      const [x, y] = position(cell)
      const from = { x: this.camera.x, y: this.camera.y, zoom: this.camera.zoom }
      const cells = Math.hypot(x - from.x, y - from.y)
      // out to where the whole way fits in about half the screen's width, never closer than now
      const outZoom = Math.min(from.zoom, Math.max(MIN_ZOOM, (0.5 * this.width) / Math.max(1, cells * SPACING)))
      return new Promise((resolve) => {
        this.flight?.resolve(false)
        this.flight = { from, to: { x, y }, outZoom, start: performance.now(), ms: cells < 3 ? ms * 0.6 : ms, resolve }
      })
    },
    flyFrame(now) {
      const f = this.flight
      const t = Math.min(1, (now - f.start) / f.ms)
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
      this.camera.x = f.from.x + (f.to.x - f.from.x) * e
      this.camera.y = f.from.y + (f.to.y - f.from.y) * e
      // the zoom dips out and back: geometric, so it reads as one smooth pull
      const dip = Math.sin(Math.PI * e)
      this.camera.zoom = f.from.zoom * Math.pow(f.outZoom / f.from.zoom, dip)
      if (t >= 1) {
        this.flight = null
        f.resolve(true)
      }
    },
    /** Enter, pressed on the black hole's far side: back to your ship, then through. */
    async enterFromFarSide() {
      if (this.waiting) return
      this.o8audio.playEffect('click')
      const there = await this.flyTo(this.shipCell)
      if (!there) return
      game.loadAround(this.shipCell)
      this.enterBlackHole(true)
    },
    /** Off a button: the buttons linger a moment, as off the star (so the gap between two can be crossed). */
    leaveAct() {
      this.overAct = false
      clearTimeout(this.lingerTimer)
      this.actLinger = true
      this.lingerTimer = setTimeout(() => (this.actLinger = false), 450)
    },
    centerOnShip() {
      const [x, y] = position(this.shipCell)
      this.camera.x = x
      this.camera.y = y
    },
    choose(cell) {
      if (this.waiting) return
      this.o8audio.playEffect('click')
      this.chosen = cell
      this.failed = false
      this.preview = null
      this.loadPreview()
    },
    /** A pending scan's outcome once its drand round is out (polling until then). */
    async loadPreview() {
      clearTimeout(this.timer)
      const c = this.chosenCell
      if (!c || !c.visited || c.scanned) return
      const wait = timeOf(c.scanRound) * 1000 - Date.now()
      if (wait > 0) {
        this.timer = setTimeout(() => this.loadPreview(), wait + 1500)
        return
      }
      const outcome = await game.previewScan(c.cell)?.catch(() => null)
      if (!outcome) {
        this.timer = setTimeout(() => this.loadPreview(), 3000)
        return
      }
      // Only what this scan charts for the first time.
      const fresh = neighbors(c.cell)
        .map((n, i) => [this.client.cells.get(n)?.state ?? STATE.UNDECIDED, outcome.states[i]])
        .filter(([before]) => before === STATE.UNDECIDED)
        .map(([, after]) => after)
      this.preview = {
        stars: fresh.filter((s) => s === STATE.STAR).length,
        holes: fresh.filter((s) => s === STATE.BLACK_HOLE).length
      }
    },
    /** Clicking a black hole's link: choose its far end (from here, the far side) and fly the view there. */
    followLink(link) {
      const target = link.a === this.shipCell ? link.b : link.b === this.shipCell ? link.a : link.b
      const [x, y] = position(target)
      this.camera.x = x
      this.camera.y = y
      game.loadAround(target)
      this.choose(target)
    },
    isPartnerOf(cell) {
      const here = this.client.cells.get(this.shipCell)
      return here?.state === STATE.BLACK_HOLE && here.partner === cell
    },
    /** Through the black hole to its partner, with the ship stretching into it (black-hole-entry.vue). */
    async enterBlackHole(quiet = false) {
      if (!quiet) this.o8audio.playEffect('click')
      this.waiting = true
      const through = await this.traverseBlackHole()
      this.waiting = false
      if (through) this.exitNeighborView()
      else this.failed = true
    },
    /** Waits for the wallet (or the session key); the jump animation starts once the move is sent. */
    async jump() {
      this.o8audio.playEffect('click')
      this.waiting = true
      const jumped = await this.moveToSystem(this.chosen)
      this.waiting = false
      if (jumped) this.exitNeighborView()
      else this.failed = true
    },
    back() {
      this.o8audio.playEffect('click')
      this.zoomInToSystem()
    },
    /** The galaxy's point (in cells) under a screen point, for the camera as it is. */
    worldAt(sx, sy) {
      return { x: this.camera.x + (sx - this.width / 2) / this.scale, y: this.camera.y + (sy - this.height / 2) / (this.scale * FLAT) }
    },
    /** Zooms to `zoom` keeping the galaxy point `world` under the screen point (sx, sy). */
    zoomTo(zoom, world, sx, sy) {
      this.opening = 1
      this.camera.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
      this.camera.x = world.x - (sx - this.width / 2) / this.scale
      this.camera.y = world.y - (sy - this.height / 2) / (this.scale * FLAT)
    },
    onDown(event) {
      if (event.target.closest('.card, .act, .title')) return
      this.opening = 1
      if (this.flight) {
        this.flight.resolve(false)
        this.flight = null
      }
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      this.startGesture()
      // Two fingers are never a tap: hold both pointers, so the pinch carries on past the stars.
      if (this.pinch) for (const id of this.pointers.keys()) this.$el.setPointerCapture?.(id)
    },
    /** One pointer drags; two pinch, the point between the fingers staying between them. */
    startGesture() {
      const points = [...this.pointers.values()]
      this.drag = this.pinch = null
      if (points.length === 1) {
        this.drag = { x: points[0].x, y: points[0].y, cx: this.camera.x, cy: this.camera.y, moved: false }
      } else if (points.length === 2) {
        const mid = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 }
        this.pinch = {
          distance: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) || 1,
          zoom: this.camera.zoom,
          world: this.worldAt(mid.x, mid.y)
        }
      }
    },
    onMove(event) {
      this.pointer = { x: event.clientX, y: event.clientY }
      if (!this.pointers.has(event.pointerId)) return
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (this.pinch) {
        const [a, b] = [...this.pointers.values()]
        const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1
        this.zoomTo((this.pinch.zoom * distance) / this.pinch.distance, this.pinch.world, (a.x + b.x) / 2, (a.y + b.y) / 2)
        return
      }
      if (!this.drag) return
      const dx = event.clientX - this.drag.x
      const dy = event.clientY - this.drag.y
      if (!this.drag.moved && Math.hypot(dx, dy) > 4) {
        this.drag.moved = true
        // A drag, not a tap: hold the pointer so the drag carries on outside the map.
        this.$el.setPointerCapture?.(event.pointerId)
      }
      this.camera.x = this.drag.cx - dx / this.scale
      this.camera.y = this.drag.cy - dy / (this.scale * FLAT)
    },
    onUp(event) {
      if (!this.pointers.delete(event.pointerId)) return
      const moved = this.drag?.moved || Boolean(this.pinch)
      if (this.pointers.size) {
        // A finger lifted mid-pinch: the other carries on as a drag.
        this.startGesture()
        if (this.drag) this.drag.moved = true
      } else {
        this.drag = this.pinch = null
      }
      if (moved && !this.pointers.size) this.loadView()
      // a tap on empty space lets the chosen star go
      else if (!moved && !this.pointers.size && !event.target.closest?.('.star, .link, .act, .card') && this.chosen !== null && !this.waiting) this.chosen = null
    },
    onWheel(event) {
      if (event.target.closest('.card')) return
      event.preventDefault()
      if (this.flight) {
        this.flight.resolve(false)
        this.flight = null
      }
      event.stopPropagation()
      const factor = event.deltaY > 0 ? 1 / 1.15 : 1.15
      // Zooming in past the closest view, at your star: back into the system (the way you came out).
      if (factor > 1 && this.camera.zoom >= MAX_ZOOM * 0.999 && distance(cellAt(this.camera.x, this.camera.y), this.shipCell) <= 1) {
        // (a change of map, not a flight: the system as the wheel left it, nearly all the way out)
        this.wheelInToSystem()
        return
      }
      // Like a map: the spot under the cursor stays put.
      this.zoomTo(this.camera.zoom * factor, this.worldAt(event.clientX, event.clientY), event.clientX, event.clientY)
      this.loadView()
    },
    /**
     * Reads the regions the screen shows that haven't been read, once the view settles: nearest the
     * middle first, at most VIEW_REGIONS a time (each is a couple of reads), so a wide view fills in
     * over a few looks. (Koda, 2026-12-23: only the regions round where you'd been were ever read; zoomed
     * out far from Sol, the map was one hexagon of stars.)
     */
    loadView() {
      clearTimeout(this.viewTimer)
      this.viewTimer = setTimeout(() => this.loadViewNow(), 350)
    },
    async loadViewNow() {
      if (this.loadingView) {
        this.viewAgain = true
        return
      }
      this.loadingView = true
      try {
        const corner = this.worldAt(0, 0)
        const far = this.worldAt(this.width, this.height)
        const middle = cellAt(this.camera.x, this.camera.y)
        const read = [...(this.client.loadedCenters ?? [])]
        const wanted = []
        const covered = (cell) => [...read, ...wanted].some((c) => distance(c, cell) <= REGION_RADIUS - 1)
        const candidates = []
        for (let y = corner.y - REGION_STEP; y <= far.y + REGION_STEP; y += REGION_STEP)
          for (let x = corner.x - REGION_STEP; x <= far.x + REGION_STEP; x += REGION_STEP) candidates.push(cellAt(x, y))
        candidates.sort((a, b) => distance(a, middle) - distance(b, middle))
        for (const cell of candidates) {
          if (wanted.length >= VIEW_REGIONS) break
          if (!covered(cell)) wanted.push(cell)
        }
        for (const cell of wanted) await game.loadAround(cell)
      } catch {
        // (a failed read: the next look tries again)
      } finally {
        this.loadingView = false
        if (this.viewAgain) {
          this.viewAgain = false
          this.loadView()
        }
      }
    }
  }
}
</script>

<style scoped>
/* The HUD's places (components/hud): the chosen star's card where a selection's card is held, at the
   bottom left, and the map's buttons at the bottom right where the dock is; the pilot's plate stays
   at the top left. A portrait phone keeps the card over the buttons, under the pilot's strip. */
@media (orientation: landscape) {
  .galaxy-map .card {
    left: calc(16px + env(safe-area-inset-left));
    bottom: calc(16px + env(safe-area-inset-bottom));
    transform: none;
    width: min(92vw, 24em);
  }
  .galaxy-map .controls {
    left: auto;
    right: calc(16px + env(safe-area-inset-right));
    bottom: calc(24px + env(safe-area-inset-bottom));
  }
}
@media (orientation: portrait) {
  .galaxy-map .title {
    top: calc(74px + env(safe-area-inset-top));
    padding: 0 12px;
  }
  .galaxy-map .title h2 {
    font-size: 1.25em;
  }
}
.galaxy-map {
  position: fixed;
  inset: 0;
  z-index: 50;
  overflow: hidden;
  /* no background of its own: the system view's starfield (background-canvas.vue) is the map's too */
  color: #e6dcf5;
  font-family: Ubuntu, sans-serif;
  touch-action: none;
  user-select: none;
}
.map {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.star {
  cursor: pointer;
}
.ports rect {
  fill: #12052ae6;
  stroke: #c3b3da88;
  stroke-width: 0.8;
}
.ports circle,
.ports path {
  fill: none;
  stroke: #e6dcf5;
  stroke-width: 1;
}
.ports text {
  fill: #e6dcf5;
  font-size: 11px;
  dominant-baseline: middle;
  pointer-events: none;
}
/* A jump under way (stores/ui.js jumpMap): the map is masked down to a window (the clip is set on the
   element, frame by frame: mask() in the script), with a dark back so the streaks don't show through; on arrival it opens out again, once
   the big ship has flown off (the delay; UNMASK_DELAY_MS and UNMASK_MS in the script). */
.galaxy-map {
  background-color: #0d052000;
  transition: background-color 0.8s ease;
}
.galaxy-map.windowed {
  background-color: #0d0520;
}
.galaxy-map.jumping {
  pointer-events: none;
}
.galaxy-map.jumping:not(.windowed) {
  transition-delay: 0.35s;
}
.galaxy-map.jumping .title,
.galaxy-map.jumping .card {
  opacity: 0;
  transition: opacity 0.25s ease;
}
.jump-window {
  position: absolute;
  box-sizing: border-box;
  border: 1px solid #c3b3da77;
  border-radius: 14px;
  box-shadow:
    inset 0 0 0 1px #ffffff12,
    inset 0 0 46px #7b4fd82e;
  opacity: 0;
  transition: opacity 0.4s ease;
  pointer-events: none;
}
.jump-window.open {
  opacity: 1;
  transition-delay: 0.45s;
}
.jump-window .route {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 9px;
  margin: 0;
  text-align: center;
  font-size: 0.82em;
  letter-spacing: 0.05em;
  color: #e6dcf5;
  text-shadow: 0 1px 3px #0d0520;
}
.jump-window .route b {
  font-weight: 500;
}
.jump-window .route span {
  margin: 0 0.6em;
  color: #ebff99;
}
@media (prefers-reduced-motion: reduce) {
  .galaxy-map,
  .jump-window {
    transition: none;
  }
}
/* (a black hole's passage from the map, before the map had a window: kept for a jump with nowhere known to go) */
.galaxy-map.departing {
  pointer-events: none;
  animation: depart 1s cubic-bezier(0.55, 0, 1, 0.45) forwards;
}
@keyframes depart {
  to {
    transform: translateX(-115%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .galaxy-map.departing {
    animation: none;
    opacity: 0;
  }
}
.name {
  fill: #e6dcf5aa;
  font-size: 11px;
  text-anchor: middle;
  pointer-events: none;
}
/* A long star name doesn't stretch the button off a phone */
.card-pill.back {
  max-width: 15em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.selected .name {
  fill: #ffffff;
}
.selected .reach,
.selected .scanning {
  stroke: #ffffff;
}
.scanning {
  fill: none;
  stroke: var(--o8-yellow-light);
  stroke-width: 1.5;
  stroke-dasharray: 4 4;
}
.besieged {
  fill: none;
  stroke: var(--o8-pink-light);
  stroke-width: 2;
  stroke-dasharray: 3 3;
}
.link {
  cursor: pointer;
}
.ship {
  pointer-events: none;
}
.title {
  position: absolute;
  top: 24px;
  left: 0;
  right: 0;
  text-align: center;
  pointer-events: none;
}
.title h2 {
  margin: 0;
  font-weight: 400;
  font-size: 1.5em;
  color: #ffffff88;
}
.title p {
  margin: 0.3em 0 0;
  font-size: 0.85em;
  color: #c3b3da;
}
.title .scanning-now {
  color: var(--o8-yellow-light);
}
/* In the chosen star's card colors (libs/card-theme.js), as the game's cards: its spectral class,
   or a black hole's amber; purple until set. */
.card {
  position: absolute;
  left: 50%;
  bottom: 96px;
  transform: translateX(-50%);
  width: min(92vw, 24em);
  box-sizing: border-box;
  padding: 3px;
  border-radius: 40px / 9px;
  background: linear-gradient(
    135deg,
    var(--card-mid, #5c1aae) 0%,
    var(--card-deep, #280b4b) 10%,
    var(--card-mid, #5c1aae) 50%,
    var(--card-deep, #280b4b) 90%,
    var(--card-mid, #5c1aae) 100%
  );
  box-shadow: 0 1.2em 3em #0009;
  text-align: left;
}
/* A star's card (row I1): a thin quiet frame, the star's color on its corners and its title pill. */
.card.tinted {
  padding: 2px;
  background: #5a4c8c;
}
.card.tinted .inside {
  border-color: transparent;
}
.card.tinted .pill {
  border-color: var(--card-base);
  background: var(--card-base);
  color: #1b1531;
  font-weight: bold;
  text-shadow: none;
}
.card .corner {
  display: none;
}
.card.tinted .corner {
  display: block;
  position: absolute;
  width: 2.6em;
  height: 1.7em;
  border: 0 solid var(--card-base);
  pointer-events: none;
  z-index: 1;
}
.card.tinted .corner.tl {
  top: 0;
  left: 0;
  border-top-width: 4px;
  border-left-width: 4px;
  border-top-left-radius: 40px 9px;
}
.card.tinted .corner.tr {
  top: 0;
  right: 0;
  border-top-width: 4px;
  border-right-width: 4px;
  border-top-right-radius: 40px 9px;
}
.card.tinted .corner.bl {
  bottom: 0;
  left: 0;
  border-bottom-width: 4px;
  border-left-width: 4px;
  border-bottom-left-radius: 40px 9px;
}
.card.tinted .corner.br {
  bottom: 0;
  right: 0;
  border-bottom-width: 4px;
  border-right-width: 4px;
  border-bottom-right-radius: 40px 9px;
}
.card .card-pill:not(.accent) {
  border-color: var(--card-stroke, #5b1aaa);
  background: linear-gradient(135deg, var(--card-mid, #5c1aae) 0%, var(--card-deep, #280b4b) 50%, var(--card-mid, #5c1aae) 100%);
}
.card .inside {
  padding: 0.5em 1.2em 1em;
  border: 1px solid var(--card-stroke, #5b1aaa);
  border-radius: 38px / 8px;
  background: #1d1926e6;
}
.card .pill {
  margin: 0 -0.6em 0.3em;
  padding: 0.25em 1em;
  border: 1px solid var(--card-stroke, #5b1aaa);
  border-radius: 40px / 12px;
  background: linear-gradient(
    135deg,
    var(--card-mid, #5c1aae) 0%,
    var(--card-deep, #280b4b) 10%,
    var(--card-mid, #5c1aae) 50%,
    var(--card-deep, #280b4b) 90%,
    var(--card-mid, #5c1aae) 100%
  );
  color: #ffffff;
  font-size: 1.05em;
  font-weight: normal;
  text-align: center;
  text-shadow: 0 1px 3px #000a;
}
.card p {
  margin: 0.3em 0;
}
.sub {
  color: #c3b3da;
  font-size: 0.85em;
}
.scan {
  color: var(--o8-yellow-light);
  font-size: 0.9em;
}
.alert {
  color: var(--o8-pink-light);
  font-size: 0.9em;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5em;
  align-items: center;
  margin-top: 0.4em;
}
/* the chosen star's move: the ring menu's action row (hud/ring-menu.vue), beside its hex */
.act {
  --c: #8b5cf6;
  position: absolute;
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
  color: inherit;
  font: inherit;
  white-space: nowrap;
  text-align: left;
  cursor: pointer;
  transform: translate(0, -50%);
  animation: act-in 0.14s ease-out;
}
@keyframes act-in {
  from {
    opacity: 0;
  }
}
.act.west {
  flex-direction: row-reverse;
  padding: 0 4px 0 12px;
  text-align: right;
  transform: translate(-100%, -50%);
}
.act:hover:not(:disabled) {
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
.act .note {
  display: block;
  color: #c3b3da;
  font-size: 11px;
  line-height: 13px;
}
.act .note.pink {
  color: var(--o8-pink-light, #ff6fb0);
}
.act.dim {
  cursor: default;
}
.act.dim .gem,
.act.dim .word {
  opacity: 0.45;
}
.tip {
  position: absolute;
  pointer-events: none;
  display: grid;
  gap: 0.15em;
  padding: 0.45em 0.7em;
  min-width: 9em;
  background: #12052af0;
  border: 1px solid #c3b3da44;
  border-radius: 8px;
  font-size: 13px;
}
.tip b {
  font-weight: 500;
  color: #ffffff;
}
.tip i {
  font-style: normal;
  color: #c3b3daaa;
  font-size: 0.9em;
}
</style>
