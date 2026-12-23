<template>
  <!-- Minerva, at the top of the screen: your link to the network, and the activity window (Koda,
       2026-11-21: one small window of icons for what you have going on; docs/ui-plan.md 4.4 and mockup 9).
       Her face, then an icon for each thing under way with a ring for how far along: filled for what
       keeps you busy, outlined for what's only waiting, pink for what needs you. Pointing at one (or
       focusing it) shows its line. The session sits at the end, in lavender. Pressing her opens her menu. -->
  <div class="minerva-plate g-fr" :class="{ compact, low, needs: needsYou, 'g-needs': needsYou }">
    <i v-if="low" class="g-edge" aria-hidden="true" /><i v-if="low" class="g-jewel lens" aria-hidden="true" />
    <button type="button" class="her" title="Minerva: your link to the network (N)" aria-label="Minerva: your link to the network" @click="$emit('open')">
      <minerva-face :state="mood" :size="compact ? 46 : 58" />
    </button>
    <!-- a message from her: the only way her messages open (stores/messages.js) -->
    <button v-if="unread" type="button" class="letters" :title="unread === 1 ? 'Minerva has a message for you' : `Minerva has ${unread} messages for you`" :aria-label="`Messages from Minerva: ${unread} unread`" @click="readLetters">
      <small-icon name="message" /><b>{{ unread }}</b>
    </button>
    <span v-if="doing && !compact" class="doing">{{ doing.words }} <b>{{ doing.name }}</b></span>
    <button v-for="item in shown" :key="item.id" type="button" class="activity" :class="[item.kind, { full: item.full }]" :aria-label="line(item)" @click="press(item)">
      <svg class="ring" viewBox="-20 -20 40 40" aria-hidden="true">
        <circle r="18" class="track" />
        <circle v-if="item.part != null" r="18" class="done" :stroke-dasharray="`${item.part * 113.1} 113.1`" transform="rotate(-90)" />
      </svg>
      <small-icon :name="item.icon" />
      <span class="tip" role="tooltip">{{ line(item) }}</span>
    </button>
    <span v-if="more" class="more">+{{ more }}</span>
    <button type="button" class="session" :class="{ off: !session }" :title="session ? 'Your session: moves go through without asking' : 'No session: each move asks your wallet'" @click="$emit('open')">
      <small-icon name="session" /><span v-if="!compact || session">{{ session ?? 'No session' }}</span>
    </button>
    <!-- the network: a lamp while the map loads, a lamp while the game's data does, and the block she's on -->
    <span v-if="low" class="net" :title="'The network: block ' + blockId">
      <span class="lamps"><i :class="{ on: isLoading }" /><i :class="{ on: gameDataLoading }" /></span>
      <small>{{ blockId }}</small>
    </span>
  </div>
</template>

<script>
import { mapState } from 'pinia'
import { useStarMapStore } from '@/stores/starmap'
import { useUIStore } from '@/stores/ui'
import { usePlayerStore } from '@/stores/player'
import { useTransactionsStore } from '@/stores/transactions'
import { useChainStore } from '@/stores/chain'
import { useGameStateStore } from '@/stores/gamestate'
import { useMessagesStore } from '@/stores/messages'
import { activities, sessionLeft } from '@/libs/activities'
import MinervaFace from '@/components/minerva/minerva-face.vue'
import SmallIcon from './small-icon.vue'

/** How many icons fit before the rest become a count. */
const SHOWN = 6

