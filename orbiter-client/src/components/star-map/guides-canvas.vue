<template>
  <!-- Everything centered on the star that's far bigger than the screen: the glow, the heliopause
       circle, and the orbit rings of whatever circles the star. Drawn on canvas, slightly
       larger than the screen: a camera move just shifts it (a whole-pixel CSS translate, which costs
       nothing to composite), and anything else (zoom, selection) redraws it for the live camera.
       It's never stretched, so unlike the world layer it never shows an edge. -->
  <canvas v-show="mapDataLoaded && !systemHidden" ref="canvas" class="guides-canvas" :style="oversizedBox" />
</template>

<script>
import { mapState } from 'pinia'
import { useUIStore } from '@/stores/ui'
import { useStarMapStore } from '@/stores/starmap'
import { useConfigStore } from '@/stores/config'
import { onFrame, FRAME_ORDER } from '@/libs/frame-loop'
import { WORLD_OFFSET_Y, HELIOPAUSE_RADIUS, BELT_WIDTH } from '@/constants'
import { writeStyle } from '@/libs/dom-writes'
import { ART, ORBIT_TRAILS, TRAIL_DEGREES, TRAIL_BRIGHTER, RING_COLOR, RING_FAINT, ringOpacity, ringWidth, spriteScaleOf } from '@/libs/sprite-types'
import { THREE_MODE } from '@/libs/three-mode'
import { STAR_CLASSES, PLANET_COLORS, BELT } from '@/libs/palette'

// A dim glow around the star (normal and high graphics): deep space's purple, warmed or cooled toward
// the star's own color so its light reaches the whole system a little.
const GLOW_RADIUS = 2500
const GLOW_PURPLE = [42, 26, 74] // libs/palette.js SPACE_NEBULA, over deep space
// On high graphics, the star's own light close in.
const LIGHT_RADIUS = 700

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const rgba = ([r, g, b], a) => `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a})`
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
// The heliopause: the system's outer edge.
const HELIOPAUSE_WIDTH = 10
// Orbit rings are dotted: 0.5 on, 1 off (world units). Below this many pixels per dot period the
// dots blur together anyway, so the ring is drawn solid at the same average brightness.
const DOT_ON = 0.5
const DOT_OFF = 1
const MIN_DOT_PERIOD_PX = 3
// Pixels drawn beyond each screen edge, so the camera can move this far before a redraw.
const MARGIN = 128

