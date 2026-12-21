<template>
  <!-- The in-world HUD's bottom left corner (docs/mockups/in-world-ui, mockup A; Koda, 2026-12-20): the
       system's minimap, small until the pointer is on it. Then it grows, its zoom rail shows inside it,
       and three buttons slide out of its edge (the galaxy map, the center, your ship). When the pointer
       leaves, after a moment, they tuck away again. Keyboard focus opens it the same way. -->
  <div class="corner-map" :class="{ open }" @pointerenter="enter" @pointerleave="hideSoon" @focusin="show" @focusout="hideSoon">
    <div class="frame g-fr" @click="tap">
      <i class="g-edge" aria-hidden="true" /><i class="g-jewel" aria-hidden="true" />
      <div class="map">
        <svg v-if="mapDataLoaded" class="minimap" viewBox="-56 -56 112 112"><minimap /></svg>
      </div>
      <span class="name"><small v-if="open">Star System {{ currentStarSystemId }}</small>{{ systemName }}</span>
      <zoom-rail v-if="open" class="rail" :height="OPEN - 56" @click.stop />
    </div>
    <div class="pills" :aria-hidden="open ? undefined : 'true'">
      <button type="button" class="pill g-pill" :tabindex="open ? 0 : -1" title="Galaxy map: jump to another star (M)" @click="$emit('jump')">
        <span class="disc g-med"><map-icon /></span><span class="word">Galaxy</span><i class="g-wash" />
      </button>
      <button type="button" class="pill g-pill" :tabindex="open ? 0 : -1" :title="'The center: ' + starName" @click="$emit('star')">
        <span class="disc g-med" :style="{ '--c': starTint }">
          <svg viewBox="-32 -32 64 64" aria-hidden="true"><circle r="13" :fill="starTint" /><circle r="13" fill="#ffffff" opacity="0.55" /></svg>
        </span>
        <span class="word">{{ starName }}</span><i class="g-wash" />
      </button>
      <button type="button" class="pill g-pill" :tabindex="open ? 0 : -1" title="My ship (Space)" @click="$emit('my-ship')">
        <span class="disc g-med yours"><small-icon name="ship" /></span>
        <span class="word">My ship</span><i class="g-wash" />
      </button>
      <button type="button" class="pill g-pill" :tabindex="open ? 0 : -1" title="Everything in this system (O)" @click="$emit('menu', 'objects')">
        <span class="disc g-med"><small-icon name="all" /></span>
        <span class="word">Objects</span><b class="n">{{ count }}</b><i class="g-wash" />
      </button>
    </div>
  </div>
</template>

<script>
import { mapState } from 'pinia'
import { STAR_KEY } from '@orbiter8/sdk/system'
import { useStarMapStore } from '@/stores/starmap'
import Minimap from '@/components/star-map/hud/minimap.svg'
import ZoomRail from './zoom-rail.vue'
import MapIcon from './map-icon.svg.vue'
import SmallIcon from './small-icon.vue'
import { starTint } from './system-block.vue'

// Its size open (CSS pixels: --open below), and how long it waits before tucking away (ms).
const OPEN = 216
const TUCK_MS = 450

