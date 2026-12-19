<template>
  <!-- The path a sprite orbits on. Whole, dotted, bright and thicker for the selected or hovered sprite; otherwise
       only the stretch it has just covered, a solid line fading out behind it (ORBIT_TRAILS). Fades out once it's too small on
       screen to read as a ring. -->
  <g v-if="opacity > 0">
    <!-- (one solid line: dashes were dragged along with the body, which jittered) -->
    <path v-if="trail" ref="trail" :d="trailPath" fill="none" :stroke="trailBack ? 'url(#trailBack)' : 'url(#trailOn)'" :stroke-width="width" :opacity="Math.min(1, opacity * TRAIL_BRIGHTER)" />
    <circle
      v-else
      :cx="cx"
      :cy="cy"
      :r="r"
      :stroke="selected ? RING_COLOR.bright : RING_COLOR.faint"
      stroke-dasharray="0.5 1"
      :stroke-width="width"
      :opacity="opacity"
      fill="none"
    />
  </g>
</template>

<script>
import { mapState } from 'pinia'
import { useUIStore } from '@/stores/ui'
import { onFrame, FRAME_ORDER } from '@/libs/frame-loop'
import { writeAttribute } from '@/libs/dom-writes'
import { ORBIT_TRAILS, TRAIL_DEGREES, TRAIL_BRIGHTER, RING_COLOR, RING_FAINT, ringOpacity, ringWidth } from '@/libs/sprite-types'

const point = (r, degrees) => (r * Math.cos((degrees * Math.PI) / 180)).toFixed(3) + ' ' + (r * Math.sin((degrees * Math.PI) / 180)).toFixed(3)

export default {
  name: 'OrbitRing',
  props: {
    cx: { type: Number, default: 0 },
    cy: { type: Number, default: 0 },
    r: { type: Number, required: true },
    /** Selected or under the pointer: drawn bright and thick. */
    selected: { type: Boolean, default: false },
    /** The sprite on this orbit (libs/sprite.js): the trail follows it. Without one, the whole ring is drawn. */
    sprite: { type: Object, default: null }
  },
  data() {
    return { RING_COLOR, TRAIL_BRIGHTER }
  },
  computed: {
    ...mapState(useUIStore, ['drawnPixelsPerUnit']),
    opacity() {
      return ringOpacity(this.r * this.drawnPixelsPerUnit) * (this.selected ? 1 : RING_FAINT)
    },
    width() {
      return ringWidth(this.selected, this.drawnPixelsPerUnit)
    },
    trail() {
      return ORBIT_TRAILS && !this.selected && this.sprite != null
    },
    /** Whether the trail lies at smaller angles than its body (a positive speed turns toward larger ones). */
    trailBack() {
      return Number(this.sprite?.object?.orbit?.speed ?? 1) >= 0
    },
    /** The trail with its body at 0°: one arc running back the way it came (its fade is the stroke's gradient, svg-defs). */
    trailPath() {
      return `M${point(this.r, 0)}A${this.r} ${this.r} 0 0 ${this.trailBack ? 0 : 1} ${point(this.r, this.trailBack ? -TRAIL_DEGREES : TRAIL_DEGREES)}`
    }
  },
  mounted() {
    this.stopFrames = onFrame(this.writeTrail, FRAME_ORDER.render)
    this.writeTrail()
  },
  updated() {
    this.writeTrail()
  },
  unmounted() {
    this.stopFrames()
  },
  methods: {
    /** Turns the trail to where its body is, each frame (in 0.05° steps, to skip writes that change
     *  nothing). Hidden while the body is off its orbit (a ship at a station's pad). */
    writeTrail() {
      const trail = this.$refs.trail
      if (!trail) return
      const { translatex: x, translatey: y } = this.sprite.telemetry
      const onOrbit = Math.abs(Math.hypot(x, y) - this.r) < this.r * 0.02
      writeAttribute(trail, 'visibility', onOrbit ? 'visible' : 'hidden')
      if (onOrbit) writeAttribute(trail, 'transform', 'rotate(' + (Math.round((Math.atan2(y, x) * 180) / Math.PI / 0.05) * 0.05).toFixed(2) + ')')
    }
  }
}
</script>
