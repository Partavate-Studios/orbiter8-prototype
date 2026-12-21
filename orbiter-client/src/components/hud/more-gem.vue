<template>
  <!-- The in-world HUD's top right corner (docs/mockups/in-world-ui, mockup A; Koda, 2026-12-20): everything
       about other people and the game (help, sieges, ranks, chat, settings) folded into one More gem. On
       hover, or a press, they fan out to its left, and tuck away again when the pointer leaves. The gem
       carries a dot when something inside wants a look, and a pink ring while one of your planets is
       besieged. -->
  <nav class="more-gem" :class="{ open }" aria-label="Menus" @pointerenter="enter" @pointerleave="hideSoon" @focusin="show" @focusout="hideSoon">
    <div class="fan">
      <rim-button v-for="b in buttons" :key="b.menu" v-bind="b.bind" :tabindex="open ? 0 : -1" @press="$emit('menu', b.menu)">
        <component :is="b.icon" />
      </rim-button>
    </div>
    <rim-button class="gem" label="More" tint="#c3b3da" rest="#a59fb3" :badge="waiting" :alert="alert" :on="open" @press="press">
      <more-icon />
    </rim-button>
  </nav>
</template>

<script>
import AvatarIcon from '@/components/star-map/hud/icons/avatar-icon.svg'
import HelpIcon from '@/components/star-map/hud/icons/help-icon.svg'
import SiegesIcon from '@/components/star-map/hud/icons/sieges-icon.svg'
import TrophyIcon from '@/components/star-map/hud/icons/trophy-icon.svg'
import BroadcastIcon from '@/components/star-map/hud/icons/broadcast-icon.svg'
import GearIcon from '@/components/star-map/hud/icons/gear-icon.svg'
import MoreIcon from './more-icon.svg.vue'
import RimButton from './rim-button.vue'

const TUCK_MS = 450

export default {
  name: 'MoreGem',
  components: { AvatarIcon, HelpIcon, SiegesIcon, TrophyIcon, BroadcastIcon, GearIcon, MoreIcon, RimButton },
  props: {
    /** The dock's buttons (hud-overlay.vue dockButtons): { menu, icon, bind }. */
    buttons: { type: Array, required: true },
    /** One of your planets is besieged: a pink ring on the gem. */
    alert: { type: Boolean, default: false }
  },
  emits: ['menu'],
  data() {
    return { open: false }
  },
  computed: {
    /** What's waiting inside (unread broadcasts, first steps left), on the gem while it's folded. */
    waiting() {
      if (this.open) return 0
      return this.buttons.reduce((sum, b) => sum + (Number(b.bind.badge) || 0), 0)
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
    /** A mouse opens it by coming to it (and it stays open while the pointer is on it); a finger by a press. */
    enter(event) {
      if (event.pointerType !== 'mouse') return
      this.inside = true
      this.byPress = false
      this.show()
    },
    /** A press opens it; a second press shuts what a press opened (never what the pointer is holding open). */
    press() {
      if (!this.open) {
        this.byPress = true
        this.show()
      } else if (this.byPress) this.hide()
    },
    hide() {
      clearTimeout(this.tuck)
      this.open = false
    },
    hideSoon(event) {
      if (event?.type === 'focusout' && (this.inside || this.$el.contains(event.relatedTarget))) return
      if (event?.type === 'pointerleave') this.inside = false
      clearTimeout(this.tuck)
      this.tuck = setTimeout(() => (this.open = false), TUCK_MS)
    }
  }
}
</script>

<style scoped>
.more-gem {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 6px;
}
/* the fan: to the gem's left, sliding out of it one after another */
.fan {
  display: flex;
  gap: 6px;
  pointer-events: none;
}
.fan > * {
  opacity: 0;
  transform: translateX(60px) scale(0.6);
  transition:
    opacity 0.2s,
    transform 0.28s cubic-bezier(0.3, 0, 0.2, 1);
}
.open .fan {
  pointer-events: auto;
}
.open .fan > * {
  opacity: 1;
  transform: none;
}
/* (the nearest first, out to the farthest) */
.open .fan > :nth-last-child(2) {
  transition-delay: 0.03s;
}
.open .fan > :nth-last-child(3) {
  transition-delay: 0.06s;
}
.open .fan > :nth-last-child(4) {
  transition-delay: 0.09s;
}
.open .fan > :nth-last-child(5) {
  transition-delay: 0.12s;
}
@media (prefers-reduced-motion: reduce) {
  .fan > * {
    transition: none;
  }
}
</style>