export default {
  name: 'GuidesCanvas',
  computed: {
    // The window's size and pixel ratio: either one means resizing the canvas.
    screenDimensions() {
      return this.screenSize.width + 'x' + this.screenSize.height + '@' + this.screenSize.dpr
    },
    ...mapState(useUIStore, [
      'viewport',
      'screenSize',
      'groupPixels',
      'selected',
      'hovered',
      'hudHidden',
      'systemHidden',
      'neighborView'
    ]),
    ...mapState(useStarMapStore, ['systemObjects', 'sprites', 'mapDataLoaded']),
    ...mapState(useConfigStore, ['graphicsQuality']),
    oversizedBox() {
      return {
        left: -MARGIN + 'px',
        top: -MARGIN + 'px',
        width: this.screenSize.width + 2 * MARGIN + 'px',
        height: this.screenSize.height + 2 * MARGIN + 'px'
      }
    }
  },
  watch: {
    // Only the window's size: screenSize also holds the mouse position, and a deep watch redrew
    // (and cleared) this canvas on every mouse move.
    screenDimensions() {
      this.$nextTick(this.resize)
    }
  },
  mounted() {
    this.drawn = null
    this.resize()
    this.stopFrames = onFrame(this.followCamera, FRAME_ORDER.render)
  },
  unmounted() {
    this.stopFrames()
  },
  methods: {
    resize() {
      const dpr = window.devicePixelRatio || 1
      const canvas = this.$refs.canvas
      canvas.width = Math.round((this.screenSize.width + 2 * MARGIN) * dpr)
      canvas.height = Math.round((this.screenSize.height + 2 * MARGIN) * dpr)
      this.drawn = null
    },
    /** Each frame: shift the drawn canvas to the live camera, or redraw it if a shift won't do. */
    followCamera() {
      if (!this.mapDataLoaded || this.systemHidden) return
      const { x, y, scale } = this.viewport
      const drawn = this.drawn
      // What the picture depends on besides the camera's position. systemObjects is replaced on
      // every load, so its identity covers new or changed rings.
      const sameScene =
        drawn &&
        drawn.scale === scale &&
        drawn.selected === this.selected &&
        drawn.hovered === this.hovered &&
        drawn.hudHidden === this.hudHidden &&
        drawn.quality === this.graphicsQuality &&
        drawn.objects === this.systemObjects &&
        drawn.neighborView === this.neighborView &&
        !this.trailsMoved()
      if (sameScene) {
        const dpr = window.devicePixelRatio || 1
        const pixels = this.groupPixels / scale
        const shiftX = Math.round((x - drawn.x) * pixels * dpr) / dpr
        const shiftY = Math.round((y - drawn.y) * pixels * dpr) / dpr
        if (Math.abs(shiftX) < MARGIN * 0.8 && Math.abs(shiftY) < MARGIN * 0.8) {
          writeStyle(this.$refs.canvas, 'transform', `translate(${shiftX}px, ${shiftY}px)`)
          return
        }
      }
      this.draw()
      writeStyle(this.$refs.canvas, 'transform', 'translate(0px, 0px)')
    },
    /**
     * Draws everything for the live camera, rounded onto the device-pixel grid as the world layer
     * is (ui store drawWorldAt), so the guides and the sprites round the same way.
     */
    draw() {
      const { scale } = this.viewport
      const dpr = window.devicePixelRatio || 1
      const pixels = this.groupPixels / scale // per world unit
      const x = Math.round(this.viewport.x * pixels * dpr) / (pixels * dpr)
      const y = Math.round(this.viewport.y * pixels * dpr) / (pixels * dpr)
      this.drawn = {
        x,
        y,
        scale,
        selected: this.selected,
        hovered: this.hovered,
        hudHidden: this.hudHidden,
        quality: this.graphicsQuality,
        objects: this.systemObjects,
        neighborView: this.neighborView
      }
      this.drawn.trails = {}
      const ctx = this.$refs.canvas.getContext('2d')
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
      // World coordinates, centered on the star as the camera sees it (the canvas starts MARGIN
      // pixels beyond the screen's top left).
      const originX = MARGIN + this.screenSize.width / 2 + x * pixels
      const originY = MARGIN + this.screenSize.height / 2 + WORLD_OFFSET_Y * this.groupPixels + y * pixels
      ctx.setTransform(dpr * pixels, 0, 0, dpr * pixels, dpr * originX, dpr * originY)
      if (this.graphicsQuality > 1) this.drawGlow(ctx)
      if (this.graphicsQuality > 2) this.drawStarLight(ctx)
      // In the neighbor view, the heliopause becomes that view's star (neighbor-view.svg.vue).
      if (!this.neighborView) this.drawHeliopause(ctx)
      this.drawBelt(ctx, pixels)
      // (in the 3D trial the rings and trails are in the 3D layer: three/rings.js)
      if (!THREE_MODE) this.drawStarOrbits(ctx, pixels)
    },
    /**
     * The asteroid belt far out (D81): a thick translucent band, one circle in a single stroke (Koda,
     * 2026-11-17: it was eight overlapping arcs, one per section, with seams where they met), tinted by
     * the average of what its sections hold, so a metallic belt still reads apart from an icy one;
     * brighter while something in it is selected. Its asteroids are sprites (dots far out); its rocks,
     * tinted section by section, are on the belt canvas close in.
     */
    drawBelt(ctx, pixels) {
      const parts = Object.values(this.systemObjects).filter((o) => o.type === 'asteroid' || o.type === 'section')
      if (!parts.length) return
      const radius = parts[0].orbit.radius
      const width = BELT_WIDTH
      const focused = [this.selected, this.hovered].some((k) => ['asteroid', 'section'].includes(this.systemObjects[k]?.type))
      const peak = (focused ? 0.32 : 0.22) * Math.min(1, ringOpacity(radius * pixels) + 0.2)
      const rocks = parts.map((o) => rgb(BELT.rock[(o.type === 'asteroid' ? o.composition : o.dust) ?? 0]))
      const average = rocks[0].map((_, c) => rocks.reduce((sum, color) => sum + color[c], 0) / rocks.length)
      const tint = mix(rgb(BELT.band), average, 0.6)
      const band = ctx.createRadialGradient(0, 0, radius - width / 2, 0, 0, radius + width / 2)
      band.addColorStop(0, rgba(tint, 0))
      band.addColorStop(0.5, rgba(tint, peak))
      band.addColorStop(1, rgba(tint, 0))
      ctx.strokeStyle = band
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.arc(0, 0, radius, 0, Math.PI * 2)
      ctx.stroke()
    },
    /** The star's class colors (libs/palette.js), or none for a black hole. */
    starColors() {
      const spectral = this.systemObjects.star?.spectral
      return spectral ? STAR_CLASSES[spectral] : null
    },
    drawGlow(ctx) {
      const star = this.starColors()
      const inner = star ? mix(GLOW_PURPLE, rgb(star.glow), 0.22) : GLOW_PURPLE
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, GLOW_RADIUS)
      glow.addColorStop(0, rgba(inner, 0.25))
      glow.addColorStop(0.3, rgba(GLOW_PURPLE, 0.12))
      glow.addColorStop(1, rgba(GLOW_PURPLE, 0))
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(0, 0, GLOW_RADIUS, 0, Math.PI * 2)
      ctx.fill()
    },
    drawStarLight(ctx) {
      const star = this.starColors()
      if (!star) return
      const light = ctx.createRadialGradient(0, 0, 0, 0, 0, LIGHT_RADIUS)
      light.addColorStop(0, rgba(rgb(star.glow), 0.07))
      light.addColorStop(1, rgba(rgb(star.glow), 0))
      ctx.fillStyle = light
      ctx.beginPath()
      ctx.arc(0, 0, LIGHT_RADIUS, 0, Math.PI * 2)
      ctx.fill()
    },
    drawHeliopause(ctx) {
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = HELIOPAUSE_WIDTH
      ctx.beginPath()
      ctx.arc(0, 0, HELIOPAUSE_RADIUS, 0, Math.PI * 2)
      ctx.stroke()
    },
    /**
     * Orbit rings centered on the star: the planets' (solid, in the planet's class color, libs/palette.js),
     * and those of ships orbiting the star itself.
     */
    drawStarOrbits(ctx, pixels) {
      for (const [key, object] of Object.entries(this.systemObjects)) {
        if (object.orbiting !== 'star' || object.type === 'asteroid' || object.type === 'section') continue
        const radius = object.orbit.radius
        // (with the HUD put away, Tab, no whole rings: every orbit keeps its trail)
        const emphasized = !this.hudHidden && (key === this.selected || key === this.hovered)
        const opacity = ringOpacity(radius * pixels) * (emphasized ? 1 : RING_FAINT)
        if (opacity === 0) continue
        ctx.lineWidth = ringWidth(emphasized, pixels)
        let color
        if (object.type === 'planet') {
          const colors = PLANET_COLORS[object.class] ?? PLANET_COLORS[1]
          color = colors.light
          ctx.globalAlpha = emphasized ? 0.6 : opacity * 0.55
          ctx.setLineDash([])
        } else {
          color = emphasized ? RING_COLOR.bright : RING_COLOR.faint
          if ((DOT_ON + DOT_OFF) * pixels >= MIN_DOT_PERIOD_PX) {
            ctx.globalAlpha = opacity
            ctx.setLineDash([DOT_ON, DOT_OFF])
          } else {
            ctx.globalAlpha = (opacity * DOT_ON) / (DOT_ON + DOT_OFF)
            ctx.setLineDash([])
          }
        }
        ctx.strokeStyle = color
        ctx.beginPath()
        // An ordinary orbit shows only the stretch its body has just covered, fading out behind it
        // (ORBIT_TRAILS); the selected or hovered one, its whole ring.
        const angle = !emphasized && ORBIT_TRAILS && ctx.createConicGradient ? this.angleOf(key) : null
        if (angle == null) {
          ctx.arc(0, 0, radius, 0, Math.PI * 2)
        } else {
          const length = (TRAIL_DEGREES * Math.PI) / 180
          // (a positive speed turns toward larger angles, so the trail lies at smaller ones)
          const forward = Number(object.orbit.speed ?? 1) >= 0
          const from = forward ? angle - length : angle
          const fade = ctx.createConicGradient(from, 0, 0)
          const clear = rgba(rgb(color), 0)
          fade.addColorStop(0, forward ? clear : color)
          fade.addColorStop(length / (Math.PI * 2), forward ? color : clear)
          fade.addColorStop(1, forward ? color : clear)
          ctx.strokeStyle = fade
          // (always solid: a trail's dots would be dragged along with its body)
          ctx.setLineDash([])
          ctx.globalAlpha = Math.min(1, ctx.globalAlpha * TRAIL_BRIGHTER)
          ctx.arc(0, 0, radius, from, from + length)
          this.drawn.trails[key] = angle
        }
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      ctx.setLineDash([])
    },
    /** Where a body is on its orbit around the star (radians), or null before its sprite has a place. */
    angleOf(key) {
      const telemetry = this.sprites[key]?.telemetry
      if (!telemetry || (!telemetry.translatex && !telemetry.translatey)) return null
      return Math.atan2(telemetry.translatey, telemetry.translatex)
    },
    /**
     * Whether a body has left the head of its drawn trail: moved further than half its own radius (or
     * a pixel, when it's smaller than that), which is as far as the body itself hides. So a trail
     * costs a redraw only now and then, not every frame.
     */
    trailsMoved() {
      const pixels = this.groupPixels / this.viewport.scale
      for (const [key, drawnAngle] of Object.entries(this.drawn.trails ?? {})) {
        const object = this.systemObjects[key]
        const angle = this.angleOf(key)
        if (!object || angle == null) continue
        const hidden = Math.max(0.5 * (ART[object.type] ?? 1) * spriteScaleOf(object, this.systemObjects), 1 / pixels)
        const turned = Math.abs(Math.atan2(Math.sin(angle - drawnAngle), Math.cos(angle - drawnAngle)))
        if (turned * object.orbit.radius > hidden) return true
      }
      return false
    }
  }
}
</script>

<style scoped>
.guides-canvas {
  position: absolute;
  pointer-events: none;
}
</style>
