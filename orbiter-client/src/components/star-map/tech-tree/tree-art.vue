<template>
  <!-- One picture on "How planets grow": a drawing from assets/art/, a planet of a class (its colors
       and surface, as the map draws it), the Orbiter 8 with a part fitted (sdk/ship-art.js), or a
       planet's siege layers with one lit. -->
  <img v-if="art" class="tree-art" :src="art" alt="" draggable="false" />
  <svg v-else-if="planet != null" class="tree-art" viewBox="-60 -60 120 120" aria-hidden="true">
    <defs>
      <radialGradient :id="uid + 'g'" cx="32%" cy="30%" r="75%">
        <stop offset="0%" :stop-color="colors.light" />
        <stop offset="45%" :stop-color="colors.mid" />
        <stop offset="100%" :stop-color="colors.dark" />
      </radialGradient>
      <clipPath :id="uid + 'c'"><circle r="10" /></clipPath>
    </defs>
    <g :transform="`scale(${planet === 6 ? 3.2 : 4})`">
      <ellipse v-if="planet === 6" rx="17" ry="4.2" fill="none" stroke="#e5cfff" stroke-width="1.2" opacity="0.55" transform="rotate(-18)" />
      <circle r="10" :fill="`url(#${uid}g)`" stroke="#ffffff44" stroke-width="0.3" />
      <!-- eslint-disable-next-line vue/no-v-html -- the surfaces are the game's own SVG, not user content -->
      <g :clip-path="`url(#${uid}c)`" v-html="surface" />
      <path v-if="planet === 6" d="M-16.2 -0.2A17 4.2 0 0 0 16.2 0.2" fill="none" stroke="#e5cfff" stroke-width="1.2" opacity="0.55" transform="rotate(-18)" />
    </g>
  </svg>
  <!-- eslint-disable-next-line vue/no-v-html -- the SDK's ship drawing, from numbers only -->
  <svg v-else-if="ship" class="tree-art" :viewBox="SHIP_ART_VIEWBOX" aria-hidden="true" v-html="shipParts" />
  <svg v-else-if="layer" class="tree-art" viewBox="-60 -60 120 120" aria-hidden="true">
    <g :opacity="dim('platforms')">
      <circle r="55" fill="none" stroke="#b9a6d6" stroke-width="0.8" stroke-dasharray="2 3" />
      <g v-for="a in [-60, 60, 180]" :key="a" :transform="`rotate(${a}) translate(55 0)`">
        <rect x="-6" y="-1.6" width="12" height="3.2" rx="1" fill="#b9a6d6" />
        <rect x="-1.8" y="-3.4" width="3.6" height="6.8" rx="1" fill="#e5cfff" />
      </g>
    </g>
    <g :opacity="dim('moons')">
      <circle r="44" fill="none" stroke="#ffd65c" stroke-width="0.6" stroke-dasharray="1 3" />
      <g v-for="a in [-120, 20]" :key="a" :transform="`rotate(${a}) translate(44 0)`">
        <circle r="4.5" fill="#c3b3da" />
        <path d="M0 -4.5V-9" stroke="#ffd65c" stroke-width="1.6" />
      </g>
    </g>
    <circle r="35" fill="#7fd4ff14" stroke="#7fd4ff" stroke-width="2.4" :opacity="dim('shield')" />
    <circle r="29" fill="none" stroke="#c3b3da" stroke-width="3.6" stroke-dasharray="7 2" :opacity="dim('armor')" />
    <g :opacity="dim('weapons')">
      <circle r="23.5" fill="none" stroke="#5cffc8" stroke-width="0.8" />
      <path v-for="a in [0, 45, 90, 135, 180, 225, 270, 315]" :key="a" :transform="`rotate(${a})`" d="M21 0H27" stroke="#5cffc8" stroke-width="2" stroke-linecap="round" />
    </g>
    <circle r="19" :fill="`url(#${uid}h)`" :opacity="dim('hull')" />
    <defs>
      <radialGradient :id="uid + 'h'" cx="32%" cy="30%" r="75%">
        <stop offset="0%" stop-color="#f4eefc" />
        <stop offset="50%" stop-color="#9a8fb2" />
        <stop offset="100%" stop-color="#352d4f" />
      </radialGradient>
    </defs>
  </svg>
</template>

<script>
import { PLANET_COLORS } from '@/libs/palette'
import { PLANET_SURFACES } from '@/components/assets/planet-surfaces'
import { shipArtParts, SHIP_ART_VIEWBOX } from '@orbiter8/sdk/ship-art'

let next = 0

export default {
  name: 'TreeArt',
  props: {
    /** A drawing's URL (assets/art/). */
    art: { type: String, default: null },
    /** A planet class, 0–9. */
    planet: { type: Number, default: null },
    /** A loadout to fit the Orbiter 8 with. */
    ship: { type: Object, default: null },
    /** A siege layer's id, lit among the others (libs/grow-guide.js, DEFENSE_LAYERS). */
    layer: { type: String, default: null }
  },
  data() {
    return { uid: `tt${next++}`, SHIP_ART_VIEWBOX }
  },
  computed: {
    colors() {
      return PLANET_COLORS[this.planet] ?? PLANET_COLORS[1]
    },
    surface() {
      return PLANET_SURFACES[this.planet] ?? ''
    },
    shipParts() {
      // only numbers go in: the drawing is the SDK's own
      const loadout = { railguns: 0, missiles: 0, pointDefense: 0, drones: 0, repairBots: 0, armor: 0, shields: 0, ...this.ship }
      return shipArtParts({ range: 1, bays: 5, rangeLost: 0, baysLost: 0, loadout }, false, this.uid)
    }
  },
  methods: {
    dim(id) {
      return this.layer === 'all' || this.layer === id ? 1 : 0.28
    }
  }
}
</script>

<style scoped>
.tree-art {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
  user-select: none;
}
</style>