export default {
  name: 'MinervaPlate',
  components: { MinervaFace, SmallIcon },
  props: {
    /** A phone: smaller, under the pilot strip. */
    compact: { type: Boolean, default: false },
    /** At the bottom middle of the screen (the in-world HUD): her lines open above her, and she shows the network. */
    low: { type: Boolean, default: false },
    /** The clock, ticking by the second while something counts down (hud-overlay.vue). */
    now: { type: Number, required: true }
  },
  emits: ['open'],
  computed: {
    ...mapState(useTransactionsStore, { transactions: 'items' }),
    ...mapState(useChainStore, ['connectionLost', 'blockId', 'chainId', 'account']),
    ...mapState(useMessagesStore, ['unread', 'items']),
    ...mapState(useStarMapStore, ['systemObjects', 'myShipId', 'isLoading']),
    ...mapState(useGameStateStore, ['gameDataLoading']),
    player() {
      return usePlayerStore()
    },
    all() {
      return activities({ player: this.player, transactions: this.transactions, now: this.now, myShip: this.systemObjects[this.myShipId] })
    },
    shown() {
      return this.all.slice(0, this.compact ? 4 : SHOWN)
    },
    more() {
      return this.all.length - this.shown.length
    },
    needsYou() {
      return this.all.some((item) => item.kind === 'needs' || item.kind === 'failed')
    },
    session() {
      return sessionLeft(this.player)
    },
    /** Where you are, in a line (docs/mockups/in-world-ui: "Docked at the I.S.S."). */
    doing() {
      const ship = this.systemObjects[this.myShipId]
      if (!ship) return null
      const station = ship.dock?.station != null ? this.systemObjects[ship.dock.station] : null
      if (station) return { words: useUIStore().menuState.tradeMenu ? 'Trading at' : 'Docked at', name: station.name }
      const around = this.systemObjects[ship.orbiting]
      return around ? { words: 'Orbiting', name: around.name } : null
    },
    /** Her face says the most pressing thing (docs/archive/briefs/minerva-face.md). */
    mood() {
      if (this.connectionLost) return 'offline'
      const kinds = this.all.map((item) => item.kind + ':' + item.icon)
      if (kinds.some((k) => k === 'needs:wallet')) return 'waiting'
      if (kinds.some((k) => k === 'needs:siege')) return 'alert'
      if (kinds.some((k) => k.startsWith('failed'))) return 'annoyed'
      if (kinds.some((k) => k === 'busy:go')) return 'thinking'
      if (kinds.some((k) => k === 'wait:scan')) return 'scanning'
      return 'idle'
    }
  },
  watch: {
    // (her messages are kept per pilot: the ones of whoever is playing)
    account: {
      immediate: true,
      handler(account) {
        useMessagesStore().ensure(this.chainId, account)
      }
    }
  },
  methods: {
    /** Her menu, open on the newest unread message. */
    readLetters() {
      this.o8audio?.playEffect('click')
      const newest = this.items.find((item) => !item.read)
      if (newest) useUIStore().openMessage(newest.id)
    },
    /** "Selling 3 Helium-3 at I.S.S. · on its way" */
    line(item) {
      return [item.words, item.where, item.left].filter(Boolean).join(' · ')
    },
    /** An activity leads to its thing: the section being mined, the planet building, the siege feed. */
    press(item) {
      this.o8audio?.playEffect('click')
      const ui = useUIStore()
      if (item.select && this.systemObjects[item.select]) {
        ui.closeMenu()
        ui.selectSprite(item.select)
      } else if (item.menu) ui.openMenu(item.menu)
      else this.$emit('open')
    }
  }
}
</script>