export default {
  name: 'CornerMap',
  components: { Minimap, ZoomRail, MapIcon, SmallIcon },
  props: {
    /** How many things are in the system (the objects list's count). */
    count: { type: Number, default: 0 }
  },
  emits: ['jump', 'star', 'my-ship', 'menu'],
  data() {
    return { open: false, OPEN }
  },
  computed: {
    ...mapState(useStarMapStore, ['currentStarSystemId', 'currentStarSystemName', 'mapDataLoaded', 'systemObjects']),
    systemName() {
      return this.currentStarSystemName ?? ''
    },
    starName() {
      return this.systemObjects[STAR_KEY]?.name ?? 'The center'
    },
    starTint() {
      return starTint(this.systemObjects[STAR_KEY])
    }
  },
  unmounted() {
    clearTimeout(this.tuck)
  },
  methods: {
    show() {
      clearTimeout(this.tuck)
      this.open = true
    },
    /** A mouse opens it by coming to it; a finger by a tap (tap). */
    enter(event) {
      if (event.pointerType !== 'mouse') return
      this.inside = true
      this.show()
    },
    tap() {
      clearTimeout(this.tuck)
      if (!this.open) this.open = true
    },
    hideSoon(event) {
      // (focus moving between its own buttons isn't leaving it)
      if (event?.type === 'focusout' && (this.inside || this.$el.contains(event.relatedTarget))) return
      if (event?.type === 'pointerleave') this.inside = false
      clearTimeout(this.tuck)
      this.tuck = setTimeout(() => (this.open = false), TUCK_MS)
    }
  }
}
</script>

<style scoped>
.corner-map {
  --closed: 92px;
  --open: 216px;
  display: flex;
  align-items: flex-end;
  gap: 10px;
}
/* lit glass (glass.css), the map in a dark well inside it */
.frame {
  width: var(--closed);
  height: var(--closed);
  --r: 16px;
  --k: 16px;
  transition:
    width 0.28s cubic-bezier(0.3, 0, 0.2, 1),
    height 0.28s cubic-bezier(0.3, 0, 0.2, 1);
}
.open .frame {
  width: var(--open);
  height: var(--open);
}
.map {
  position: absolute;
  inset: 6px;
  overflow: hidden;
  border: 1px solid #5a4c8c;
  border-radius: 11px;
  background: radial-gradient(circle, #24184a, #0d0920 75%);
  box-shadow: inset 0 0 12px #000000bb;
}
.minimap {
  display: block;
  width: 100%;
  height: 100%;
}
.open .minimap {
  width: calc(100% - 30px);
}
.name {
  position: absolute;
  top: 10px;
  left: 13px;
  z-index: 1;
  max-width: calc(100% - 26px);
  overflow: hidden;
  color: #f1eefa;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.15;
  white-space: nowrap;
  text-overflow: ellipsis;
  text-shadow:
    0 0 6px #000000,
    0 0 3px #000000;
  pointer-events: none;
}
.name small {
  display: block;
  color: #bdb5d4;
  font-size: 9px;
  font-weight: normal;
}
.open .name {
  font-size: 14px;
}
.rail {
  position: absolute;
  right: 10px;
  bottom: 12px;
  z-index: 2;
}
/* the buttons slide out of its edge, and tuck back in */
.pills {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 6px;
  pointer-events: none;
}
.pill {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 14px 0 4px;
  border-radius: 20px;
  font: inherit;
  font-size: 12.5px;
  white-space: nowrap;
  cursor: pointer;
  opacity: 0;
  transform: translateX(-70px);
  transition:
    opacity 0.18s,
    transform 0.26s cubic-bezier(0.3, 0, 0.2, 1);
}
.pill:nth-child(2) {
  transition-delay: 40ms;
}
.pill:nth-child(3) {
  transition-delay: 80ms;
}
.pill:nth-child(4) {
  transition-delay: 120ms;
}
.open .pills {
  pointer-events: auto;
}
.open .pill {
  opacity: 1;
  transform: none;
}
.pill:focus-visible {
  outline: 2.5px solid var(--o8-brand-300);
  outline-offset: 2px;
}
.disc {
  width: 30px;
  height: 30px;
  color: #ffffff;
}
.disc.yours {
  --c: var(--o8-yellow);
}
.disc svg,
.disc .small-icon,
.disc :deep(.map-icon) {
  width: 18px;
  height: 18px;
}
.word {
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.n {
  margin-left: 2px;
  color: #bdb5d4;
  font-weight: normal;
}
@media (prefers-reduced-motion: reduce) {
  .frame,
  .pill {
    transition: none;
  }
}
</style>
