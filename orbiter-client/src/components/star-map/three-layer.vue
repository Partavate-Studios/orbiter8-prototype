<template>
  <!-- The 3D trial's layer (libs/three-mode.js): the system's bodies drawn with three.js, over the SVG
       world (whose rings, names and click targets show round them) and under the HUD. It takes no
       clicks. three.js itself is loaded only when this layer is used. -->
  <canvas v-show="mapDataLoaded && !systemHidden" ref="canvas" class="three-layer" />
</template>

<script>
import { useUIStore } from '@/stores/ui'
import { useStarMapStore } from '@/stores/starmap'
import { useConfigStore } from '@/stores/config'
import { mapState } from 'pinia'
import { onFrame, FRAME_ORDER } from '@/libs/frame-loop'
import { WORLD_OFFSET_Y } from '@/constants'

export default {
  name: 'ThreeLayer',
  computed: {
    ...mapState(useUIStore, ['systemHidden']),
    ...mapState(useStarMapStore, ['mapDataLoaded'])
  },
  async mounted() {
    const { createStage } = await import('@/three/stage.js')
    if (!this.$refs.canvas) return // (unmounted while three.js loaded)
    this.stage = createStage(this.$refs.canvas)
    // (for looking at the scene from the console, and for the harness)
    window.__three = this.stage
    this.stopFrames = onFrame(this.draw, FRAME_ORDER.render)
  },
  unmounted() {
    this.stopFrames?.()
    this.stage?.dispose()
  },
  methods: {
    draw(now) {
      const ui = useUIStore()
      const map = useStarMapStore()
      if (!map.mapDataLoaded || ui.systemHidden) return
      this.stage.draw({
        view: ui.viewport,
        groupPixels: ui.groupPixels,
        drawnPixels: ui.drawnPixelsPerUnit,
        width: ui.screenSize.width,
        height: ui.screenSize.height,
        offsetY: WORLD_OFFSET_Y,
        sprites: map.sprites,
        objects: map.systemObjects,
        gameTime: map.gameTime,
        now,
        selected: ui.selected,
        hovered: ui.hovered,
        plain: ui.hudHidden,
        isOnScreen: ui.isOnScreen,
        myLook: useConfigStore().shipLook
      })
    }
  }
}
</script>

<style scoped>
.three-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
