<template>
  <g>
    <!-- The background and star streaks are drawn on canvas (background-canvas.vue). -->
    <!-- (3D trial: the ship is its model, on a canvas over this layer; see mounted) -->
    <g v-if="!shipIn3d" :transform="`translate(0 -100) rotate(${headingDegrees}) translate(${shipSlideX} 0)`">
      <!-- (through a black hole the ship has echoes of itself behind it: libs/hole-passage.js) -->
      <g v-for="(layer, index) in shipLayers" :key="index" :transform="layer.transform" :opacity="layer.opacity">
        <g transform="scale(15) rotate(90)">
          <ship />
        </g>
        <g transform="rotate(180)" :opacity="layer.flames">
          <rect x="35" y="-40" width="1000" height="80" ry="80" rx="80" stroke-width="0" fill="url(#starStreak)" />
          <rect x="25" y="-89" width="1000" height="40" ry="80" rx="80" stroke-width="0" fill="url(#starStreak)" />
          <rect x="25" y="49" width="1000" height="40" ry="80" rx="80" stroke-width="0" fill="url(#starStreak)" />
        </g>
      </g>
    </g>

    <!-- A sent jump that failed: the ship stalls out (above); say why below it, where the
         travel text was, with a way back right away. -->
    <g v-if="stall" text-anchor="middle">
      <text x="0" y="240" font-size="2.4em" fill="#ffffffdd" alignment-baseline="central">
        The jump didn't go through
      </text>
      <text x="0" y="285" font-size="0.9em" fill="#ffffff88" alignment-baseline="central">
        {{ stallReason }}
      </text>
      <g transform="translate(0 335)">
        <menu-button :text="'Return to ' + currentStarSystemName" @buttonclick="recover" />
      </g>
    </g>

    <g :opacity="slide.words" :transform="wordsTransform">
    <text
      v-if="!stall"
      x="0"
      y="250"
      font-size="3em"
      fill="#ffffffaa"
      stroke-width="0"
      text-anchor="middle"
      alignment-baseline="central"
      >{{ throughHole ? 'Falling through a black hole... brb' : 'Traveling to a new star system... brb' }}
    </text>

    <text
      v-if="!stall"
      x="0"
      y="300"
      font-size="1em"
      fill="#ffffffaa"
      stroke-width="0"
      text-anchor="middle"
      alignment-baseline="central"
      >While the client is waiting for the transaction to complete, did you know:
    </text>
    <text
      v-if="!stall"
      x="0"
      y="320"
      font-size="1em"
      fill="#ffffffaa"
      stroke-width="0"
      text-anchor="middle"
      alignment-baseline="central"
    >
      {{ loreTip }}
    </text>
    </g>
  </g>
</template>

<script>
import { useConfigStore } from '@/stores/config'
import { mapActions, mapState } from 'pinia'
import { useStarMapStore } from '@/stores/starmap'
import { useUIStore } from '@/stores/ui'
import Ship from '../sprites/ship.svg'
import MenuButton from './menu-button.svg'
import { jumpSlide, jumpAxis, slidesWanted } from '@/libs/jump-slide'
import { holeShip, HOLE_ECHOES } from '@/libs/hole-passage'
import { usePlayerStore } from '@/stores/player'
import { onFrame, FRAME_ORDER } from '@/libs/frame-loop'
import { THREE_MODE } from '@/libs/three-mode'
import { SHIP_LENGTH } from '@/libs/sprite-types'

/** The ship art is drawn at this scale here (the template's scale(15)), before each layer's own. */
const SHIP_ART_SCALE = 15
/** (3D trial) the light on the ship in a jump: the streaks' pale lavender. */
const JUMP_LIGHT = '#e6dcff'
/** One drawing of the ship: where, how turned (degrees), and its size along and across its length. */
const layer = (x, y, turn, along, across) => ({ x, y, turn, along, across })

// A stalled ship slides off the left of the screen over STALL_SLIDE_MS, spinning faster and faster
// (STALL_SPIN turns in all) and shrinking to STALL_SCALE.
const STALL_SLIDE_MS = 3000
const STALL_SPIN = 3
const STALL_SCALE = 0.3
const STALL_FLAMES_MS = 450
/** The ship is 345 units long here; through a black hole it's pulled to as much as HOLE_ROOM, and shrinks to fit a narrow screen. */
const HOLE_ROOM = 900
/** (3D trial) one turn of the ship's corkscrew through a black hole takes this long. */
const HOLE_SPIN_MS = 2400
/** What the travel words say inside a black hole (the same line as among the jump's tips). */
const HOLE_TIP =
  'Black holes come in pairs. Fly into one and you come out of its partner, somewhere in the dark between the arms. Probably. It has always been fine so far.'

