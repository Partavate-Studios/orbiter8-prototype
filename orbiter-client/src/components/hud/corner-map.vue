<template>
  <!-- The in-world HUD's bottom left corner (docs/mockups/in-world-ui, mockup A; Koda, 2026-12-20 and
       2026-12-21): the system's minimap, small until the pointer is on it. Small, it only says where
       you're looking (bold orbits, the view as a filled box; no planets). Then it grows: the star's
       name at its top is the button that selects the star, its zoom rail shows inside it, and two
       gems slide out of its edge (the galaxy map, and the list of everything here with its count).
       When the pointer leaves, after a moment, they tuck away again. Keyboard focus and a tap open it too. -->
  <div class="corner-map" :class="{ open }" @pointerenter="enter" @pointerleave="hideSoon" @focusin="show" @focusout="hideSoon">
    <div class="frame g-fr" @click="tap">
      <i class="g-edge" aria-hidden="true" /><i class="g-jewel" aria-hidden="true" />
      <div class="map">
        <svg v-if="mapDataLoaded" class="minimap" viewBox="-56 -56 112 112"><minimap :plain="!open" /></svg>
      </div>
      <button type="button" class="star" :tabindex="open ? 0 : -1" :title="'The center: ' + starName + ' (star system ' + currentStarSystemId + ')'" @click.stop="open ? $emit('star') : tap()">
        <i class="sun" :style="{ background: starTint, boxShadow: '0 0 7px ' + starTint }" aria-hidden="true" />
        <span>{{ systemName }}</span>
        <small v-if="open">System {{ currentStarSystemId }}</small>
      </button>
      <zoom-rail v-if="open" class="rail" :height="OPEN - 60" @click.stop />
    </div>
    <div class="gems" :aria-hidden="open ? undefined : 'true'">
      <button type="button" class="gem g-med g-halo" :tabindex="open ? 0 : -1" title="Everything in this system (O)" aria-label="Everything in this system" @click="$emit('menu', 'objects')">
        <small-icon name="all" /><b class="g-count">{{ count }}</b>
      </button>
      <button type="button" class="gem g-med g-halo" :tabindex="open ? 0 : -1" title="Galaxy map: jump to another star (M)" aria-label="Galaxy map" @click="$emit('jump')">
        <map-icon />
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
  emits: ['jump', 'star', 'menu'],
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
  gap: 12px;
}
/* lit glass (glass.css); the map fills it */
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
  inset: 0;
  overflow: hidden;
  border-radius: calc(var(--r) - 1.5px);
  background: radial-gradient(circle, #2a1c56, #0d0920 78%);
}
.minimap {
  display: block;
  width: 100%;
  height: 100%;
}
/* (the minimap's own box and border: the glass is its box here) */
.minimap :deep(.back) {
  display: none;
}
/* the star's name: at the map's top, and (open) the button to the star */
.star {
  position: absolute;
  top: 5px;
  left: 6px;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: calc(100% - 12px);
  height: 20px;
  padding: 0 7px 0 4px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: none;
  color: #f1eefa;
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  text-shadow:
    0 0 6px #000000,
    0 0 3px #000000;
  cursor: pointer;
}
.star span {
  overflow: hidden;
  text-overflow: ellipsis;
}
.star small {
  color: #bdb5d4;
  font-size: 10px;
  font-weight: normal;
}
.sun {
  flex: none;
  width: 9px;
  height: 9px;
  border-radius: 50%;
}
.open .star {
  top: 8px;
  left: 8px;
  height: 30px;
  padding: 0 12px 0 8px;
  gap: 8px;
  border-color: #b9a0ff88;
  border-radius: 15px;
  background: linear-gradient(180deg, #2a2150ee, #171033ee);
  box-shadow: 0 0 10px #7b4fe655;
  font-size: 14px;
  text-shadow: none;
}
.open .star:hover {
  border-color: #ffffff;
}
.open .sun {
  width: 14px;
  height: 14px;
}
.star:focus-visible,
.gem:focus-visible {
  outline: 2.5px solid var(--o8-brand-300);
  outline-offset: 2px;
}
.rail {
  position: absolute;
  right: 8px;
  bottom: 10px;
  z-index: 2;
}
/* the gems slide out of its edge, and tuck back in */
.gems {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-bottom: 8px;
  pointer-events: none;
}
.gem {
  width: 42px;
  height: 42px;
  padding: 0;
  color: #ffffff;
  cursor: pointer;
  opacity: 0;
  transform: translateX(-60px) scale(0.6);
  transition:
    opacity 0.18s,
    transform 0.26s cubic-bezier(0.3, 0, 0.2, 1);
}
.gem:nth-child(2) {
  transition-delay: 40ms;
}
.open .gems {
  pointer-events: auto;
}
.open .gem {
  opacity: 1;
  transform: none;
}
.gem .small-icon,
.gem :deep(.map-icon) {
  width: 22px;
  height: 22px;
}
@media (prefers-reduced-motion: reduce) {
  .frame,
  .gem {
    transition: none;
  }
}
</style>
