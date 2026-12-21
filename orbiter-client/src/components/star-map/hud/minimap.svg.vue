<template>
  <!-- The minimap: the system out a little past its outermost orbit, with the star, the planets' orbits and
       positions, the ships, and the camera's view as a box. Clicking it moves the camera there.
       Dots and the box are written directly each frame (and only when they move), not by Vue. -->
  <g class="minimap" :class="{ plain }">
    <defs>
      <clipPath id="minimap-clip">
        <rect :x="-HALF" :y="-HALF" :width="HALF * 2" :height="HALF * 2" rx="8" ry="8" />
      </clipPath>
    </defs>
    <rect
      class="back"
      :x="-HALF"
      :y="-HALF"
      :width="HALF * 2"
      :height="HALF * 2"
      rx="8"
      ry="8"
      fill="#12052acc"
      stroke="#ffffff33"
      stroke-width="1"
    />
    <g clip-path="url(#minimap-clip)">
      <circle
        v-if="heliopauseR < HALF * 1.5"
        :r="heliopauseR"
        fill="none"
        stroke="#c3b3da"
        stroke-opacity="0.35"
        stroke-width="0.8"
        stroke-dasharray="2 2"
      />
      <circle
        v-for="ring in rings"
        :key="ring.key"
        :r="ring.r"
        fill="none"
        stroke="#c3b3da"
        :stroke-opacity="plain ? 0.5 : 0.3"
        :stroke-width="plain ? 1.3 : 0.6"
      />
      <circle :r="plain ? 4 : 2.6" :fill="starDot" />
      <circle v-for="dot in dots" :key="dot.key" :ref="'dot-' + dot.key" class="dot" :r="dot.r" :fill="dot.fill" cx="0" cy="0" />
      <rect
        ref="view"
        x="0"
        y="0"
        width="0"
        height="0"
        :fill="plain ? '#b9a0ff66' : '#b9a0ff33'"
        stroke="#ffffff"
        stroke-opacity="0.95"
        :stroke-width="plain ? 2.2 : 1.1"
        rx="1.5"
      />
    </g>
    <!-- On top, so the whole box takes clicks. -->
    <rect
      :x="-HALF"
      :y="-HALF"
      :width="HALF * 2"
      :height="HALF * 2"
      fill="#00000000"
      :cursor="dragging ? 'grabbing' : 'pointer'"
      style="touch-action: none"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
      @wheel.prevent.stop="onWheel"
    >
      <title>Minimap: click or drag to look there; scroll to zoom</title>
    </rect>
  </g>
</template>

<script>
import { mapActions, mapState } from 'pinia'
import { useStarMapStore } from '@/stores/starmap'
import { useUIStore } from '@/stores/ui'
import { onFrame, FRAME_ORDER } from '@/libs/frame-loop'
import { writeAttribute } from '@/libs/dom-writes'
import { CAMERA, WORLD_OFFSET_Y } from '@/constants'
import { YELLOW, PLANET_COLORS, STAR_CLASSES } from '@/libs/palette'
import { STAR_KEY } from '@orbiter8/sdk/system'

// The box is 2 * HALF HUD units across. The outermost orbit, plus a margin, fills a radius of FIT.
const HALF = 55
const FIT = 50
const MARGIN = 1.25
// Systems with only close-in orbits still show at least this far out (world units).
const MIN_EXTENT = 400
const HELIOPAUSE = 5000
// Below this change (minimap units) a dot or the box isn't rewritten.
const EPSILON = 0.25
const CAMERA_MOVE_MS = 600

const DOT_STYLE = {
  planet: { r: 1.8, fill: '#c3b3da' },
  station: { r: 1.1, fill: '#e6dcf5' },
  ship: { r: 1.2, fill: '#8fd3ff' }
}

