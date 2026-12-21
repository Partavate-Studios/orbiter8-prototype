<template>
  <!-- You: call sign, ship, credits and cargo, in the pilot card's striped purple frame. Two things to
       press (Koda, 2026-11-21: you as an identity, not only your ship): you (the round button and your
       call sign) open your info card; your ship's name selects your ship (Space). Under the names,
       every cargo hold, one cell each, filled in its good's color; it opens the full list. -->
  <div class="pilot-plate" :class="{ strip }">
    <div class="frame g-fr">
      <!-- the ship is the thing in the world: its picture (stamped from the 3D ship, lit as the gem is:
           dev/stamps) and its name go to it; the pilot's name, smaller, to the pilot's card -->
      <button v-if="!strip" type="button" class="me g-med g-halo" title="Your ship (Space)" aria-label="Your ship" @click="press('my-ship')">
        <img :src="shipStamp" alt="" />
      </button>
      <div class="who">
        <button type="button" class="name" title="Your ship (Space)" :style="{ fontSize: shipName.size + 'px' }" @click="press('my-ship')">{{ shipName.text }}</button>
        <button type="button" class="ship" title="You: your info card" @click="press('me')"><span class="g-cap">Pilot</span> {{ callsign.text }}</button>
      </div>
      <span class="credits">
        <svg class="coin" viewBox="-10 -10 20 20" aria-hidden="true"><path d="M0 -8L7 -1L0 8L-7 -1Z" /><path d="M-7 -1H7M-3 -1L0 -8L3 -1L0 8Z" /></svg>
        <span><b>{{ avatar.credits.toLocaleString('en-US') }}&cent;</b><small class="g-cap">Credits</small></span>
      </span>
      <!-- every hold, one cell each, in its good's color (round 2, item 6) -->
      <button
        type="button"
        class="cargo"
        :aria-expanded="open ? 'true' : 'false'"
        :title="'Cargo: ' + used + ' of ' + holds + ' holds in use. Every good aboard'"
        @click="toggle"
      >
        <svg class="holds" :width="holdsWidth" :height="HOLDS_H" :viewBox="`0 0 ${holdsWidth} ${HOLDS_H}`" aria-hidden="true">
          <hold-grid :total="holds" :segments="segments" :width="holdsWidth" :height="HOLDS_H" />
        </svg>
        <span class="count">Cargo {{ used }}/{{ holds }}</span>
      </button>
      <i class="g-edge b" aria-hidden="true" /><i class="g-jewel b" aria-hidden="true" />
    </div>
    <!-- every good aboard and the empty holds -->
    <ul v-if="open" class="cargo-list">
      <li v-for="part in parts" :key="part.name">
        <i :style="{ background: part.color }" /><span>{{ part.name }}</span><b>{{ part.units.toLocaleString('en-US') }}</b>
      </li>
      <li v-if="otherHolds"><i :style="{ background: TEXT_3 }" /><span>Parts and repairs</span><b>{{ otherHolds }}</b></li>
      <li><i class="empty" /><span>Empty holds</span><b>{{ empty }}</b></li>
    </ul>
  </div>
</template>

<script>
import { mapState } from 'pinia'
import { cargoLines, emptyHolds } from '@orbiter8/sdk/game/trade'
import { useGameStateStore } from '@/stores/gamestate'
import { fitText } from '@/libs/fit-text'
import { goodColor, TEXT_2, TEXT_3 } from '@/libs/palette'
import { otherHolds, shipHolds } from '@/libs/goods'
import shipStamp from '@/assets/art/ship-stamp.png'
import HoldGrid from './hold-grid.svg.vue'

// The holds' row, in pixels: wide and low, so 250 holds still show one by one (about 2 px each).
const HOLDS_W = 152
const HOLDS_W_STRIP = 250
const HOLDS_H = 13

export default {
  name: 'PilotPlate',
  components: { HoldGrid },
  props: {
    /** A phone's full-width strip: no my-ship button (it's a tab). */
    strip: { type: Boolean, default: false }
  },
  emits: ['my-ship', 'me'],
  data() {
    return { open: false, HOLDS_H, TEXT_3, shipStamp }
  },
  computed: {
    ...mapState(useGameStateStore, ['avatar', 'goods']),
    // Names are the players': shrunk to fit, then cut (libs/fit-text.js).
    callsign() {
      return fitText(this.avatar.name ?? '', 12, this.strip ? 110 : 96)
    },
    shipName() {
      return fitText(this.avatar.ship?.name ?? '', 17, this.strip ? 150 : 128)
    },
    holds() {
      return this.avatar.ship?.holds ?? 0
    },
    empty() {
      return this.avatar.ship ? emptyHolds(this.avatar.ship) : 0
    },
    used() {
      return this.holds - this.empty
    },
    holdsWidth() {
      return this.strip ? HOLDS_W_STRIP : HOLDS_W
    },
    segments() {
      return this.avatar.ship ? shipHolds(this.avatar.ship, goodColor, { text2: TEXT_2, text3: TEXT_3 }) : []
    },
    /** Holds in use for other things: fitted parts, and holds lost to damage. */
    otherHolds() {
      return otherHolds(this.avatar.ship).other
    },
    /** What's aboard: each good in its color (colonists lavender; they ride 100 to a hold). */
    parts() {
      const ship = this.avatar.ship
      if (!ship) return []
      const names = this.goods ?? []
      return cargoLines(ship, names).map((line) => {
        const id = names.indexOf(line.name)
        return {
          name: line.name,
          units: line.units,
          holds: id >= 0 ? line.units : Math.ceil(line.units / 100),
          color: id >= 0 ? goodColor(id) : TEXT_2
        }
      })
    }
  },
  methods: {
    press(what) {
      this.o8audio.playEffect('click')
      this.$emit(what)
    },
    toggle() {
      this.o8audio.playEffect('click')
      this.open = !this.open
    }
  }
}
</script>