<style scoped>
.minerva-plate {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 52px;
  padding: 0 14px 0 4px;
  /* lit glass (glass.css); something needs you: the whole frame goes pink (g-needs) */
  --r: 26px;
  --k: 18px;
}
.doing {
  padding: 0 6px 0 2px;
  color: #bdb5d4;
  font-size: 12.5px;
  white-space: nowrap;
}
.doing b {
  color: #f1eefa;
  font-weight: 500;
}
.her :deep(svg),
.her :deep(img) {
  filter: drop-shadow(0 0 5px #b9a0ffcc);
}
button {
  font: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
button:focus-visible {
  outline: 2.5px solid var(--o8-brand-300);
  outline-offset: 2px;
}
.her {
  display: grid;
  place-items: center;
  width: 62px;
  height: 49px;
  padding: 0;
  border: 0;
  border-radius: 24px;
  background: none;
  /* under 80 px her face is drawn closer and reaches past its box: the button cuts her tufts off
     at the plate's inner edge (the plate itself can't clip, or the activities' tips below it would go
     too) */
  overflow: hidden;
}
.her:hover {
  background: #ffffff14;
}
/* a message from her: a lit lavender envelope and how many (lavender: for you to read, not urgent) */
.letters {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 34px;
  padding: 0 11px 0 9px;
  border: 1.5px solid var(--o8-glass-edge, #e2d8ff);
  border-radius: 17px;
  background: linear-gradient(180deg, #b49bff, #7b4fe6 55%, #5631c4);
  box-shadow: 0 0 14px #b9a0ff99;
  color: #fff;
  font: inherit;
  font-size: 14px;
  cursor: pointer;
  animation: letters-glow 2.4s ease-in-out infinite;
}
.letters .small-icon {
  width: 18px;
  height: 18px;
}
.letters:hover {
  filter: brightness(1.12);
}
@keyframes letters-glow {
  50% {
    box-shadow: 0 0 22px #d4c2ffcc;
  }
}
@media (prefers-reduced-motion: reduce) {
  .letters {
    animation: none;
  }
}
/* one thing under way: its icon in a ring */
.activity {
  position: relative;
  flex: none;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  color: #d9ccf5;
}
.activity .small-icon {
  position: relative;
  width: 17px;
  height: 17px;
}
.ring {
  position: absolute;
  inset: 0;
  width: 40px;
  height: 40px;
}
.ring circle {
  fill: none;
  stroke-width: 2.4;
}
.ring .track {
  stroke: #ffffff26;
}
.ring .done {
  stroke: #b9a0ff;
  stroke-linecap: round;
}
/* keeps you busy: filled */
.activity.busy {
  color: #ffffff;
}
.activity.busy::before {
  content: '';
  position: absolute;
  inset: 5px;
  border-radius: 50%;
  background: var(--o8-brand-500, #7b4fe6);
}
.activity.busy .done {
  stroke: #ffffff;
}
/* needs you, or failed: pink */
.activity.needs .track,
.activity.failed .track,
.activity.full .track {
  stroke: var(--o8-pink-light);
}
.activity.needs {
  color: var(--o8-pink-light);
}
.activity.failed {
  color: #1b1531;
}
.activity.failed::before {
  content: '';
  position: absolute;
  inset: 5px;
  border-radius: 50%;
  background: var(--o8-pink-light);
}
/* its line, when pointed at or focused */
.tip {
  position: absolute;
  top: 48px;
  left: 50%;
  z-index: 2;
  display: none;
  transform: translateX(-50%);
  padding: 7px 12px;
  border: 1.5px solid #b9a0ffb8;
  border-radius: 10px;
  background: linear-gradient(180deg, #1f173c, #0d0920);
  box-shadow: 0 0 12px #7b4fe655;
  color: #e6dcf5;
  font-size: 12.5px;
  white-space: nowrap;
  pointer-events: none;
}
.low .tip {
  top: auto;
  bottom: 50px;
}
.net {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  margin-left: 2px;
  padding-left: 10px;
  border-left: 1.5px solid transparent;
  border-image: linear-gradient(180deg, transparent, #b9a0ff, transparent) 1;
  color: #9088aa;
}
.net small {
  font-size: 9.5px;
  letter-spacing: 0.5px;
}
.lamps {
  display: flex;
  gap: 4px;
}
.lamps i {
  width: 7px;
  height: 7px;
  box-sizing: border-box;
  border: 1px solid #7d6bc0;
  border-radius: 50%;
}
.lamps i.on {
  border-color: #ffffff;
  background: #ffffff;
  box-shadow: 0 0 6px #b9a0ff;
}
.lens {
  --c: #cdbfff;
}
.activity:hover .tip,
.activity:focus-visible .tip {
  display: block;
}
.activity.needs .tip,
.activity.failed .tip {
  border-color: var(--o8-pink-light);
  color: var(--o8-pink-light);
}
.more {
  color: #c3b3da;
  font-size: 13px;
}
/* the session: a state, not an activity; lavender */
.session {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  margin-left: 2px;
  padding: 0 4px 0 10px;
  border: 0;
  border-left: 1.5px solid transparent;
  border-image: linear-gradient(180deg, transparent, #b9a0ff, transparent) 1;
  background: none;
  color: #c3b3da;
  font-size: 12.5px;
  white-space: nowrap;
}
.session .small-icon {
  width: 16px;
  height: 16px;
}
.session.off {
  color: #9088aa;
}
.session:hover {
  color: #ffffff;
}
.compact {
  height: 44px;
  padding-right: 10px;
}
.compact .her {
  width: 50px;
  height: 41px;
  border-radius: 20px;
}
.compact .activity {
  width: 34px;
  height: 34px;
}
.compact .ring {
  width: 34px;
  height: 34px;
}
.compact .tip {
  left: 0;
  transform: none;
}
</style>
