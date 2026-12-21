<template>
  <!-- Going through a black hole (D17): the Orbiter 8 flies at the hole, its nose stretches in ahead of
       its tail, then the tail catches up and the hole swallows it; the ring flashes. Played once the
       move is sent (stores/gamestate.js traverseBlackHole), over everything; the jump animation runs
       under it and carries on to the far side. -->
  <div v-if="at" class="entry" :style="{ opacity: fade }">
    <svg viewBox="-300 -300 600 600" preserveAspectRatio="xMidYMid meet">
      <defs>
        <radialGradient id="entryGlow">
          <stop offset="0%" :stop-color="MAP.partnerLink" stop-opacity="0.55" />
          <stop offset="100%" :stop-color="MAP.partnerLink" stop-opacity="0" />
        </radialGradient>
      </defs>
      <circle r="150" fill="url(#entryGlow)" :opacity="0.5 + flash * 0.5" />
      <circle r="62" fill="none" :stroke="MAP.charted" stroke-width="3" :opacity="0.6 + flash * 0.4" />
      <circle :r="62 + flash * 60" fill="none" :stroke="MAP.charted" stroke-width="2" :opacity="flash * 0.7" />
      <portal :radius="44" />
      <!-- The ship, nose up (the art's), stretched along its length from the tail -->
      <g v-if="!shipIn3d && ship.k > 0.01" :transform="`translate(0 ${ship.tail}) scale(1 ${ship.k}) translate(0 ${-LENGTH / 2})`">
        <g :transform="`scale(${ART_SCALE})`"><ship :should-show-engines="true" /></g>
      </g>
      <!-- The hole's dark disk again, over the part of the ship already inside -->
      <g v-if="!shipIn3d" :opacity="ship.inside"><portal :radius="44" :animate="false" /></g>
    </svg>
    <!-- (3D trial) the ship as its model, corkscrewing in; then the dark disk over it, in a layer of its own -->
    <template v-if="shipIn3d">
      <canvas ref="shipCanvas" />
      <svg viewBox="-300 -300 600 600" preserveAspectRatio="xMidYMid meet">
        <g :opacity="ship.inside"><portal :radius="44" :animate="false" /></g>
      </svg>
    </template>
  </div>
</template>

<script>
import { useConfigStore } from '@/stores/config'
import { mapState } from 'pinia'
import { useUIStore } from '@/stores/ui'
import { MAP } from '@/libs/palette'
import { BLACK_HOLE_ENTRY_MS } from '@/constants'
import Ship from '@/components/star-map/sprites/ship.svg'
import Portal from '@/components/star-map/sprites/portal.svg.vue'
import { THREE_MODE } from '@/libs/three-mode'

/** The ship's art is 11.5 units long (sprites/ship.svg.vue); drawn this many times larger. */
const ART_SCALE = 7
const LENGTH = 11.5 * ART_SCALE
/** Where the ship's tail sits when it stops to enter, below the hole's center. */
const TAIL = 170 + LENGTH / 2
/** (3D trial) the model is placed by a point this share of its length ahead of its tail (three/bodies/ship.js AHEAD), and turns this many times on the way in. */
const TAIL_BEHIND = 1 - 2300 / 3547
const SPINS = 3

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
const clamp01 = (t) => Math.max(0, Math.min(1, t))

export default {
  name: 'BlackHoleEntry',
  components: { Ship, Portal },
  data() {
    return { MAP, ART_SCALE, LENGTH, t: 0, shipIn3d: THREE_MODE }
  },
  computed: {
    ...mapState(useUIStore, { at: 'blackHoleEntry' }),
    /** The tail's y and the stretch: approach, nose in, tail catches up. */
    ship() {
      const t = this.t
      if (t < 0.28) {
        // approach: the whole ship flies up to where it stops
        const p = ease(t / 0.28)
        return { tail: TAIL + 140 * (1 - p), k: 1, inside: 0 }
      }
      if (t < 0.64) {
        // the nose stretches into the hole; the tail holds back
        const p = ease((t - 0.28) / 0.36)
        const nose = TAIL - LENGTH + (0 - (TAIL - LENGTH)) * p
        return { tail: TAIL, k: (TAIL - nose) / LENGTH, inside: p * 0.3 }
      }
      // the tail catches up, and the hole takes it all
      const p = ease(clamp01((t - 0.64) / 0.24))
      const tail = TAIL * (1 - p)
      return { tail, k: tail / LENGTH, inside: 0.3 + p * 0.7 }
    },
    /** The ring's flash as the ship disappears. */
    flash() {
      return this.t < 0.84 ? 0 : Math.sin(Math.PI * clamp01((this.t - 0.84) / 0.16))
    },
    fade() {
      return this.t < 0.08 ? this.t / 0.08 : this.t > 0.92 ? (1 - this.t) / 0.08 : 1
    }
  },
  watch: {
    at: {
      immediate: true,
      handler(at) {
        cancelAnimationFrame(this.frame)
        if (!at) return
        const step = () => {
          this.t = clamp01((Date.now() - at) / BLACK_HOLE_ENTRY_MS)
          if (this.shipIn3d) this.drawShip()
          if (this.t < 1) this.frame = requestAnimationFrame(step)
          else useUIStore().blackHoleEntry = null
        }
        step()
      }
    }
  },
  mounted() {
    if (this.shipIn3d) {
      import('@/three/lone-ship.js').then(({ createLoneShip }) => {
        if (!this.gone) this.ship3d = createLoneShip(document.createElement('canvas'), undefined, { look: useConfigStore().shipLook })
      })
    }
  },
  unmounted() {
    this.gone = true
    cancelAnimationFrame(this.frame)
    this.ship3d?.dispose()
  },
  methods: {
    /**
     * (3D trial) The model in the SVG ship's place: nose up at the hole, stretched from its tail, and
     * turning about its length faster and faster as it's drawn in. Drawn off screen and copied to
     * the canvas (the lone ship owns its own canvas, made before this one exists).
     */
    drawShip() {
      const canvas = this.$refs.shipCanvas
      if (!canvas || !this.ship3d) return
      const width = window.innerWidth
      const height = window.innerHeight
      const dpr = window.devicePixelRatio || 1
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr)
        canvas.height = Math.round(height * dpr)
      }
      const pen = canvas.getContext('2d')
      pen.clearRect(0, 0, canvas.width, canvas.height)
      const { tail, k } = this.ship
      if (k <= 0.01) return
      // the SVG's 600-unit square, fitted in the middle of the screen
      const unit = Math.min(width, height) / 600
      const length = LENGTH * unit
      this.ship3d.draw({
        width,
        height,
        x: width / 2,
        // (the model's tail is TAIL_BEHIND of its length behind the point it's placed by)
        y: height / 2 + (tail - LENGTH * k * TAIL_BEHIND) * unit,
        heading: 0,
        length,
        stretch: { along: k, across: 1 },
        spin: SPINS * 2 * Math.PI * this.t * this.t,
        star: { x: width / 2 + width, y: height / 2 - width, color: MAP.charted },
        burning: true,
        now: performance.now()
      })
      pen.drawImage(this.ship3d.canvas, 0, 0, canvas.width, canvas.height)
    }
  }
}
</script>

<style scoped>
.entry {
  position: fixed;
  inset: 0;
  z-index: 60;
  pointer-events: none;
  background: radial-gradient(ellipse at center, #1c0838ee 0%, #0b0218f5 70%);
}
svg,
canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
</style>
