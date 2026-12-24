<template>
  <!-- The HUD: everything over the game while you play, in four corners by purpose, the middle left to
       the game (ANALYSIS.md). Top left, you; top right, where you are; bottom left, what you selected;
       bottom right, everyone else and the game itself. A portrait phone gets a strip, a sheet and a
       tab bar instead. It's HTML over the map's layers, so neither repaints the other.
       On wide screens the selection's actions are on its ring (ring-menu.vue; docs/mockups/in-world-ui, A):
       the card is a whole playing card in the bottom right corner, the minimap in the bottom left (it
       grows on hover, with the galaxy, the center and your ship), and everything else under a More gem
       at the top right. `?hud=classic` keeps the card and its action row at the bottom left, the system
       block at the top right and the dock (stores/ui.js ringHud). -->
  <div class="hud" :class="{ phone, ring: ringHud, map: neighborView }" :style="{ zoom: hudScale }" @click="releaseFocus">
    <!-- you -->
    <div class="you">
      <pilot-plate :strip="phone" @my-ship="myShip" @me="me" />
    </div>

    <!-- Minerva: your link to the network, and what's under way (it took in the session, scan and mining chips) -->
    <minerva-plate class="minerva" :compact="phone" :low="ringHud" :now="now" @open="toggleMenu('minerva')" />

    <template v-if="!neighborView">
      <!-- where you are -->
      <corner-map v-if="ringHud" class="corner-map-place" :count="thingCount" @star="star" @jump="jump" @menu="toggleMenu" />
      <system-block v-else class="where" :compact="phone" @star="star" @jump="jump" @menu="toggleMenu" />

      <!-- what you selected: its menu round its ring, and its card -->
      <ring-menu v-if="ringHud && !menuOpen" />
      <selection-panel v-if="!(phone && (menuOpen || moreOpen))" class="selected" :sheet="phone" :in-corner="ringHud" :menu-open="menuOpen" />

      <!-- everyone else, and the game: the dock (a phone's tab bar, with the rest under More) -->
      <more-gem v-if="ringHud" class="gem-place" :buttons="dockButtons" :alert="besieged" @menu="toggleMenu" />
      <!-- the lists, in the bottom right corner: everything, and the short ways to the ports above it -->
      <more-gem
        v-if="ringHud"
        class="lists-place"
        up
        label="Everything in this system"
        title="Everything in this system (O)"
        menu="objects"
        :tint="HUD_TINT.planets"
        :rest="HUD_REST.planets"
        :badge="thingCount"
        :on="menuState.objectsMenu"
        :buttons="listButtons"
        @menu="toggleList"
      >
        <list-icon />
      </more-gem>
      <nav v-else-if="!phone" class="dock" aria-label="Menus">
        <rim-button v-for="b in dockButtons" :key="b.menu" v-bind="b.bind" @press="toggleMenu(b.menu)"><component :is="b.icon" /></rim-button>
      </nav>
      <template v-else>
        <div v-if="moreOpen" class="more" @click="moreOpen = false">
          <rim-button label="Star" :tint="starTint" @press="star"><star-icon /></rim-button>
          <rim-button v-for="b in dockButtons.filter((d) => d.menu !== 'chat')" :key="b.menu" v-bind="b.bind" @press="toggleMenu(b.menu)"><component :is="b.icon" /></rim-button>
        </div>
        <nav class="tabs" aria-label="Menus">
          <rim-button label="My ship" :tint="HUD_TINT.you" :rest="HUD_REST.you" @press="myShip"><avatar-icon /></rim-button>
          <rim-button label="Objects" :tint="HUD_TINT.planets" :rest="HUD_REST.planets" :badge="thingCount" :on="menuState.objectsMenu" @press="toggleMenu('objects')"><list-icon /></rim-button>
          <rim-button label="Map" :tint="starTint" @press="jump"><map-rim-icon /></rim-button>
          <rim-button v-bind="chatButton.bind" @press="toggleMenu('chat')"><broadcast-icon /></rim-button>
          <rim-button label="More" tint="#c3b3da" rest="#a59fb3" :badge="stepsLeft" :alert="besieged" :on="moreOpen" @press="moreOpen = !moreOpen"><more-icon /></rim-button>
        </nav>
      </template>

      <menu-sheet :phone="phone" />
    </template>
  </div>
</template>

<script>
import { reactive } from 'vue'
import { mapActions, mapState } from 'pinia'
import { STAR_KEY } from '@orbiter8/sdk/system'
import { useGameStateStore } from '@/stores/gamestate'
import { useStarMapStore } from '@/stores/starmap'
import { useUIStore, openMenuName } from '@/stores/ui'
import { usePlayerStore } from '@/stores/player'
import { firstSteps } from '@/libs/first-steps'
import { HUD_TINT, HUD_REST } from '@/libs/palette'
import AvatarIcon from '@/components/star-map/hud/icons/avatar-icon.svg'
import StarIcon from '@/components/star-map/hud/icons/star-icon.svg'
import HelpIcon from '@/components/star-map/hud/icons/help-icon.svg'
import SiegesIcon from '@/components/star-map/hud/icons/sieges-icon.svg'
import TrophyIcon from '@/components/star-map/hud/icons/trophy-icon.svg'
import BroadcastIcon from '@/components/star-map/hud/icons/broadcast-icon.svg'
import GearIcon from '@/components/star-map/hud/icons/gear-icon.svg'
import PowerIcon from '@/components/star-map/hud/icons/power-icon.svg'
import MoreIcon from './more-icon.svg.vue'
import ListIcon from './list-icon.svg.vue'
import MapRimIcon from './map-rim-icon.svg.vue'
import MinervaPlate from './minerva-plate.vue'
import PilotPlate from './pilot-plate.vue'
import SystemBlock, { starTint } from './system-block.vue'
import SelectionPanel from './selection-panel.vue'
import RingMenu from './ring-menu.vue'
import CornerMap from './corner-map.vue'
import MoreGem from './more-gem.vue'
import MenuSheet from './menu-sheet.vue'
import RimButton from './rim-button.vue'

// How many broadcasts the chat had when it was last open. Kept outside the component: the HUD goes
// away during a jump and comes back.
const chat = reactive({ seen: null })

export default {
  name: 'HudOverlay',
  components: {
    AvatarIcon,
    StarIcon,
    HelpIcon,
    SiegesIcon,
    TrophyIcon,
    BroadcastIcon,
    GearIcon,
    PowerIcon,
    MoreIcon,
    ListIcon,
    MapRimIcon,
    MinervaPlate,
    PilotPlate,
    SystemBlock,
    SelectionPanel,
    RingMenu,
    CornerMap,
    MoreGem,
    MenuSheet,
    RimButton
  },
  data() {
    return { now: Date.now(), moreOpen: false, chat, HUD_TINT, HUD_REST }
  },
  computed: {
    ...mapState(useUIStore, ['selected', 'menuState', 'viewRatio', 'neighborView', 'hudScale', 'ringHud']),
    ...mapState(useStarMapStore, ['myShipId', 'spriteIds', 'systemObjects']),
    ...mapState(useGameStateStore, ['events']),
    player() {
      return usePlayerStore()
    },
    /** A portrait screen: the phone layout (the old client's breakpoint). */
    phone() {
      return this.viewRatio <= 1
    },
    menuOpen() {
      return openMenuName(useUIStore()) !== null
    },
    starTint() {
      return starTint(this.systemObjects[STAR_KEY])
    },
    /** Everything in the list (objects/objects-panel.vue): the bodies and the ships. */
    thingCount() {
      return Object.values(this.systemObjects).filter((o) => o.type !== 'section').length
    },
    besieged() {
      return this.player.myBesiegedCells.size > 0
    },
    /** First steps not done yet: a badge on Help (none once they're all done). */
    stepsLeft() {
      if (!this.player.pilot) return 0
      return firstSteps(this.player).filter((step) => !step.done).length
    },
    chatCount() {
      return Array.isArray(this.events.chatEvents) ? this.events.chatEvents.length : 0
    },
    /** Broadcasts since the chat was last open (all of them until it has been). */
    chatUnread() {
      return Math.max(0, this.chatCount - (this.chat.seen ?? 0))
    },
    chatButton() {
      return {
        menu: 'chat',
        icon: 'broadcast-icon',
        bind: { label: 'Chat', title: 'Broadcasts (C)', tint: HUD_TINT.chat, rest: HUD_REST.chat, badge: this.chatUnread, on: this.menuState.chatMenu }
      }
    },
    /** The short ways into the list: most of what you do happens at ports (Koda, 2026-12-21). */
    listButtons() {
      const ui = useUIStore()
      const at = (want) => this.menuState.objectsMenu && ui.listKind === 'station' && ui.listWant === want
      return [
        { menu: 'buyers', small: 'trade', bind: { label: 'Buyers', title: 'Ports buying what you carry, best first', tint: HUD_TINT.ports, rest: HUD_REST.ports, on: at('buying') } },
        { menu: 'ports', small: 'station', bind: { label: 'Ports', title: 'Every port in this system', tint: HUD_TINT.ports, rest: HUD_REST.ports, on: at(null) } }
      ]
    },
    /**
     * Back to the title, settings, help, sieges, ranks, chat: tinted by what they open (libs/palette.js).
     * What you'd hunt for now and then on the left, what you use most on the right, next to the gem (Koda,
     * 2026-12-23). The title's power key was Settings' "Back to title".
     */
    dockButtons() {
      const on = this.menuState
      return [
        { menu: 'title', icon: 'power-icon', bind: { label: 'Title', title: 'Back to the title', tint: HUD_TINT.settings, rest: HUD_REST.settings } },
        { menu: 'settings', icon: 'gear-icon', bind: { label: 'Settings', tint: HUD_TINT.settings, rest: HUD_REST.settings, on: on.settingsMenu } },
        { menu: 'help', icon: 'help-icon', bind: { label: 'Help', title: 'First steps (H)', tint: HUD_TINT.help, rest: HUD_REST.help, badge: this.stepsLeft, on: on.helpMenu } },
        { menu: 'feed', icon: 'sieges-icon', bind: { label: 'Sieges', title: 'Siege feed (F)', tint: HUD_TINT.sieges, rest: HUD_REST.sieges, alert: this.besieged, on: on.feedMenu } },
        { menu: 'leaderboard', icon: 'trophy-icon', bind: { label: 'Ranks', title: 'Leaderboard (L)', tint: HUD_TINT.leaderboard, rest: HUD_REST.leaderboard, on: on.leaderboardMenu } },
        this.chatButton
      ]
    }
  },
  watch: {
    // While the chat is open, everything in it has been seen.
    'menuState.chatMenu': 'seeChat',
    chatCount: 'seeChat',
    menuOpen(open) {
      if (open) this.moreOpen = false
    }
  },
  mounted() {
    // Timers (sessions, buildings, sieges) count down by this clock; the scan's by the second.
    this.clock = setInterval(() => usePlayerStore().tick(), 15_000)
    // (Minerva's plate counts down by the second)
    this.seconds = setInterval(() => (this.now = Date.now()), 1000)
  },
  unmounted() {
    clearInterval(this.clock)
    clearInterval(this.seconds)
  },
  methods: {
    ...mapActions(useUIStore, ['selectSprite', 'scaleAnimateTo', 'zoomOutToNeighbors', 'openMenu', 'closeMenu']),
    /**
     * A button pressed with the pointer gives its focus back, so Space stays "my ship" and doesn't press
     * it again. Pressed from the keyboard or a gamepad (no pointer: detail 0), it keeps its focus ring.
     */
    releaseFocus(event) {
      if (event.detail > 0 && document.activeElement instanceof HTMLButtonElement) document.activeElement.blur()
    },
    seeChat() {
      if (this.menuState.chatMenu) this.chat.seen = this.chatCount
    },
    /** A dock button opens its menu, swaps it for the open one, or closes it when it's the open one. */
    toggleMenu(menu) {
      if (menu === 'title') {
        this.closeMenu()
        return this.$router.push('/')
      }
      if (this.menuState[menu + 'Menu']) this.closeMenu()
      else this.openMenu(menu)
    },
    /** A list button: opens the list at its filter, or closes the list when that's what is showing. */
    toggleList(menu) {
      const button = this.listButtons.find((b) => b.menu === menu)
      if (button ? button.bind.on : this.menuState.objectsMenu && useUIStore().listKind === 'all') this.closeMenu()
      else this.openMenu(menu)
    },
    /** Your own info card (hud/profile/profile-panel.vue). */
    me() {
      useUIStore().openProfile(this.player.account)
    },
    myShip() {
      // (over the galaxy map: to your ship's star there)
      if (this.neighborView) return void useUIStore().galaxyFindShip++
      this.closeMenu()
      this.selectSprite(this.myShipId)
      // (the ring's HUD: to your ship's own zoom, where its menu is up)
      if (this.ringHud) useUIStore().openRingMenu()
      else this.scaleAnimateTo({ scale: 0.05, time: 1000 })
    },
    /** The star; pressed again, out to the galaxy map. */
    star() {
      this.closeMenu()
      if (this.selected != STAR_KEY) this.selectSprite(STAR_KEY)
      else this.zoomOutToNeighbors()
    },
    jump() {
      this.closeMenu()
      this.zoomOutToNeighbors()
    }
  }
}
</script>

<style scoped>
.hud {
  --edge: 16px;
  position: absolute;
  inset: 0;
  z-index: 5;
  overflow: hidden;
  pointer-events: none;
  font-family: Ubuntu, sans-serif;
  font-size: 13px;
  color: #c3b3da;
  user-select: none;
  /* back after a jump (and on arriving at all): a quick fade, as the new system settles */
  animation: hud-in 0.35s ease-out;
}
@keyframes hud-in {
  from {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .hud {
    animation: none;
  }
}
.hud > * {
  position: absolute;
  pointer-events: auto;
}
.you {
  top: calc(var(--edge) + env(safe-area-inset-top));
  left: calc(var(--edge) + env(safe-area-inset-left));
  /* the cargo list opens over what's below */
  z-index: 21;
  pointer-events: none;
}
.you > * {
  pointer-events: auto;
}
.minerva {
  top: calc(var(--edge) - 4px + env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  z-index: 22;
}
.where {
  top: calc(var(--edge) + env(safe-area-inset-top));
  right: calc(var(--edge) + env(safe-area-inset-right));
}
.selected {
  left: calc(var(--edge) + env(safe-area-inset-left));
  bottom: calc(var(--edge) + env(safe-area-inset-bottom));
  pointer-events: none;
}
.selected > :deep(*) {
  pointer-events: auto;
}
.dock {
  right: calc(var(--edge) + env(safe-area-inset-right));
  bottom: calc(var(--edge) + 8px + env(safe-area-inset-bottom));
  display: flex;
  gap: 4px;
  padding: 11px 10px 7px;
  border: 1.5px solid #b9a0ff66;
  border-radius: 18px;
  background: linear-gradient(180deg, #1a1236d9, #0d0920d9);
  box-shadow:
    0 0 14px #7b4fe644,
    inset 0 0 18px #b9a0ff1c;
}
/* the ring's HUD: Minerva at the bottom middle, where the menus she projects stand over her */
.ring .minerva {
  top: auto;
  bottom: calc(var(--edge) + env(safe-area-inset-bottom));
}
/* the ring's HUD: the card in the bottom right corner, the minimap in the bottom left, More at the top right */
.ring .selected {
  left: auto;
  right: calc(var(--edge) + env(safe-area-inset-right));
}
.corner-map-place {
  left: calc(var(--edge) + env(safe-area-inset-left));
  bottom: calc(var(--edge) + env(safe-area-inset-bottom));
}
.lists-place {
  right: calc(var(--edge) - 4px + env(safe-area-inset-right));
  bottom: calc(var(--edge) - 4px + env(safe-area-inset-bottom));
}
/* (clear of the lists' gem) */
.ring .selected {
  right: calc(var(--edge) + 62px + env(safe-area-inset-right));
}
.gem-place {
  top: calc(var(--edge) - 2px + env(safe-area-inset-top));
  right: calc(var(--edge) - 4px + env(safe-area-inset-right));
}

/* over the galaxy map (z-index 50), where only the pilot's plate stays */
.hud.map {
  z-index: 55;
}

/* a portrait phone */
.phone {
  --edge: 8px;
}
.phone .you {
  right: calc(var(--edge) + env(safe-area-inset-right));
}
.phone .minerva {
  top: calc(var(--edge) + 58px + env(safe-area-inset-top));
  left: calc(var(--edge) + env(safe-area-inset-left));
  transform: none;
}
.phone .where {
  top: calc(var(--edge) + 58px + env(safe-area-inset-top));
}
.phone .selected {
  right: calc(var(--edge) + env(safe-area-inset-right));
  bottom: calc(72px + env(safe-area-inset-bottom));
}
.tabs {
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  justify-content: space-around;
  padding: 9px 4px calc(5px + env(safe-area-inset-bottom));
  border-top: 1.5px solid #8b5cf6aa;
  background: linear-gradient(180deg, #1a1236f2, #0d0920);
  box-shadow: 0 -6px 18px #7b4fe633;
}
.tabs > * {
  flex: 1;
}
.more {
  left: var(--edge);
  right: var(--edge);
  bottom: calc(72px + env(safe-area-inset-bottom));
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px 4px;
  padding: 14px 8px;
  border: 1.5px solid #5a4c8c;
  border-radius: 14px;
  background: #1b1531f5;
}
</style>
<style src="./glass.css"></style>
