<template>
  <!-- The in-world HUD's bottom left corner (docs/mockups/in-world-ui, mockup A; Koda, 2026-12-20): the
       system's minimap, small until the pointer is on it. Then it grows, its zoom rail shows inside it,
       and three buttons slide out of its edge (the galaxy map, the center, your ship). When the pointer
       leaves, after a moment, they tuck away again. Keyboard focus opens it the same way. -->
  <div class="corner-map" :class="{ open }" @pointerenter="show" @pointerleave="hideSoon" @focusin="show" @focusout="hideSoon">
    <div class="frame">
      <span class="name">{{ systemName }}</span>
      <svg v-if="mapDataLoaded" class="minimap" viewBox="-56 -56 112 112"><minimap /></svg>
      <zoom-rail v-if="open" class="rail" :height="OPEN - 40" />
    </div>
    <div class="pills" :aria-hidden="open ? undefined : 'true'">
      <button type="button" class="pill" :tabindex="open ? 0 : -1" title="Galaxy map: jump to another star (M)" @click="$emit('jump')">
        <span class="disc"><map-icon /></span><span class="word">Galaxy</span>
      </button>
      <button type="button" class="pill" :tabindex="open ? 0 : -1" :title="'The center: ' + starName" @click="$emit('star')">
        <span class="disc">
          <svg viewBox="-32 -32 64 64" aria-hidden="true"><tinted :tint="starTint"><star-icon /></tinted></svg>
        </span>
        <span class="word">{{ starName }}</span>
      </button>
      <button type="button" class="pill" :tabindex="open ? 0 : -1" title="My ship (Space)" @click="$emit('my-ship')">
        <span class="disc yours">
          <svg viewBox="-32 -32 64 64" aria-hidden="true"><tinted :tint="YOU"><avatar-icon /></tinted></svg>
        </span>
        <span class="word">My ship</span>
      </button>
    </div>
  </div>
</template>

<script>
import { mapState } from 'pinia'
import { STAR_KEY } from '@orbiter8/sdk/system'
import { useStarMapStore } from '@/stores/starmap'
import { HUD_TINT } from '@/libs/palette'
import Minimap from '@/components/star-map/hud/minimap.svg'
import StarIcon from '@/components/star-map/hud/icons/star-icon.svg'
import AvatarIcon from '@/components/star-map/hud/icons/avatar-icon.svg'
import Tinted from '@/components/star-map/hud/icons/tinted.svg.vue'
import ZoomRail from './zoom-rail.vue'
import MapIcon from './map-icon.svg.vue'
import { starTint } from './system-block.vue'

// Its size open (CSS pixels: --open below), and how long it waits before tucking away (ms).
const OPEN = 216
const TUCK_MS = 450

export default {
  name: 'CornerMap',
  components: { Minimap, StarIcon, AvatarIcon, Tinted, ZoomRail, MapIcon },
  emits: ['jump', 'star', 'my-ship'],
  data() {
    return { open: false, OPEN, YOU: HUD_TINT.you }
  },
  computed: {
    ...mapState(useStarMapStore, ['currentStarSystemName', 'mapDataLoaded', 'systemObjects']),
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
    hideSoon(event) {
      // (focus moving between its own buttons isn't leaving it)
      if (event?.type === 'focusout' && this.$el.contains(event.relatedTarget)) return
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
.frame {
  position: relative;
  width: var(--closed);
  height: var(--closed);
  box-sizing: border-box;
  border: 1.5px solid #5a4c8c;
  border-radius: 16px;
  background: #12052aee;
  box-shadow: 0 0 0 1px #08061499, inset 0 0 18px #b9a0ff1c;
  overflow: hidden;
  transition:
    width 0.24s cubic-bezier(0.2, 0.7, 0.2, 1),
    height 0.24s cubic-bezier(0.2, 0.7, 0.2, 1),
    border-color 0.2s;
}
.open .frame {
  width: var(--open);
  height: var(--open);
  border-color: #8f7fd0;
}
.name {
  position: absolute;
  top: 5px;
  left: 9px;
  z-index: 1;
  max-width: calc(100% - 18px);
  overflow: hidden;
  font-size: 11px;
  color: #c3b3da;
  white-space: nowrap;
  text-overflow: ellipsis;
  pointer-events: none;
}
.minimap {
  position: absolute;
  left: 4px;
  bottom: 4px;
  width: calc(100% - 8px);
  height: calc(100% - 22px);
}
.open .minimap {
  width: calc(100% - 46px);
}
.rail {
  position: absolute;
  right: 6px;
  bottom: 12px;
}
/* the three buttons slide out of its edge, and tuck back in */
.pills {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 4px;
  pointer-events: none;
}
.pill {
  display: flex;
  align-items: center;
  gap: 9px;
  height: 40px;
  padding: 0 16px 0 4px;
  border: 1.5px solid #5a4c8c;
  border-radius: 20px;
  background: #1b1240ee;
  color: #e6dcf5;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  opacity: 0;
  transform: translateX(-24px) scaleX(0.6);
  transform-origin: left center;
  transition:
    opacity 0.16s,
    transform 0.2s cubic-bezier(0.2, 0.7, 0.2, 1),
    background 0.15s;
}
.pill:nth-child(2) {
  transition-delay: 0.03s;
}
.pill:nth-child(3) {
  transition-delay: 0.06s;
}
.open .pills {
  pointer-events: auto;
}
.open .pill {
  opacity: 1;
  transform: none;
}
.pill:hover {
  background: #2c1f60ee;
  border-color: #8f7fd0;
}
.pill:focus-visible {
  outline: 2.5px solid var(--o8-brand-300);
  outline-offset: 2px;
}
.disc {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1.5px solid #5a4c8c;
  border-radius: 50%;
  background: #12052a;
}
.disc.yours {
  border-color: #ccff0088;
}
.disc svg {
  width: 24px;
  height: 24px;
}
.disc :deep(.map-icon) {
  width: 20px;
  height: 20px;
}
.word {
  max-width: 120px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
@media (prefers-reduced-motion: reduce) {
  .frame,
  .pill {
    transition: none;
  }
}
</style>