<style scoped>
.pilot-plate {
  position: relative;
  width: 318px;
  text-align: left;
}
.pilot-plate.strip {
  width: auto;
}
.frame {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas:
    'me who credits'
    'me cargo cargo';
  align-items: center;
  gap: 2px 10px;
  padding: 8px 14px 9px 10px;
  /* lit glass in the pilot's purple (glass.css) */
  --c: #8b5cf6;
  --r: 18px;
}
.strip .frame {
  padding: 5px 12px 7px;
  --r: 14px;
  --k: 16px;
}
.me {
  grid-area: me;
  --c: #8b5cf6;
  width: 46px;
  height: 46px;
  padding: 0;
  cursor: pointer;
}
.me img {
  width: 36px;
  height: 36px;
  filter: drop-shadow(0 1px 2px #000000aa);
}
.who {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.who {
  grid-area: who;
  gap: 2px;
}
.strip .frame {
  grid-template-areas:
    'who credits'
    'cargo cargo';
  grid-template-columns: minmax(0, 1fr) auto;
}
.who button {
  align-self: flex-start;
  max-width: 100%;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}
.who button:hover {
  text-decoration: underline;
  text-decoration-color: #b9a0ff;
  text-underline-offset: 3px;
}
.who button:focus-visible {
  outline: 2.5px solid var(--o8-brand-300);
  outline-offset: 2px;
}
.who .name {
  color: #ffffff;
}
.who .ship {
  color: #c3b3da;
  font-size: 12px;
}
.who .ship .g-cap {
  margin-right: 3px;
  font-size: 8.5px;
}
/* a readout: a lit divider, the gem, the number over its name */
.credits {
  grid-area: credits;
  justify-self: end;
  position: relative;
  display: flex;
  align-items: center;
  gap: 7px;
  padding-left: 12px;
  --c: #ebff99;
}
.credits::before {
  content: '';
  position: absolute;
  left: 0;
  top: -2px;
  bottom: -2px;
  width: 1.5px;
  background: linear-gradient(180deg, transparent, #cdbfff, transparent);
}
.credits b {
  display: block;
  color: #ffffff;
  font-size: 17px;
  font-weight: 500;
  line-height: 1.05;
  text-shadow: 0 0 10px #ccff0044;
}
.credits small {
  display: block;
  font-size: 8.5px;
}
.coin {
  flex: none;
  width: 18px;
  height: 18px;
  filter: drop-shadow(0 0 4px #ccff00aa);
}
.coin path:first-child {
  fill: #ccff00;
}
.coin path + path {
  fill: none;
  stroke: #1b153188;
  stroke-width: 1;
  stroke-linejoin: round;
}
.strip .credits small {
  display: none;
}
.cargo {
  grid-area: cargo;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: -3px -4px;
  padding: 3px 4px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: #c3b3da;
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.cargo:hover {
  background: #ffffff14;
  color: #ffffff;
}
.count {
  white-space: nowrap;
}
.holds {
  display: block;
  flex: none;
}
.cargo-list {
  position: absolute;
  top: 100%;
  right: 0;
  z-index: 2;
  min-width: 190px;
  margin: 4px 0 0;
  padding: 8px 12px;
  list-style: none;
  border: 1.5px solid #8b5cf6b8;
  border-radius: 12px;
  background: linear-gradient(180deg, #1f173cf7, #0d0920f7);
  box-shadow:
    0 0 14px #8b5cf655,
    inset 0 0 16px #8b5cf622;
  color: #e6dcf5;
  font-size: 13px;
}
.cargo-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 0;
}
.cargo-list i {
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 2px;
}
.cargo-list i.empty {
  border: 1px solid #c3b3da88;
  box-sizing: border-box;
}
.cargo-list span {
  flex: 1;
}
.cargo-list b {
  color: #ffffff;
  font-weight: normal;
}
</style>
