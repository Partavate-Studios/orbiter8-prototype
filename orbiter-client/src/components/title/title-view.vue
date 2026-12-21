<template>
  <!-- The title's view through the observation deck's window, in 3D (three/title-view.js): the sun and
       its ships, the space port by Earth. It fills its box. The scene keeps to about thirty frames a
       second (nothing in it moves fast), stops while the page is hidden, and with reduced motion holds
       one still picture. -->
  <canvas ref="canvas" class="title-view" aria-hidden="true"></canvas>
</template>

<script>
import { createTitleView } from '@/three/title-view.js'

/** The least time between frames, in milliseconds. */
const FRAME_MS = 30

export default {
  name: 'TitleView',
  emits: ['unavailable'],
  mounted() {
    this.still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    try {
      this.view = createTitleView(this.$refs.canvas)
    } catch {
      // no WebGL here: the deck shows the flat scene instead
      this.$emit('unavailable')
      return
    }
    this.started = performance.now()
    this.last = 0
    // (a still picture is drawn a few times: the models arrive after the first frame)
    this.stills = 0
    this.frame = requestAnimationFrame(this.draw)
  },
  unmounted() {
    cancelAnimationFrame(this.frame)
    this.view?.dispose()
  },
  methods: {
    draw(now) {
      this.frame = requestAnimationFrame(this.draw)
      if (document.hidden || now - this.last < (this.still ? 500 : FRAME_MS)) return
      if (this.still && this.stills > 8) return
      this.stills++
      this.last = now
      const canvas = this.$refs.canvas
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      // (dev: ?titleAt=12 holds the scene at that second, for pictures)
      const held = new URLSearchParams(location.search).get('titleAt')
      const seconds = held != null ? Number(held) : this.still ? 20 : (now - this.started) / 1000 + 20
      this.view.draw({ width, height, seconds, now })
    }
  }
}
</script>

<style scoped>
.title-view {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}
</style>
