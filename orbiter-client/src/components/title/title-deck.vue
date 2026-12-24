<template>
  <!-- The title screen, set on the station's observation deck (docs/mockups/title-deck/; the title
       since 2026-12-21): the deck is Fable's art (docs/mockups/observation-deck.py --frame), and through
       its window is the title's scene in 3D (title-view.vue, three/title-view.js): the sun and its
       ships, the space port by Earth. The title's parts are the title lab's (title-lab.vue, the lit glass
       look), set into the deck and wired to the real title (this extends title-screen.vue: the same
       connecting, the same main button, the same Settings, Network and connect panels):
       - the logo has a panel of its own, hung top middle between the deck's four;
       - Minerva's console stands in front of you, on the lit strip in the floor: her line on its screen,
         and one power key, which switches the pilot's display on;
       - every display (the pilot's, Settings, Network, the connect panel) is a hologram the console
         projects into the air just above itself, in front of you (Koda, 2026-12-23: on the window's
         glass it read as a viewscreen): it stands on a fan of light from the console, nearer than the
         window, over the sill and the crew there, and switches on like an old television;
       - the pilot's display is the ship's card and the pilot's panel, with the one big button;
       - the network's pill (left) and the Settings and Network gems (right) are set in the strip, where
         its lamps would be; on a phone they sit on the window's top edge.
       The frames' styles are the lab's; they aren't the game's yet. -->
  <div
    class="title-screen title-deck"
    :class="[shown ? 'k-' + shown : '', { on: lit, shut, phone, wide, beaming, out: toolsOut }]"
    :style="{ '--s': scale, '--sc': consoleScale, '--sd': displayScale }"
    @pointerdown.capture="unlockAudio"
    @keydown.capture="unlockAudio"
  >
    <!-- The window: the part of the deck's glass that is on screen, the scene fitted to it. -->
    <div class="view">
      <!-- (in 3D; where there is no WebGL, the flat scene the title had before) -->
      <title-view v-if="!flat" @unavailable="flat = true" />
      <title-scene v-else />
    </div>

    <div class="stage">
      <img class="deck" :src="deckFrame" alt="" />
      <!-- A display lights the floor under it. -->
      <i class="floor-light"></i>

      <span class="logo" role="img" aria-label="Orbiter 8"><orbiter8-logo /></span>

      <!-- Set in the floor's strip, left: the link to the network. It and the gems come out from behind
           the console when it is on, and tuck back in (unreachable) when it is off. -->
      <div v-if="walletStatus === 'connected'" class="spot pill-spot" :inert="toolsOut ? null : ''">
        <button
          type="button"
          class="g-fr fr pillbar"
          :class="{ warning: !isSupportedNetwork }"
          title="Network"
          @click="openPanel('network')"
        >
          <span class="ok"></span><b>{{ networkName }}</b><code>{{ shortAccount }}</code>
          <span v-if="currentBlockId" class="block">#{{ Number(currentBlockId).toLocaleString('en-US') }}</span>
        </button>
      </div>

      <!-- Set in the strip, right: Ranks (in its gold, as in the HUD), Settings and Network, as gems. -->
      <div class="spot tools-spot" :inert="toolsOut ? null : ''">
        <div class="tools">
          <button type="button" class="gold" :class="{ lit: shown === 'ranks' }" @click="toggleTool('ranks')">
            <span class="g-med g-halo med"><i class="wash"></i><svg viewBox="-18 -18 36 36" aria-hidden="true"><path fill="#fff" :d="TROPHY" /></svg></span>
            Ranks
          </button>
          <button type="button" :class="{ lit: shown === 'settings' }" @click="toggleTool('settings')">
            <span class="g-med g-halo med"><i class="wash"></i><svg viewBox="0 0 896 1024" aria-hidden="true"><path fill="#fff" :d="GEAR" /></svg></span>
            Settings
          </button>
          <button type="button" :class="{ lit: shown === 'network' }" @click="toggleTool('network')">
            <span class="g-med g-halo med"><i class="wash"></i><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2.2" /><circle cx="5" cy="18" r="2.2" /><circle cx="19" cy="18" r="2.2" /><path d="M11 7 6 16M13 7l5 9M7.5 18h9" /></svg></span>
            Network
          </button>
        </div>
      </div>
    </div>

    <!-- The projector's light: a fan from the console's top edge (which stays put) up to the display's
         lower edge, as that edge is drawn at the moment: it follows the display while it switches on
         and off (trackFan), and is no part of it, so the display's own scaling never squeezes it. In
         screen pixels. -->
    <svg class="fan" aria-hidden="true">
      <defs>
        <linearGradient id="deck-fan" ref="fanFade" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="1" y2="0">
          <stop offset="0" stop-color="#e2d8ff" stop-opacity="0.77" />
          <stop offset="1" stop-color="#cdbfff" stop-opacity="0.22" />
        </linearGradient>
      </defs>
      <path ref="fanShape" fill="url(#deck-fan)" />
      <path ref="fanEdge" class="lip" />
    </svg>

    <!-- The display, in the air over the console. One at a time: the pilot's, or one of the title's own panels. -->
    <div class="display-spot">
      <div ref="you" class="you">
        <div v-if="shown === 'pilot'" class="rowy">
          <!-- a ship: its card, dealt face up -->
          <div v-if="has === 'ship'" class="g-fr fr pcard">
            <i class="glint" style="right: 14px; top: 1px"><svg viewBox="-1 -1 2 2"><path :d="GLINT" fill="#fff" /></svg></i>
            <i class="glint g2" style="left: 22px; bottom: 0"><svg viewBox="-1 -1 2 2"><path :d="GLINT" fill="#fff" /></svg></i>
            <i class="g-edge edge"></i><i class="g-jewel jewel"></i><i class="g-edge b edge"></i>
            <b class="badge">★</b>
            <div class="banner">
              <span class="nm" :class="{ long: shipName.length > 13 }">{{ shipName }}</span>
              <span class="fact" title="Ship number">{{ avatar.shipId }}</span><i class="g-sheen sheen late"></i>
            </div>
            <div class="art">
              <svg viewBox="0 0 202 118" preserveAspectRatio="xMidYMid slice">
                <defs>
                  <radialGradient id="deck-sky" cx="70%" cy="20%" r="100%"><stop offset="0" stop-color="#4a2a9a" /><stop offset="0.5" stop-color="#22124f" /><stop offset="1" stop-color="#0a0718" /></radialGradient>
                  <linearGradient id="deck-burn" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b9a0ff" stop-opacity="0" /><stop offset="1" stop-color="#e2d8ff" stop-opacity="0.7" /></linearGradient>
                </defs>
                <rect width="202" height="118" fill="url(#deck-sky)" />
                <g fill="#fff"><circle cx="18" cy="16" r="0.8" /><circle cx="52" cy="96" r="0.7" opacity="0.7" /><circle cx="176" cy="22" r="0.9" /><circle cx="188" cy="88" r="0.6" opacity="0.7" /><circle cx="120" cy="10" r="0.6" /><circle cx="30" cy="60" r="0.5" opacity="0.6" /><circle cx="150" cy="104" r="0.7" /></g>
                <g transform="translate(108 58) rotate(-28)">
                  <g v-if="!portrait"><rect x="-92" y="-10" width="70" height="4" rx="2" fill="url(#deck-burn)" /><rect x="-92" y="6" width="70" height="4" rx="2" fill="url(#deck-burn)" /><rect x="-104" y="-2" width="82" height="4" rx="2" fill="url(#deck-burn)" /></g>
                  <circle r="42" fill="#ccff00" opacity="0.07" /><circle r="42" fill="none" stroke="#ccff00" stroke-width="0.8" stroke-dasharray="2 4" opacity="0.8" />
                  <!-- the pilot's own ship, as fitted and in the hull they chose (three/ship-portrait.js); the flat ship where there's no WebGL -->
                  <image v-if="portrait" :href="portrait" transform="rotate(28)" x="-60" y="-40" width="120" height="80" />
                  <g v-else-if="portrait === false" transform="rotate(90)"><image :href="ship" x="-34" y="-26" width="68" height="52" /></g>
                </g>
              </svg>
              <i class="foil"></i>
            </div>
            <div class="typeline"><span class="g-cap cap">Starship · Orbiter 8</span><span class="mine">Yours</span></div>
            <div class="well">
              <dl>
                <dt>Captain</dt><dd>{{ avatar.name }}</dd>
                <dt>Holds</dt><dd>{{ avatar.ship.usedHolds }} of {{ avatar.ship.holds }} used</dd>
              </dl>
            </div>
            <div class="foot"><span>SHIP · No. {{ avatar.shipId }}</span><span>ORBITER 8</span></div>
          </div>
          <!-- a name, no ship: where its card will go -->
          <div v-else-if="has === 'name'" class="slot">
            <img :src="ship" alt="" /><b>No ship yet</b><small>Yours is waiting at the end of your story.</small>
          </div>
          <!-- nobody: a card face down, Minerva's seal on its back -->
          <div v-else class="g-fr fr cback"><span class="pat"></span><span class="seal"><img :src="minerva" alt="" /></span></div>

          <div class="g-fr fr who2">
            <i class="g-edge edge"></i>
            <div v-if="has === 'nobody'" class="hd">
              <span class="g-med g-halo med"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="7" r="3.2" fill="#fff" /><path d="M6 21v-6a6 6 0 0 1 12 0v6z" fill="#fff" /></svg></span>
              <span class="id"><span class="g-cap cap">Unknown</span><b>Who are you?</b></span>
            </div>
            <div v-else class="hd">
              <span class="g-med g-halo med" style="--c: #ccff00"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="7" r="3.2" fill="#fff" /><path d="M6 21v-6a6 6 0 0 1 12 0v6z" fill="#fff" /></svg></span>
              <span class="id"><span class="g-cap cap" style="--c: #ebff99">Pilot</span><b :class="{ long: avatar.name.length > 14 }">{{ avatar.name }}</b></span>
            </div>

            <template v-if="has === 'ship'">
              <div class="pair">
                <div class="g-fr fr tile" style="--c: #ccff00">
                  <span class="g-med g-halo med" style="--c: #ccff00"><svg viewBox="0 0 24 24"><path d="M12 2 20 8 12 22 4 8z" fill="#ebff99" /><path d="M12 2 20 8H4z" fill="#fff" opacity="0.85" /><path d="M12 22 8 8h8z" fill="#ccff00" opacity="0.9" /></svg></span>
                  <span class="words"><span class="g-cap cap" style="--c: #ebff99">Credits</span><b class="lit" style="--c: #ccff00">{{ Number(avatar.credits).toLocaleString('en-US') }}¢</b></span>
                </div>
                <div class="g-fr fr tile">
                  <span class="g-med g-halo med"><svg class="ic" viewBox="0 0 24 24"><path d="M4 8l8-4 8 4v8l-8 4-8-4z" /><path d="M4 8l8 4 8-4M12 12v8" /></svg></span>
                  <span class="words"><span class="g-cap cap">Holds</span><b>{{ avatar.ship.usedHolds }} of {{ avatar.ship.holds }}</b></span>
                </div>
              </div>
              <div class="well">
                <dl>
                  <dt>Pilots flying</dt><dd>{{ gameState.avatarCount }}</dd>
                  <dt>Star systems found</dt><dd>{{ gameState.starSystemCount }}</dd>
                </dl>
              </div>
            </template>
            <div v-else-if="has === 'name'" class="steps">
              <span class="done"><i></i>Name filed with Minerva</span><span class="next"><i></i>Take your ship</span><span><i></i>Make your first jump</span>
            </div>

            <span class="grow"></span>
            <div class="caps">
              <i class="g-jewel jewel l"></i><i class="g-jewel jewel r"></i>
              <button type="button" class="g-main main" :disabled="!buttonEnabled" @click="start">
                <i class="g-sheen sheen"></i>
                <span>{{ mainWords.label }}<small v-if="mainWords.sub">{{ mainWords.sub }}</small></span>
              </button>
            </div>
          </div>
        </div>

        <!-- The title's own panels, as they are, on the same display. -->
        <div v-else-if="shown" class="scroll">
          <onboarding-wizard v-if="shown === 'wizard'" />
          <network-panel v-else-if="shown === 'network'" @close="panel = null" />
          <title-ranks v-else-if="shown === 'ranks'" :narrow="phone" />
          <settings-panel v-else :narrow="phone" @close="panel = null" />
        </div>
      </div>
    </div>

    <!-- Minerva's console: something you'd walk up to. Its screen carries what she says; the power key
         switches the pilot's display on and off, in the air above it. -->
    <div ref="consoleSpot" class="console-spot">
      <button type="button" class="console" :aria-pressed="lit ? 'true' : 'false'" aria-label="Minerva: switch the display on or off" @click="power">
        <i class="stand"></i>
        <span class="top">
          <span class="screen">
            <span class="her"><img :src="minerva" alt="" /></span>
            <span class="txt"><b>{{ minervaSays.line }}</b><small>{{ minervaSays.more }}</small></span>
          </span>
          <span class="key"><i></i></span>
        </span>
        <span class="leds"><i></i><i></i><i></i></span>
      </button>
    </div>

    <p class="version">Version {{ version }}</p>
    <p v-if="isDev" class="ctl">
      <router-link to="/title-lab">Title lab</router-link>
      <router-link to="/minerva-lab">Minerva lab</router-link>
      <router-link to="/title-flat">The flat title</router-link>
      <router-link to="/ship-viewer">Ship viewer</router-link>
    </p>
  </div>
</template>

<script>
import { mapActions, mapState } from 'pinia'
import { useGameStateStore } from '@/stores/gamestate'
import { useOnboardingStore } from '@/stores/onboarding'
import TitleScreen from './title-screen.vue'
import TitleView from './title-view.vue'
import TitleRanks from './title-ranks.vue'
import deckFrame from '@/assets/art/observation-deck-frame.svg'
import minerva from '@/assets/art/minerva-face.svg'
import ship from '@/assets/Base_Ship.svg'
import { useConfigStore } from '@/stores/config'
import { shipPortrait } from '@/three/ship-portrait.js'

// The game's gear (star-map/hud/icons/gear-icon.svg.vue).
const GEAR =
  'M447.938 350C358.531 350 286 422.531 286 512c0 89.375 72.531 162.062 161.938 162.062 89.438 0 161.438-72.688 161.438-162.062C609.375 422.531 537.375 350 447.938 350zM772.625 605.062l-29.188 70.312 52.062 102.25 6.875 13.5-72.188 72.188L611.75 807.375l-70.312 28.875L505.75 945.5l-4.562 14.5H399.156L355 836.688l-70.312-29-102.404 51.938-13.5 6.75-72.156-72.125 55.875-118.5-28.969-70.25L14.469 569.875 0 565.188V463.219L123.406 419l28.969-70.188-51.906-102.469-6.844-13.438 72.062-72.062 118.594 55.844 70.219-29.031 35.656-109.188L394.75 64h102l44.188 123.469 70.125 29.031L713.5 164.531l13.625-6.844 72.125 72.062-55.875 118.406L772.25 418.5l109.375 35.656L896 458.75v101.938L772.625 605.062z'
// The game's trophy (star-map/hud/icons/trophy-icon.svg.vue), as one filled path.
const TROPHY =
  'M-10-13H10V-5A10 10 0 0 1-10-5ZM-10-11.25H-15.25V-6A6.25 6.25 0 0 0-7.4 1.2L-8.6-1.2A3.75 3.75 0 0 1-12.75-6V-8.75H-10ZM10-11.25H15.25V-6A6.25 6.25 0 0 1 7.4 1.2L8.6-1.2A3.75 3.75 0 0 0 12.75-6V-8.75H10ZM-2 4H2V10H8V14H-8V10H-2Z'
// A four-point star.
const GLINT = 'M0 -1 L0.16 -0.16 L1 0 L0.16 0.16 L0 1 L-0.16 0.16 L-1 0 L-0.16 -0.16 Z'

// The tallest the deck's art gets, in screen heights (--sh below): beyond it, a very wide screen would
// crop away the logo's panel above and the console's strip below.
const WIDEST = 1.22
// How long the display takes to switch on and off (ms): the tv-on and tv-off animations below.
const ON_MS = 550
const OFF_MS = 420

export default {
  name: 'TitleDeck',
  components: { TitleView, TitleRanks },
  extends: TitleScreen,
  data() {
    return {
      flat: false,
      deckFrame,
      minerva,
      ship,
      GEAR,
      TROPHY,
      GLINT,
      // The pilot's display, switched on by the console's key.
      pilotOn: false,
      // What the display holds ('pilot' | 'settings' | 'network' | 'ranks' | 'wizard' | null), whether it is lit,
      // and whether it is switching off.
      shown: null,
      lit: false,
      shut: false,
      // The projector's fan is drawn (while a display is lit, switching on or switching off).
      beaming: false,
      width: window.innerWidth,
      height: window.innerHeight
    }
  },
  computed: {
    ...mapState(useGameStateStore, ['haveAvatar']),
    /** What the display should hold: the title's panels come before the pilot's display. */
    wanted() {
      if (this.wizardOpen) return 'wizard'
      return this.panel || (this.pilotOn ? 'pilot' : null)
    },
    /** The console is on (a display is lit, or about to be): its tools are out beside it. Switching from
     *  one display to another keeps them out. */
    toolsOut() {
      return this.lit || !!this.wanted
    },
    /** What Minerva has on file: a pilot with a ship, a name only, or nobody. */
    has() {
      if (this.step === 'ready') return 'ship'
      return this.haveAvatar ? 'name' : 'nobody'
    },
    shipName() {
      return this.avatar.ship?.name || 'Orbiter 8'
    },
    /**
     * The card's picture of the pilot's ship (three/ship-portrait.js): its address, null while it's
     * drawn, false for the flat ship (no WebGL). What's fitted is in the pilot's record (sdk/client.js).
     */
    portrait() {
      const s = this.avatar.ship
      if (this.flat || this.has !== 'ship' || !s) return false
      const l = s.loadout
      const loadout = l && { railguns: Number(l.railguns), missiles: Number(l.missiles), pointDefense: Number(l.pointDefense), armor: Number(l.armor), shields: Number(l.shields) }
      const fitted = s.baseRange == null ? null : { range: Number(s.baseRange), rangeLost: Number(s.rangeLost), baysLost: Number(s.baysLost), loadout }
      return shipPortrait(fitted, useConfigStore().shipLook)
    },
    /** The main button's words. What it does is the title's own main button (start). */
    mainWords() {
      const label = this.shownAction.label
      if (label !== 'Continue') return { label }
      return this.has === 'ship'
        ? { label: 'Launch', sub: 'Take command of ' + this.shipName }
        : { label: 'Continue your story', sub: 'From where you left it' }
    },
    /** What Minerva says on her console, for the step the pilot is on (stand-in lines for the mock). */
    minervaSays() {
      switch (this.step) {
        case 'searching':
        case 'loading':
          return { line: 'Reading the galaxy…', more: 'One moment.' }
        case 'wallet':
          return { line: "I can't see your wallet yet.", more: "Connect one and I'll look you up." }
        case 'network':
          return { line: 'Your wallet is on another network.', more: "Let's choose where to play." }
        case 'ready':
          return {
            line: `Welcome back, ${this.avatar.name}.`,
            more: `${this.gameState.avatarCount} pilots have discovered ${this.gameState.starSystemCount} star systems.`
          }
        case 'ship':
          return { line: `${this.avatar.name}. Your name is on file.`, more: "Your ship isn't. Finish signing on and I'll put you in one." }
        default:
          return { line: "I don't know you yet.", more: 'Shall we change that?' }
      }
    },
    /** Narrower than 5:4 the strip's ends are off screen: the phone's layout. */
    phone() {
      return this.width / this.height < 1.25
    },
    /** Wider than the deck is ever cropped to (--sh below): it stops growing, its sides fade out. */
    wide() {
      return this.width / this.height > 1.6 * WIDEST
    },
    /** The deck's art is 1920 x 1200, covering the screen; the lab's parts were drawn for a 900-high deck. */
    scale() {
      const deckHeight = Math.max(this.height, Math.min(this.width * 0.625, this.height * WIDEST))
      return Math.min(1.5, Math.max(0.6, deckHeight / 900))
    },
    consoleScale() {
      return Math.min(this.scale, (this.width - 16) / 500)
    },
    displayScale() {
      return this.phone ? Math.min(1, (this.width - 16) / 360) : Math.min(this.scale, (this.width - 24) / 664)
    }
  },
  watch: {
    wanted(next) {
      this.show(next)
    }
  },
  mounted() {
    this.onKey = (event) => event.key === 'Escape' && this.closeDisplay()
    window.addEventListener('keydown', this.onKey)
    window.addEventListener('resize', this.onResize)
    // The display's own size changes (a panel's content arrives): the fan follows.
    this.resizes = new ResizeObserver(() => this.lit && this.trackFan(0))
    this.resizes.observe(this.$refs.you)
    if (this.wanted) this.show(this.wanted)
  },
  unmounted() {
    window.removeEventListener('keydown', this.onKey)
    window.removeEventListener('resize', this.onResize)
    clearTimeout(this.swapTimer)
    this.resizes.disconnect()
    cancelAnimationFrame(this.fanFrame)
  },
  methods: {
    ...mapActions(useOnboardingStore, ['closeWizard']),
    /** The console's key: on, to the pilot's display; off, whatever is showing. */
    power() {
      this.o8audio.playEffect('click')
      if (this.wanted) {
        if (this.wizardOpen) this.closeWizard()
        this.panel = null
        this.pilotOn = false
      } else this.pilotOn = true
    },
    /** A gem: opens its panel, or puts it away if it is the one showing. */
    toggleTool(panel) {
      if (this.panel === panel && !this.wizardOpen) {
        this.o8audio.playEffect('click')
        this.panel = null
      } else {
        if (this.wizardOpen) this.closeWizard()
        this.openPanel(panel)
      }
    },
    /** Escape: puts away the panel on top; the pilot's display last. */
    closeDisplay() {
      if (this.wizardOpen) this.closeWizard()
      else if (this.panel) this.panel = null
      else this.pilotOn = false
    },
    /** Switches the display to `next` (null: off). One that is on switches off first. */
    show(next) {
      clearTimeout(this.swapTimer)
      const turnOn = () => {
        this.shut = false
        this.shown = next
        if (!next) return
        this.$nextTick(() => {
          this.lit = true
          this.trackFan(ON_MS + 100)
        })
      }
      if (this.lit) {
        this.lit = false
        this.shut = true
        this.trackFan(OFF_MS + 40)
        this.swapTimer = setTimeout(turnOn, OFF_MS + 10)
      } else if (this.shut) this.swapTimer = setTimeout(turnOn, OFF_MS + 10)
      else turnOn()
    },
    /**
     * Draws the projector's fan: from the console's top edge, which never moves, to the display's lower
     * edge where it is on screen right now. Every frame for `ms` while the display switches on or off
     * (its box is read as the animation has it: a dot, a line, a picture), and once more as it settles.
     */
    trackFan(ms) {
      cancelAnimationFrame(this.fanFrame)
      this.beaming = true
      // A second call while the display is still moving doesn't cut the first one short.
      const until = (this.fanUntil = Math.max(this.fanUntil ?? 0, performance.now() + ms))
      const draw = () => {
        if (!this.$refs.you) return
        const box = this.$refs.you.getBoundingClientRect()
        const base = this.$refs.consoleSpot.getBoundingClientRect()
        const x = base.left + base.width / 2
        const half = base.width * 0.34
        const y = base.top + 1
        const inset = box.width * 0.03
        const top = Math.min(box.bottom + 3, y)
        const edge = `M${box.left + inset} ${top}L${box.right - inset} ${top}`
        this.$refs.fanShape.setAttribute('d', `${edge}L${x + half} ${y}L${x - half} ${y}Z`)
        this.$refs.fanEdge.setAttribute('d', edge)
        this.$refs.fanFade.setAttribute('y1', y)
        this.$refs.fanFade.setAttribute('y2', top)
        if (performance.now() < until) this.fanFrame = requestAnimationFrame(draw)
        else if (!this.lit) this.beaming = false
      }
      // Next frame, once the animation has begun.
      this.fanFrame = requestAnimationFrame(draw)
    },
    onResize() {
      this.width = window.innerWidth
      this.height = window.innerHeight
      if (this.lit) this.trackFan(100)
    }
  }
}
</script>

<style src="../hud/glass.css"></style>
<style scoped>
/* The deck covers the screen, centered: wider screens crop its floor and ceiling (to a limit: past about
   2:1 the deck stops growing, and its sides fade into the dark), narrower ones its walls. A phone held upright sees the middle of the window. --sw and --sh are the deck's size; things
   on it are placed in percent of the art (1920 x 1200). The lab's parts are drawn in pixels for a deck
   900 high, and zoomed with the deck (--s; --sc the console, --sd the pilot's display, which also have
   to fit the screen's width). Every glow is a gradient or a box-shadow on an HTML box; what moves is
   transforms and opacities. */
.title-deck {
  --sh: max(100vh, min(62.5vw, 122vh));
  --sw: calc(var(--sh) * 1.6);
  /* the deck's top edge on screen, for parts outside the stage: use in `top` and `bottom` only */
  --deck-top: calc(50% - var(--sh) / 2);
  --s1: #1b1531;
  --text: #f1eefa;
  --text2: #bdb5d4;
  --text3: #9088aa;
  --brand: #7b4fe6;
  --brand4: #8b5cf6;
  --lav: #b9a0ff;
  --yellow: #ccff00;
  --yellow2: #ebff99;
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: #07060f;
  color: var(--text);
  font-family: 'Ubuntu', system-ui, sans-serif;
  text-align: left;
}
.stage {
  position: absolute;
  left: 50%;
  top: 50%;
  width: var(--sw);
  height: var(--sh);
  transform: translate(-50%, -50%);
  container-type: size;
  pointer-events: none;
}
.deck {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  user-select: none;
}

/* The window's glass is art x 258–1665, y 225–852: the scene fills the part of it on screen (the deck's
   frame covers its corners). */
.view {
  position: absolute;
  width: min(100vw, var(--sw) * 0.7328);
  height: calc(var(--sh) * 0.5225);
  left: calc(50vw - min(100vw, var(--sw) * 0.7328) / 2);
  top: calc(50vh - var(--sh) / 2 + var(--sh) * 0.1875);
  container-type: size;
}
.view :deep(.title-scene) {
  position: absolute;
  --u: min(100cqw / 1600, 100cqh / 900);
}

/* (a very wide screen: the deck's sides fade out) */
.wide .stage::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, #07060f, transparent 7%, transparent 93%, #07060f);
}
/* The polished floor under a display catches its light. */
.floor-light {
  position: absolute;
  left: 22%;
  width: 56%;
  top: 71.1%;
  height: 11%;
  background: radial-gradient(50% 130% at 50% 0, #cdbfff66, transparent 70%);
  opacity: 0;
  transition: opacity 0.5s 0.3s;
}
.on .floor-light {
  opacity: 1;
}

/* The logo has a panel of its own, hung top middle between the deck's four (Koda, 2026-12-21: loose on
   the glass it looked out of place). A little smaller than they are; it stays put whatever is showing. */
.logo {
  position: absolute;
  left: 50%;
  top: 17.9%;
  width: 13.4cqw;
  height: 7.7cqh;
  box-sizing: border-box;
  display: grid;
  place-items: center;
  transform: translate(-50%, -50%);
  border: 0.12cqh solid #9d8cf0;
  border-radius: 0.7cqh;
  background: linear-gradient(180deg, #2a1c63f2, #1a1140f2 60%, #130c30f2);
  box-shadow:
    0 0 1.6cqh #7b5cf088,
    inset 0 0 1.4cqh #8f7fe040,
    inset 0 0.1cqh 0 #ffffff40;
  line-height: 0;
}
/* (its hangers, as the others have) */
.logo::before,
.logo::after {
  content: '';
  position: absolute;
  bottom: 100%;
  width: 0.08cqh;
  height: 3.4cqh;
  background: #6a5ab0;
}
.logo::before {
  left: 14%;
}
.logo::after {
  right: 14%;
}
.logo :deep(svg) {
  width: 7.6cqw;
  height: auto;
  margin-top: 0.3cqh;
  overflow: visible;
  filter: drop-shadow(0 0 0.5cqh #8f9bffcc);
}

/* ── the lab's frame: soft corners, a lit double border, brighter corners, a light along an edge, a
      jewel on it, and a sheen across the glass ── */
/* ── the frame (glass.css .g-fr, .g-edge, .g-jewel, .g-med, .g-cap, .g-main, .g-sheen: the lit glass is
      written once there); here only what is the deck's own ── */
.fr {
  --c: var(--lav);
}
.fr > * {
  position: relative;
  z-index: 1;
}
/* (over the frame's children, which stand above its glass) */
.edge,
.jewel {
  position: absolute !important;
}
.edge {
  z-index: 2 !important;
}
.jewel {
  z-index: 3 !important;
}
.jewel.l {
  left: -1px;
  top: 50%;
  transform: translate(-50%, -50%) rotate(45deg);
}
.jewel.r {
  left: auto;
  right: -1px;
  top: 50%;
  transform: translate(50%, -50%) rotate(45deg);
}
.glint {
  position: absolute !important;
  z-index: 4 !important;
  width: 22px;
  height: 22px;
  margin: -11px;
  pointer-events: none;
  filter: drop-shadow(0 0 4px var(--c));
}
.glint svg {
  width: 100%;
  height: 100%;
  animation: twinkle 3.8s ease-in-out infinite;
  transform-origin: 50% 50%;
}
.glint.g2 svg {
  animation-delay: -1.7s;
  animation-duration: 4.7s;
}
@keyframes twinkle {
  0%,
  100% {
    opacity: 0.25;
    transform: scale(0.6) rotate(0deg);
  }
  50% {
    opacity: 1;
    transform: scale(1.15) rotate(18deg);
  }
}
/* a round gem that holds an icon (glass.css .g-med, with its halo); the deck's gems are sized inside
   their rim */
.med {
  --c: var(--lav);
  box-sizing: content-box;
}
.med svg {
  position: relative;
  width: 58%;
  height: 58%;
}
svg.ic {
  fill: none;
  stroke: #fff;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
/* the hover shine: one pass of light */
.wash {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
}
.wash::after {
  content: '';
  position: absolute;
  top: -20%;
  bottom: -20%;
  left: 0;
  width: 42%;
  transform: translateX(-170%) skewX(-22deg);
  background: linear-gradient(90deg, transparent, #ffffff3d, transparent);
}
button:hover .wash::after {
  transform: translateX(360%) skewX(-22deg);
  transition: transform 0.7s ease-out;
}
.lit {
  text-shadow: 0 0 10px color-mix(in srgb, var(--c, var(--lav)) 70%, transparent);
}

/* ── set in the floor's strip (art y 990–1046, its lamps left out here): the network's pill on the
      left, the gems on the right, either side of Minerva's console ── */
.spot {
  position: absolute;
  top: 84.83%;
  pointer-events: none;
  /* tucked behind the console (--tx, --ty: how far from its place), until the console is on */
  --tx: 0px;
  --ty: 0px;
  translate: var(--tx) var(--ty);
  opacity: 0;
  visibility: hidden;
  transition:
    translate 0.42s cubic-bezier(0.5, 0, 0.75, 0.4),
    opacity 0.2s 0.2s,
    visibility 0s 0.42s;
}
.out .spot {
  translate: 0 0;
  opacity: 1;
  visibility: visible;
  transition:
    translate 0.5s cubic-bezier(0.2, 0.8, 0.25, 1),
    opacity 0.22s,
    visibility 0s;
}
.spot > * {
  pointer-events: auto;
  zoom: var(--s);
}
.pill-spot {
  left: 23.54%;
  --tx: calc(var(--sw) * 0.2);
  transform: translate(-50%, -50%);
}
.pillbar {
  --r: 17px;
  --k: 13px;
  height: 34px;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 0 14px 0 12px;
  font: inherit;
  font-size: 12.5px;
  color: var(--text2);
  white-space: nowrap;
  cursor: pointer;
  box-shadow:
    0 6px 14px #000a,
    0 0 14px #8b5cf655;
}
.pillbar:hover {
  border-color: #e2d8ff;
}
.pillbar .ok {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #74cf84;
  box-shadow: 0 0 7px #74cf84;
}
.pillbar.warning .ok {
  background: #ff6fb0;
  box-shadow: 0 0 7px #ff6fb0;
}
.pillbar b {
  color: var(--text);
  font-weight: 500;
}
.pillbar code {
  font-family: 'Ubuntu Mono', ui-monospace, monospace;
  font-size: 12px;
}
.tools-spot {
  left: 76.46%;
  --tx: calc(var(--sw) * -0.2);
  /* the gems' centers on the strip's line, their words below it */
  transform: translate(-50%, calc(-23px * var(--s)));
}
.tools {
  display: flex;
  gap: 14px;
}
.tools button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 58px;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-size: 11px;
  color: var(--text2);
  cursor: pointer;
}
.tools .med {
  width: 46px;
  height: 46px;
  box-shadow:
    0 6px 14px #000a,
    0 0 14px #8b5cf655;
}
.tools button:hover .med,
.tools button.lit .med {
  border-color: #fff;
  box-shadow:
    0 6px 14px #000a,
    0 0 16px #b9a0ffcc,
    inset 0 0 9px #b9a0ff73;
}
.tools button.lit {
  color: var(--text);
}
/* Ranks keeps its gold, as in the HUD (libs/palette.js HUD_REST and HUD_TINT: soft at rest, full lit) */
.tools .gold .med {
  --c: #e6cf8f;
  box-shadow:
    0 6px 14px #000a,
    0 0 14px #ffc94d44;
}
.tools .gold:hover .med,
.tools .gold.lit .med {
  --c: #ffc94d;
  box-shadow:
    0 6px 14px #000a,
    0 0 16px #ffc94dcc,
    inset 0 0 9px #ffc94d73;
}
.tools button:active .med {
  transform: translateY(1px);
  filter: brightness(0.9);
}
button:focus-visible {
  outline: 2px solid #c3b3da;
  outline-offset: 3px;
}

/* ── the projector's light (drawn by trackFan, in screen pixels, behind the display) ── */
.fan {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.12s;
}
.beaming .fan {
  opacity: 1;
}
.fan .lip {
  fill: none;
  stroke: #e9e2ff;
  stroke-opacity: 0.8;
  stroke-width: 1.5;
}
.phone .fan {
  display: none;
}

/* ── the display: a hologram in the air over Minerva's console, in front of you. It is nearer than the
      window, so it is placed from the console, not from the window's frame: its lower edge a little
      above the console's top (--gap), over the sill and the crew there, on a fan of the console's
      light (.fan). It switches on like an old television: a dot, a line, a picture. A taller panel grows
      upward, as far as the logo's panel. ── */
.display-spot {
  --gap: calc(30px * var(--s));
  position: absolute;
  left: 0;
  right: 0;
  top: calc(var(--deck-top) + var(--sh) * 0.262);
  /* (the console's top edge is at --deck-top + --sh * 0.8483 - 34px * --sc: .console-spot) */
  bottom: calc(100% - var(--deck-top) - var(--sh) * 0.8483 + 34px * var(--sc) + var(--gap));
  display: flex;
  justify-content: center;
  align-items: flex-end;
  pointer-events: none;
}
.display-spot:has(.scroll) {
  top: calc(var(--deck-top) + var(--sh) * 0.243);
}
.you {
  position: relative;
  max-height: 100%;
  display: flex;
  flex-direction: column;
  opacity: 0;
  pointer-events: none;
  transform-origin: 50% 50%;
  filter: drop-shadow(0 0 14px #8b5cf680);
}
/* faint scan lines, and the white of the tube as it warms up */
.you::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 3;
  border-radius: calc(18px * var(--sd));
  pointer-events: none;
  background: repeating-linear-gradient(#ffffff0a 0 1px, transparent 1px 3px);
}
.you::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 4;
  border-radius: calc(18px * var(--sd));
  pointer-events: none;
  background: #fff;
  opacity: 0;
}
.on .you {
  opacity: 0.96;
  pointer-events: auto;
  animation: tv-on 0.55s both;
}
.on .you::after {
  animation: tv-flash 0.55s both;
}
.shut .you {
  animation: tv-off 0.42s both;
}
.shut .you::after {
  animation: tv-flash 0.42s reverse both;
}
@keyframes tv-on {
  0% {
    opacity: 1;
    transform: scale(0.012, 0.012);
    animation-timing-function: cubic-bezier(0.2, 0.7, 0.2, 1);
  }
  38% {
    opacity: 1;
    transform: scale(1, 0.008);
    animation-timing-function: cubic-bezier(0.3, 0, 0.2, 1);
  }
  100% {
    opacity: 0.96;
    transform: none;
  }
}
@keyframes tv-off {
  0% {
    opacity: 0.96;
    transform: none;
    animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.4);
  }
  55% {
    opacity: 1;
    transform: scale(1, 0.008);
    animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.4);
  }
  96% {
    opacity: 1;
    transform: scale(0.012, 0.012);
  }
  100% {
    opacity: 0;
    transform: scale(0.012, 0.012);
  }
}
@keyframes tv-flash {
  0%,
  40% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

/* the title's own panels on the display: their own look, a little smaller so the glass holds them, and
   the display's lit edge */
.scroll {
  font-size: calc(14px * max(1, var(--s)));
  width: min(40em, 100vw - 16px);
  min-height: 0;
  overflow-y: auto;
  border-radius: 0.8em;
  box-shadow:
    0 0 0 1.5px #b9a0ffb8,
    0 0 14px #b9a0ff6b;
}
.k-wizard .scroll {
  width: min(44em, 100vw - 16px);
}
.scroll > :deep(*) {
  width: auto;
  max-height: none;
}

/* ── the pilot's display: the ship's card and the pilot's panel ── */
.rowy {
  zoom: var(--sd);
  display: flex;
  gap: 14px;
  width: 664px;
  align-items: flex-start;
}
.well {
  border-radius: 10px;
  border: 1px solid #3f3566;
  background: linear-gradient(180deg, #100b22, #0b0819);
  box-shadow: inset 0 0 10px #0008;
}
.well dl {
  margin: 0;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0 10px;
}
.well dt {
  color: var(--text3);
}
.well dd {
  margin: 0;
  text-align: right;
  font-weight: 500;
}
/* the card: a collectible, in the Orbiter 8's purple */
.pcard {
  --c: #9b6cff;
  --r: 16px;
  --k: 36px;
  flex: none;
  width: 222px;
  height: 310px;
  padding: 10px;
}
.pcard::after {
  border-width: 3.5px;
  inset: -3.5px;
  border-radius: calc(var(--r) + 2.5px);
}
.badge {
  position: absolute !important;
  right: -7px;
  top: -9px;
  z-index: 4 !important;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--yellow);
  color: #1b1531;
  font-size: 12px;
  box-shadow: 0 0 10px #ccff00aa;
}
.banner {
  position: relative;
  overflow: hidden;
  height: 30px;
  border-radius: 15px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 0 5px 0 14px;
  border: 1px solid #ece4ff;
  color: #1b0f3d;
  font-size: 16px;
  font-weight: 700;
  background: linear-gradient(180deg, #e2d6ff, #a887ff 45%, #7c39cd);
  box-shadow: 0 0 10px #8b5cf688;
}
/* room for the longest name: smaller, then cut */
.banner .nm {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.banner .nm.long {
  font-size: 12px;
}
.banner .fact {
  flex: none;
  display: grid;
  place-items: center;
  min-width: 22px;
  height: 22px;
  padding: 0 4px;
  box-sizing: border-box;
  border-radius: 11px;
  font-size: 10.5px;
  border: 1px solid #081a3366;
  background: radial-gradient(circle at 35% 28%, #fff, #e2d6ff 45%, #a887ff);
}
.art {
  position: relative;
  overflow: hidden;
  margin-top: 8px;
  height: 134px;
  border-radius: 10px;
  border: 1px solid #c9b8ff99;
  box-shadow:
    inset 0 0 0 2px #0a0718,
    inset 0 0 20px #000c;
}
.art svg {
  display: block;
  width: 100%;
  height: 100%;
}
.foil {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 70%;
  pointer-events: none;
  transform: translateX(-110%) skewX(-18deg);
  background: linear-gradient(90deg, transparent, #7fd0ff1f 30%, #d6a0ff26 50%, #ffffff30 58%, transparent);
  animation: foil 9s ease-in-out infinite;
}
@keyframes foil {
  0%,
  35% {
    transform: translateX(-110%) skewX(-18deg);
  }
  85%,
  100% {
    transform: translateX(210%) skewX(-18deg);
  }
}
.typeline {
  margin-top: 7px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 10px;
  border-radius: 11px;
  border: 1px solid #8b5cf688;
  background: linear-gradient(180deg, #3a2478, #251650);
  font-size: 11px;
}
.typeline .cap {
  --c: #e2d6ff;
}
.pcard .mine {
  color: var(--yellow2);
  font-weight: 700;
}
.pcard .well {
  margin-top: 7px;
  padding: 6px 10px;
  font-size: 11.5px;
  line-height: 1.45;
}
.pcard .well dd {
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.foot {
  position: absolute !important;
  left: 15px;
  right: 15px;
  bottom: 7px;
  display: flex;
  justify-content: space-between;
  color: var(--text3);
  font-size: 8.5px;
  letter-spacing: 1.3px;
}
/* nothing on file: the card face down, Minerva's seal on its back */
.cback {
  --r: 16px;
  --k: 36px;
  flex: none;
  width: 222px;
  height: 310px;
  transform: rotate(-3deg);
}
.cback .pat {
  position: absolute;
  inset: 12px;
  border-radius: 9px;
  border: 1px solid #b9a0ff66;
  overflow: hidden;
  background:
    repeating-linear-gradient(60deg, #b9a0ff14 0 2px, transparent 2px 16px),
    repeating-linear-gradient(-60deg, #b9a0ff14 0 2px, transparent 2px 16px),
    radial-gradient(circle, #3a2478, #150f2b 78%);
}
.cback .seal {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 112px;
  height: 112px;
  margin: -56px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  border: 1.5px solid #cdbfff;
  background: radial-gradient(circle, #2a1d5a, #120c26 75%);
  box-shadow:
    0 0 18px #8b5cf688,
    inset 0 0 14px #8b5cf655;
}
.cback .seal img {
  width: 96px;
  height: 96px;
  filter: drop-shadow(0 0 5px #b9a0ffcc);
}
/* a name, no ship: the place a card will go */
.slot {
  flex: none;
  position: relative;
  width: 222px;
  height: 310px;
  box-sizing: border-box;
  border-radius: 16px;
  border: 2px dashed #8f84c4aa;
  background: #130d2799;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  text-align: center;
}
.slot img {
  width: 118px;
  opacity: 0.2;
  transform: rotate(-35deg);
}
.slot b {
  font-size: 16px;
  font-weight: 500;
}
.slot small {
  color: var(--text2);
  font-size: 12px;
  max-width: 160px;
}

/* the pilot's panel */
.who2 {
  flex: 1;
  min-width: 0;
  height: 310px;
  box-sizing: border-box;
  padding: 14px;
  display: flex;
  flex-direction: column;
}
.who2 .hd {
  display: flex;
  align-items: center;
  gap: 12px;
}
.who2 .hd .med {
  width: 44px;
  height: 44px;
}
.who2 .hd .id {
  min-width: 0;
}
.who2 .hd b {
  display: block;
  font-size: 23px;
  font-weight: 500;
  line-height: 1.1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.who2 .hd b.long {
  font-size: 17px;
}
.pair {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}
.tile {
  --r: 14px;
  --k: 16px;
  flex: 1;
  min-width: 0;
  height: 54px;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 0 8px 0 9px;
}
.tile .med {
  width: 36px;
  height: 36px;
}
.tile .words {
  flex: 1;
  min-width: 0;
  line-height: 1.2;
}
.tile .words b {
  display: block;
  font-size: 15px;
  font-weight: 500;
  white-space: nowrap;
}
.who2 .well {
  margin-top: 10px;
  padding: 8px 12px;
  font-size: 12.5px;
  line-height: 1.5;
}
.steps {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  font-size: 13.5px;
}
.steps span {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--text2);
}
.steps i {
  flex: none;
  width: 18px;
  height: 18px;
  box-sizing: border-box;
  border-radius: 50%;
  border: 1.5px solid #8f84c4;
}
.steps .done {
  color: var(--text);
}
.steps .done i {
  border-color: var(--yellow);
  background: radial-gradient(circle, var(--yellow) 0 38%, transparent 44%);
  box-shadow: 0 0 8px #ccff0088;
}
.steps .next i {
  border-color: #fff;
  box-shadow: 0 0 8px var(--lav);
}
.who2 .grow {
  flex: 1;
}
/* the main action: our purple pill, lit, a jewel at each end, and a sheen that crosses it now and then */
.caps {
  position: relative;
  margin: 0 12px;
}
.caps .jewel {
  --c: #c9b8ff;
}
.main {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 54px;
  padding: 0 12px;
  border-radius: 27px;
  font: inherit;
  font-size: 19px;
  font-weight: 700;
  cursor: pointer;
  transition: filter 0.15s;
}
.main:hover:not(:disabled) {
  filter: brightness(1.12);
}
.main:active:not(:disabled) {
  transform: translateY(1px);
}
.main:disabled {
  cursor: default;
  filter: saturate(0.5) brightness(0.75);
}
.main > span {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  max-width: 100%;
  line-height: 1.15;
}
.main small {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #e6dcf5;
  font-size: 11px;
  font-weight: 400;
}
.sheen.late {
  animation-delay: -2.4s;
}

/* ── Minerva's console: it stands in front of you, across the floor's strip: a stand rising from the
      bottom of the screen, a sloped top with her screen and one lit key ── */
.console-spot {
  position: absolute;
  left: 50%;
  top: calc(var(--deck-top) + var(--sh) * 0.8483 - 34px * var(--sc));
  bottom: 0;
  width: calc(500px * var(--sc));
  transform: translateX(-50%);
  pointer-events: none;
}
.console {
  zoom: var(--sc);
  position: relative;
  display: block;
  width: 500px;
  height: 100%;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
  pointer-events: auto;
}
.console:focus-visible {
  outline: none;
}
.console:focus-visible .top {
  outline: 2px solid #c3b3da;
  outline-offset: 3px;
}
.console .stand {
  position: absolute;
  left: 90px;
  right: 90px;
  top: 60px;
  bottom: 0;
  clip-path: polygon(8% 0, 92% 0, 100% 100%, 0 100%);
  /* lit from behind: its near face is dim, with light only along its edges */
  background: linear-gradient(90deg, #3a2f6a, #17112e 9%, #120c26 50%, #17112e 91%, #3a2f6a);
}
.console .top {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 78px;
  box-sizing: border-box;
  border-radius: 16px 16px 10px 10px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 14px 4px 12px;
  border: 1.5px solid #8b7bd0;
  border-bottom-width: 5px;
  border-bottom-color: #17112e;
  background: linear-gradient(#3a2f6a, #221a48 55%, #17112e);
  box-shadow:
    inset 0 1.5px 0 #cdbfff,
    0 10px 26px #000c,
    0 0 30px #8b5cf655;
}
.console .screen {
  flex: 1;
  min-width: 0;
  height: 54px;
  box-sizing: border-box;
  border-radius: 10px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 12px 0 6px;
  border: 1px solid #0b0818;
  background: linear-gradient(#0b0818, #150f2b);
  box-shadow:
    inset 0 0 14px #8b5cf655,
    inset 0 2px 5px #000;
}
.console .her {
  flex: none;
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
}
.console .her img {
  width: 38px;
  height: 38px;
  filter: drop-shadow(0 0 5px #b9a0ffcc);
}
.console .txt {
  flex: 1;
  min-width: 0;
  line-height: 1.2;
}
.console .txt b,
.console .txt small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.console .txt b {
  font-size: 15px;
  font-weight: 500;
  text-shadow: 0 0 8px #b9a0ff99;
}
.console .txt small {
  color: var(--text2);
  font-size: 12px;
}
.console .key {
  flex: none;
  width: 52px;
  height: 52px;
  box-sizing: border-box;
  border-radius: 50%;
  display: grid;
  place-items: center;
  border: 2px solid #0b0818;
  background: radial-gradient(circle at 35% 30%, #cdbfff, #7b4fe6 55%, #3a1d8a);
  box-shadow:
    0 4px 0 #17112e,
    0 0 16px #8b5cf6;
  transition:
    transform 0.12s,
    box-shadow 0.12s;
}
/* the power sign */
.console .key i {
  position: relative;
  width: 18px;
  height: 18px;
  box-sizing: border-box;
  border-radius: 50%;
  border: 2.5px solid #fff;
  border-top-color: transparent;
}
.console .key i::after {
  content: '';
  position: absolute;
  left: 50%;
  top: -6px;
  width: 2.5px;
  height: 10px;
  margin-left: -1.25px;
  background: #fff;
  border-radius: 2px;
}
/* until it has been pressed once, the key asks for it: a slow ring of light */
.title-deck:not(.on, .shut) .console .key {
  animation: ask 2.8s ease-in-out infinite;
}
@keyframes ask {
  0%,
  100% {
    box-shadow:
      0 4px 0 #17112e,
      0 0 14px #8b5cf6,
      0 0 0 0 #cdbfff66;
  }
  55% {
    box-shadow:
      0 4px 0 #17112e,
      0 0 22px #b9a0ff,
      0 0 0 9px #cdbfff00;
  }
}
.console:hover .key {
  filter: brightness(1.2);
}
.console:active .key,
.on .console .key {
  transform: translateY(3px);
  box-shadow:
    0 1px 0 #17112e,
    0 0 22px #ccff0088;
}
/* (its top edge is the projector: lit while a display is up) */
.on .console .top {
  box-shadow:
    inset 0 2px 0 #fff,
    0 -5px 16px #cdbfff99,
    0 10px 26px #000c,
    0 0 30px #8b5cf655;
}
.on .console .key {
  background: radial-gradient(circle at 35% 30%, #fff, #b9a0ff 55%, #7b4fe6);
}
.console .leds {
  position: absolute;
  left: 50%;
  top: 92px;
  display: flex;
  gap: 8px;
  transform: translateX(-50%);
}
.console .leds i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #74cf84;
  box-shadow: 0 0 6px #74cf84;
}
.console .leds i:nth-child(2) {
  background: #cdbfff;
  box-shadow: 0 0 6px #b9a0ff;
}

.version {
  position: absolute;
  right: 1.2em;
  bottom: 0.7em;
  margin: 0;
  font-size: 11.5px;
  color: var(--text3);
}
/* dev builds: the ways to the other labs, out of the way on the floor */
.ctl {
  position: absolute;
  left: 1.2em;
  bottom: 0.7em;
  margin: 0;
  display: flex;
  gap: 6px;
  font-size: 11.5px;
  opacity: 0.7;
}
.ctl a {
  color: var(--text2);
  background: var(--s1);
  border: 1px solid #5a4c8c;
  border-radius: 12px;
  padding: 3px 10px;
  text-decoration: none;
}

/* ── a phone held upright sees the middle of the window, and the strip's ends are off screen: the
      pill and the gems go to the window's top edge (as in the lab), and the pilot's display is laid
      out narrow: the card small beside the pilot's panel ── */
.phone .spot {
  top: 18.75%;
  /* tucked up into the window's frame */
  --tx: 0px;
  --ty: calc(-44px * var(--s));
}
.phone .pill-spot {
  left: calc(var(--sw) / 2 - 50vw + 10px);
  transform: translate(0, -50%);
}
.phone .pillbar code {
  display: none;
}
.phone .tools-spot {
  left: auto;
  right: calc(var(--sw) / 2 - 50vw + 6px);
  transform: translate(0, calc(-19px * var(--s)));
}
.phone .tools {
  gap: 6px;
}
.phone .tools .med {
  width: 38px;
  height: 38px;
}
/* (three gems: the labels a little smaller, so "Network" clears the screen's edge) */
.phone .tools button {
  width: 48px;
  font-size: 10px;
}
/* (the display stays where it was, hung from the top of the window: there is no room to stand it apart) */
.phone .display-spot {
  top: calc(var(--deck-top) + var(--sh) * 0.288);
  bottom: calc(var(--deck-top) + var(--sh) * 0.175 + 22px * var(--s));
  align-items: flex-start;
}

.phone .display-spot:has(.scroll) {
  top: calc(var(--deck-top) + var(--sh) * 0.246);
  bottom: calc(var(--deck-top) + var(--sh) * 0.175 + 12px);
}
.phone .rowy {
  width: 360px;
  gap: 8px;
  align-items: stretch;
}
.phone .pcard,
.phone .cback,
.phone .slot {
  zoom: 0.66;
}
.phone .who2 {
  height: auto;
  padding: 10px;
}
.phone .who2 .hd {
  gap: 9px;
}
.phone .who2 .hd .med {
  width: 34px;
  height: 34px;
}
.phone .who2 .hd b {
  font-size: 18px;
}
.phone .who2 .hd b.long {
  font-size: 14px;
}
.phone .pair {
  margin-top: 9px;
  gap: 6px;
}
.phone .tile {
  height: 44px;
  padding: 0 6px;
  gap: 6px;
}
.phone .tile .med {
  width: 26px;
  height: 26px;
}
.phone .tile .words b {
  font-size: 13px;
}
.phone .who2 .well,
.phone .steps span:last-child {
  display: none;
}
.phone .steps {
  margin-top: 10px;
  font-size: 12.5px;
}
.phone .caps {
  margin: 8px 6px 0;
}
.phone .main {
  height: 46px;
  font-size: 17px;
}
.phone .console-spot {
  top: calc(var(--deck-top) + var(--sh) * 0.8483 - 30px * var(--sc));
}
.phone .ctl {
  left: 50%;
  bottom: auto;
  top: 0.5em;
  transform: translateX(-50%);
  white-space: nowrap;
}
.phone .version {
  display: none;
}

@media (prefers-reduced-motion: reduce) {
  .title-deck *,
  .title-deck *::before,
  .title-deck *::after {
    animation: none !important;
    transition: none !important;
  }
}
</style>

<style>
/* The title's own panels (network, the wizard, Minerva's) on the display, in the game's menus' look
   (2026-12-22, one design language): the menus' inside color (palette.js MENU_INSIDE) for their ground,
   and the kit's buttons (hud/kit.css): a plain one is .k-quiet's lavender outline, .primary the lit
   purple pill of .k-main. Here only: the flat title, the intro and the labs keep title-screen.vue's. */
.title-deck .side-panel {
  border: 0;
  background: var(--o8-inside);
  box-shadow: none;
}
.title-deck .side-panel h2 {
  color: #ffffff;
  font-size: 24px;
}
.title-deck .o8-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 40px;
  box-sizing: border-box;
  padding: 0 16px;
  border: 1.5px solid #b9a0ffb3;
  border-radius: 20px;
  background: #ffffff10;
  color: #ffffff;
  font-size: 14px;
  font-weight: bold;
}
.title-deck .o8-button:hover:not(:disabled) {
  border-color: #e2d8ff;
  background: #ffffff26;
}
.title-deck .o8-button.small {
  min-height: 32px;
  padding: 0 12px;
  font-size: 12px;
}
.title-deck .o8-button.primary {
  min-height: 46px;
  padding: 0 22px;
  border-color: #e2d8ff;
  background: linear-gradient(180deg, #b49bff, #7b4fe6 52%, #5631c4);
  box-shadow:
    0 0 18px #8b5cf6aa,
    0 0 0 1px #0a0718,
    inset 0 1px 0 #ffffffaa,
    inset 0 -8px 14px #3a1f9088;
  color: #ffffff;
  font-size: 16px;
}
.title-deck .o8-button.primary:hover:not(:disabled) {
  background: linear-gradient(180deg, #c9b6ff, #8b5cf6 52%, #6a3fe0);
}
</style>