export default {
  name: 'Minimap',
  props: {
    /** Small (the corner map, folded): no planets or ships, bolder orbits and a bolder view box, so it says where you're looking. */
    plain: { type: Boolean, default: false }
  },
  data() {
    return { HALF, dragging: false }
  },
  computed: {
    ...mapState(useStarMapStore, ['sprites', 'systemObjects']),
    ...mapState(useUIStore, ['viewport', 'screenSize', 'livePixelsPerUnit', 'groupPixels']),
    /** Orbits around the star (planets, and ships orbiting the star itself), in world units. */
    orbits() {
      return Object.values(this.systemObjects ?? {}).filter(
        (object) => object.orbiting === 'star' && object.orbit?.radius
      )
    },
    /** Minimap units per world unit: the outermost orbit (plus a margin) fills the map. */
    scale() {
      const outermost = Math.max(MIN_EXTENT, ...this.orbits.map((object) => object.orbit.radius * MARGIN))
      return FIT / outermost
    },
    rings() {
      return this.orbits.map((object) => ({ key: object.key, r: object.orbit.radius * this.scale }))
    },
    heliopauseR() {
      return HELIOPAUSE * this.scale
    },
    /** The star, in its spectral class's color (sdk/traits.js). */
    starDot() {
      const spectral = this.systemObjects?.[STAR_KEY]?.spectral
      return spectral ? STAR_CLASSES[spectral].mid : '#fff4d8'
    },
    /** What gets a dot: planets, stations and ships (moons are too close to their planets to show). */
    dots() {
      return Object.values(this.sprites ?? {})
        .filter((sprite) => DOT_STYLE[sprite.type])
        .map((sprite) => {
          const mine = sprite.type === 'ship' && sprite.object.isMine
          const style = DOT_STYLE[sprite.type]
          // planets in their class's color (libs/palette.js)
          const fill = sprite.type === 'planet' ? (PLANET_COLORS[sprite.object.class]?.light ?? style.fill) : style.fill
          return { key: sprite.key, r: mine ? 2.4 : style.r, fill: mine ? YELLOW : fill }
        })
    }
  },
  mounted() {
    this.written = new Map()
    this.stopFrames = onFrame(this.writeFrame, FRAME_ORDER.render)
  },
  unmounted() {
    this.stopFrames()
  },
  methods: {
    ...mapActions(useUIStore, ['selectNone', 'viewAnimateMoveTo', 'viewTo', 'zoomTo', 'zoomOutToNeighbors']),
    /** The minimap point under the pointer, in minimap units from its center. */
    pointOf(event) {
      const box = event.currentTarget.getBoundingClientRect()
      return {
        x: ((event.clientX - box.left) / box.width - 0.5) * HALF * 2,
        y: ((event.clientY - box.top) / box.height - 0.5) * HALF * 2
      }
    },
    /** The camera position that puts minimap point { x, y } in the middle of the screen. */
    cameraFor({ x, y }) {
      // The camera's focus sits WORLD_OFFSET_Y above the screen center; aim so the spot lands in the middle.
      const offset = (WORLD_OFFSET_Y * this.groupPixels) / this.livePixelsPerUnit
      return { x: -x / this.scale, y: -offset - y / this.scale }
    },
    /** Press: look there (the camera glides); drag: the view follows the pointer, like dragging its box. */
    onDown(event) {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      event.currentTarget.setPointerCapture?.(event.pointerId)
      this.dragging = true
      this.dragMoved = false
      this.moveCamera(event)
    },
    onMove(event) {
      if (!this.dragging) return
      this.dragMoved = true
      this.viewTo(this.cameraFor(this.pointOf(event)))
      useUIStore().viewport.xTween = null
      useUIStore().viewport.yTween = null
    },
    onUp(event) {
      if (!this.dragging) return
      this.dragging = false
      event.currentTarget.releasePointerCapture?.(event.pointerId)
    },
    /** Scrolling over the minimap zooms, as over the rail beside it. */
    onWheel(event) {
      const ui = useUIStore()
      const out = event.deltaY > 0
      if (out && ui.viewport.scale >= ui.neighborSwitchScale * 0.98) return this.zoomOutToNeighbors()
      const from = ui.viewport.scaleTween?.target ?? ui.viewport.scale
      this.zoomTo(Math.min(ui.neighborSwitchScale, from * (out ? CAMERA.WHEEL_ZOOM_OUT : CAMERA.WHEEL_ZOOM_IN)), CAMERA.WHEEL_TWEEN_MS)
    },
    /** The world rectangle on screen right now (see the ui store's isOnScreen for the same mapping). */
    visibleWorld() {
      const pixels = this.livePixelsPerUnit
      const offsetY = WORLD_OFFSET_Y * this.groupPixels
      const halfWidth = this.screenSize.width / 2 / pixels
      return {
        left: -this.viewport.x - halfWidth,
        top: (-this.screenSize.height / 2 - offsetY) / pixels - this.viewport.y,
        width: halfWidth * 2,
        height: this.screenSize.height / pixels
      }
    },
    /** Writes an attribute set only if a value moved by more than EPSILON since last written. */
    writeIfMoved(key, element, values) {
      const last = this.written.get(key)
      if (last && Object.keys(values).every((name) => Math.abs(last[name] - values[name]) < EPSILON)) return
      this.written.set(key, values)
      for (const [name, value] of Object.entries(values)) writeAttribute(element, name, value.toFixed(2))
    },
    writeFrame() {
      for (const sprite of Object.values(this.sprites ?? {})) {
        if (!DOT_STYLE[sprite.type]) continue
        const element = this.$refs['dot-' + sprite.key]?.[0]
        if (element) {
          this.writeIfMoved(sprite.key, element, {
            cx: sprite.position.x * this.scale,
            cy: sprite.position.y * this.scale
          })
        }
      }
      const view = this.visibleWorld()
      // At least a few units across, so the box stays visible when zoomed far in.
      // (more when the map is small: there the box is the whole point)
      const least = this.plain ? 14 : 3
      const width = Math.max(least, view.width * this.scale)
      const height = Math.max(least, view.height * this.scale)
      const centerX = (view.left + view.width / 2) * this.scale
      const centerY = (view.top + view.height / 2) * this.scale
      this.writeIfMoved('view', this.$refs.view, {
        x: centerX - width / 2,
        y: centerY - height / 2,
        width,
        height
      })
    },
    /** Centers the camera on the clicked spot (and stops following whatever was selected). */
    moveCamera(event) {
      this.o8audio.playEffect('click')
      this.selectNone()
      this.viewAnimateMoveTo({ ...this.cameraFor(this.pointOf(event)), time: CAMERA_MOVE_MS })
    }
  }
}
</script>

<style scoped>
.plain .dot {
  display: none;
}
</style>
