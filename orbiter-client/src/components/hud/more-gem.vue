<template>
  <!-- The in-world HUD's top right corner (docs/mockups/in-world-ui, mockup A; Koda, 2026-12-20): everything
       about other people and the game (help, sieges, ranks, chat, settings) folded into one More gem. On
       hover, or a press, they fan out to its left, and tuck away again when the pointer leaves. The gem
       carries a dot when something inside wants a look, and a pink ring while one of your planets is
       besieged.
       The same gem holds the lists in the bottom right corner (Koda, 2026-12-21): there it is the list of
       everything (`menu`: a press opens it), and the short ways into it (the ports, the ports buying what
       you carry) rise above it (`up`). -->
  <nav class="more-gem" :class="{ open, up }" :aria-label="label" @pointerenter="enter" @pointerleave="hideSoon" @focusin="show" @focusout="hideSoon">
    <div class="fan">
      <rim-button v-for="b in buttons" :key="b.menu" v-bind="b.bind" :tabindex="open ? 0 : -1" @press="$emit('menu', b.menu)">
        <list-icon v-if="b.small" :name="b.small" />
        <component :is="b.icon" v-else />
      </rim-button>
    </div>
    <!-- (no word under it: the picture says it; Koda, 2026-12-21) -->
    <rim-button class="gem" :label="label" :title="title || label" bare :tint="tint" :rest="rest" :badge="badge || waiting" :alert="alert" :on="on || (open && !menu)" @press="press">
      <slot><more-icon /></slot>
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
import PowerIcon from '@/components/star-map/hud/icons/power-icon.svg'
import MoreIcon from './more-icon.svg.vue'
import ListIcon from './list-icon.svg.vue'
import RimButton from './rim-button.vue'

const TUCK_MS = 450

export default {
  name: 'MoreGem',
  components: { AvatarIcon, HelpIcon, SiegesIcon, TrophyIcon, BroadcastIcon, GearIcon, PowerIcon, MoreIcon, ListIcon, RimButton },
  props: {
    /** The dock's buttons (hud-overlay.vue dockButtons): { menu, icon, bind }; `small` in place of `icon` names a small icon. */
    buttons: { type: Array, required: true },
    label: { type: String, default: 'More' },
    title: { type: String, default: '' },
    tint: { type: String, default: '#c3b3da' },
    rest: { type: String, default: '#a59fb3' },
    /** The gem's own menu: a press opens it (the fan comes out for the pointer, or the keyboard's focus). */
    menu: { type: String, default: null },
    /** The gem's own count (else what's waiting inside). */
    badge: { type: [Number, String], default: 0 },
    /** Its own menu is open. */
    on: { type: Boolean, default: false },
    /** The fan rises above the gem (the bottom corner) instead of going out to its left. */
    up: { type: Boolean, default: false },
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
      if (this.menu) {
        this.$emit('menu', this.menu)
        return
      }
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
/* rising above the gem */
.up {
  flex-direction: column;
  align-items: flex-end;
}
.up .fan {
  flex-direction: column;
  align-items: center;
}
.up:not(.open) .fan > * {
  transform: translateY(60px) scale(0.6);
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