export default {
  name: 'JumpAnimation',
  components: {
    Ship,
    MenuButton
  },
  data() {
    return {
      shipIn3d: THREE_MODE,
      loreTip: '',
      starSpeed: 25
    }
  },
  computed: {
    ...mapState(useStarMapStore, ['gameTime', 'currentStarSystemName']),
    ...mapState(useUIStore, ['jumpStall', 'jumpPhase', 'jumpPhaseAt', 'jumpShipGone', 'jumpThroughHole', 'jumpHeading', 'screenSize', 'viewport', 'baseScale']),
    /** Where the slides stand (libs/jump-slide.js); gameTime makes it re-evaluate every frame. */
    slide() {
      void this.gameTime
      return jumpSlide(this.jumpPhase, Date.now() - this.jumpPhaseAt, { shipGone: this.jumpShipGone })
    },
    /** The ship's slide, from screen widths to this layer's units (the layer is 1200 units tall, scaled by baseScale). */
    shipSlideX() {
      return ((this.slide.ship ?? 0) * this.reachUnits).toFixed(1)
    },
    /** The way the ship flies: the way you're travelling on the galaxy map (0 is to the right). */
    headingDegrees() {
      return ((this.jumpHeading * 180) / Math.PI).toFixed(1)
    },
    /** The screen's length along that way, in this layer's units. */
    reachUnits() {
      return jumpAxis(this.jumpHeading, this.widthUnits, this.viewport.resolution / this.baseScale).reach
    },
    /** The screen's width in this layer's units. */
    widthUnits() {
      return (this.viewport.resolution * this.screenSize.width) / this.screenSize.height / this.baseScale
    },
    /** Going through a black hole, not jumping (the stalled ship falls behind as any does). */
    throughHole() {
      return this.jumpThroughHole
    },
    /** The ship as it's drawn: once; through a black hole, with its echoes under it; stalled, until it's off screen. */
    shipLayers() {
      if (this.slide.ship === null) return []
      const bob = this.shipBob
      if (this.stall) {
        if (!this.stall.visible) return []
        const size = bob.scale * this.stall.scale
        return [{ ...layer(this.stall.x + bob.scale * bob.x, bob.scale * bob.y, this.stall.spin, size, size), transform: this.stall.transform, opacity: 1, flames: this.stall.flames }]
      }
      if (!this.throughHole) return [{ ...layer(bob.scale * bob.x, bob.scale * bob.y, 0, bob.scale, bob.scale), transform: this.shipTransform, opacity: 1, flames: 1 }]
      const wild = slidesWanted() ? 1 : 0
      const fit = Math.min(1, this.widthUnits / HOLE_ROOM)
      return HOLE_ECHOES.map(([behind, opacity]) => {
        const ship = holeShip((this.gameTime - behind) / 1000, wild)
        return {
          ...layer(ship.x * fit, ship.y * fit, ship.turn, 2 * fit * ship.stretch, 2 * fit * ship.squeeze),
          // (3D trial) it corkscrews as it falls, about the line from its nose to its engines
          spin: (wild * (this.gameTime - behind) * 2 * Math.PI) / HOLE_SPIN_MS,
          transform: `translate(${(ship.x * fit).toFixed(1)} ${(ship.y * fit).toFixed(1)}) rotate(${ship.turn.toFixed(2)}) scale(${(2 * fit * ship.stretch).toFixed(3)} ${(2 * fit * ship.squeeze).toFixed(3)})`,
          opacity,
          flames: ship.flames
        }
      })
    },
    /** Through a black hole the words lean and stretch a little with the ship. */
    wordsTransform() {
      if (!this.throughHole || this.stall || !slidesWanted()) return null
      const ship = holeShip(this.gameTime / 1000)
      return `skewX(${(ship.turn * 0.6).toFixed(2)}) scale(${(1 + (ship.stretch - 1.45) * 0.08).toFixed(3)} 1)`
    },
    /** The stalled ship's extra motion, `null` while the jump is going fine (re-evaluated every frame via gameTime). */
    stall() {
      if (!this.jumpStall) return null
      const elapsed = Math.max(0, this.gameTime - this.jumpStall.at)
      const t = Math.min(1, elapsed / STALL_SLIDE_MS)
      // Falls behind, faster and faster, until it's past the left edge (the ship is ~250 units long).
      const x = -(this.reachUnits / 2 + 250) * t * t
      const spin = STALL_SPIN * 360 * t * t
      const scale = 1 - (1 - STALL_SCALE) * t
      return {
        x,
        spin,
        scale,
        transform: `translate(${x.toFixed(1)} 0) ${this.shipTransform} rotate(${spin.toFixed(1)}) scale(${scale.toFixed(3)})`,
        // The engines cut out first.
        flames: Math.max(0, 1 - elapsed / STALL_FLAMES_MS),
        visible: t < 1
      }
    },
    /** The failure reason, kept to a line. */
    stallReason() {
      const reason = this.jumpStall?.reason ?? ''
      return reason.length > 110 ? reason.slice(0, 107) + '…' : reason
    },
    // Where the streak cycle is; the ship bobs in time with it.
    rightSlideX() {
      return ((this.starSpeed * this.gameTime) / 10 + 5000) % 10000
    },
    /** The ship's gentle bob: its scale, and a shift in its own (scaled) units. */
    shipBob() {
      return { scale: 2 + Math.sin(this.rightSlideX / 1000) / 50, x: Math.sin(this.rightSlideX / 300), y: Math.sin(this.rightSlideX / 200 + 0.5) }
    },
    shipTransform() {
      const bob = this.shipBob
      return 'scale(' + bob.scale + ') translate(' + bob.x + ' ' + bob.y + ')'
    }
  },
  mounted: function () {
    this.loreTip = this.throughHole ? HOLE_TIP : this.randomLoreTip()
    if (this.shipIn3d) {
      import('@/three/lone-ship.js').then(({ createLoneShip }) => {
        if (this.gone) return
        // (made by hand: a canvas in this SVG template would be an SVG element, not a canvas)
        this.shipCanvas = document.createElement('canvas')
        this.shipCanvas.className = 'jump-ship'
        this.$el.ownerSVGElement.parentNode.appendChild(this.shipCanvas)
        const mine = useStarMapStore().systemObjects?.['ship:' + usePlayerStore().ship?.id]
        this.ship3d = createLoneShip(document.createElement('canvas'), { fitted: mine?.fitted ?? null }, { look: useConfigStore().shipLook })
        this.stopFrames = onFrame(this.drawShip, FRAME_ORDER.render)
      })
    }
  },
  unmounted() {
    this.gone = true
    this.stopFrames?.()
    this.ship3d?.dispose()
    this.shipCanvas?.remove()
  },
  methods: {
    ...mapActions(useUIStore, ['jumpRecover']),
    /**
     * (3D trial) Draws the ship's layers with the model. The model is drawn off screen once for each
     * layer and laid onto the canvas at that layer's opacity: a black hole's echoes are see-through.
     */
    drawShip(now) {
      const canvas = this.shipCanvas
      if (!canvas) return
      const { width, height } = this.screenSize
      const dpr = window.devicePixelRatio || 1
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr)
        canvas.height = Math.round(height * dpr)
      }
      const pen = canvas.getContext('2d')
      pen.clearRect(0, 0, canvas.width, canvas.height)
      // this layer's units to screen pixels: it's centered, `viewport.resolution / baseScale` units tall
      const unit = (height * this.baseScale) / this.viewport.resolution
      const cos = Math.cos(this.jumpHeading)
      const sin = Math.sin(this.jumpHeading)
      const slid = Number(this.shipSlideX)
      for (const layer of this.shipLayers) {
        // (the layer's place is along and across the way the ship flies)
        const along = slid + layer.x
        const cx = width / 2 + (along * cos - layer.y * sin - layer.x) * unit
        const cy = height / 2 + (-100 + along * sin + layer.y * cos - layer.y) * unit
        const size = Math.min(layer.along, layer.across)
        this.ship3d.draw({
          width,
          height,
          x: cx + layer.x * unit,
          y: cy + layer.y * unit,
          heading: 90 + layer.turn + (this.jumpHeading * 180) / Math.PI,
          length: SHIP_LENGTH * SHIP_ART_SCALE * size * unit,
          stretch: { along: layer.along / size, across: layer.across / size },
          // lit from ahead and above, as the SVG ship's shine was
          star: { x: cx + width, y: cy - width, color: JUMP_LIGHT },
          burning: true,
          power: layer.flames,
          spin: layer.spin ?? 0,
          now
        })
        pen.globalAlpha = layer.opacity
        pen.drawImage(this.ship3d.canvas, 0, 0, canvas.width, canvas.height)
      }
    },
    recover() {
      this.o8audio.playEffect('click')
      this.jumpRecover()
    },
    randomLoreTip() {
      let tips = [
        'It is the year 2140, just a little more than a century after humans began off-world colonization.',
        'The Orbiter 8 is the first line of orbiter ships capable of interstellar travel, making it a true "Star Ship"',
        'As the initial surge of planetary colonization stalled into decades of vicious trade wars, a time known as The Great Regrettion began.',
        'In the early 2090’s a new line of gravity assist ships, known as "Orbiters", opened new trade routes to the outer worlds.',
        'Orbiter 8 is being lovingingly designed and developed by Partavate Studios.',
        'Every Orbiter 8 is created the same, but you will be able to invest in and upgrade your ship.',
        'When you claim a planet you also claim any orbiting moons. In addition to moons, you will be able to build a space port to orbit your planets.',
        'Minerva keeps the books. Every claim, every name, every siege: filed, stamped, and on the record forever.',
        'Black holes come in pairs. Fly into one and you come out of its partner, somewhere in the dark between the arms. Probably. It has always been fine so far.',
        'A long-range scan takes about thirty seconds. Space is big. The sensors are doing their best.',
        'Nobody has ever lost an Orbiter 8. Beaten up, out of range, limping back to a shipyard, sure. Lost, never.',
        'Colonists travel a hundred to a hold. They say it is cosy.',
        'Railguns punch through armor, missiles through shields, and drones chew up point defense. Bring the right tool. Bring all three if you can afford it.',
        'Sol is Minerva\'s. Its worlds are not for sale and not for siege. Do not ask twice.'
      ]
      return tips[parseInt(Math.random() * tips.length)]
    }
  }
}
</script>

<!-- Add "scoped" attribute to limit CSS to this component only -->
<style lang="scss">
/* (added to the map's container by hand, so not scoped) */
.jump-ship {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
