<template>
  <!--
    The intro: a new pilot's last night on Earth, and the way into the game (docs/mockups/intro-3d/: Koda's
    direction and the build plan). First person, in 3D (three/intro/): you stand outside unit 7-2216, file
    your name at the reader by its door (the first transaction), and Minerva lets you in and locks the door
    behind you. The console turns the power on for a 24-hour grace; the room is yours to use; you choose a
    corporate sponsor on the console, take the job, wait for the car, and leave. Body storage, then naming
    your ship floating in white (the second transaction), and you wake in the game itself.

    This file is the story: what happens when, what can be used, every word and overlay. The scene draws and
    moves; Minerva's screens (intro-scanner, intro-console, intro-naming, intro-notice) talk. The TV is
    worked on the TV itself (Koda: no menu for it): at the set, a click on it changes the channel.
    Phones, the Efficient setting and machines without WebGL get the plain version (intro-plain.vue).
  -->
  <div class="intro-screen" :class="{ plain }">
    <intro-plain v-if="plain" />
    <template v-else>
      <canvas ref="canvas" class="scene" :class="{ pointing: Boolean(hoverKey) }"></canvas>

      <!-- what you can use, as real buttons: keys, the gamepad and screen readers reach them; focus shows the name -->
      <div class="things" aria-label="Things you can use">
        <button
          v-for="key in usableKeys"
          :key="key"
          type="button"
          class="thing"
          :tabindex="overlayOpen ? -1 : 0"
          @click.stop="use(key)"
          @focus="focusKey = key"
          @blur="focusKey = focusKey === key ? null : focusKey"
        >
          {{ LABELS[key] }}
        </button>
      </div>
      <span v-if="nameTag" class="name-tag" :style="nameTag.style">{{ nameTag.text }}</span>

      <!-- the status line -->
      <header v-if="!['leaving', 'freeze', 'naming'].includes(phase)" class="status">
        <span class="status-text">{{ statusText }}</span>
        <span class="status-buttons">
          <button type="button" class="k-quiet small" @click="toTitle">Title</button>
          <button v-if="canSkip" type="button" class="k-quiet small" @click="skipIntro">
            Advance intro
          </button>
        </span>
      </header>

      <!-- Minerva's screens -->
      <transition name="intro-pop">
        <intro-scanner
          v-if="overlay === 'scanner'"
          :phase="scannerPhase"
          :registration="callsignRegistration"
          :pilot-name="pilotName"
          @submit="fileName"
          @retry="retryName"
          @close="closeScanner"
          @done="filed"
        />
      </transition>
      <transition name="intro-grow">
        <intro-console
          v-if="overlay === 'console'"
          ref="console"
          :style="growFrom('console')"
          :tab="consoleTab"
          :job-step="jobStep"
          :corp="corp"
          :corp-names="corporationNames"
          :subscription="subscription"
          :health="health"
          :hits="hits"
          :pilot-name="pilotName"
          :countdown="countdown"
          :power-fresh="powerFresh"
          @tab="onTab"
          @job-step="jobStep = $event"
          @subscribe="subscribe"
          @accept="acceptJob"
          @close="closeConsole"
        />
      </transition>
      <transition name="intro-slide">
        <intro-notice v-if="notice" :key="notice.key" v-bind="notice" @close="notice = null" />
      </transition>

      <!-- naming your ship, floating in white: you're in a computer -->
      <div v-if="phase === 'naming'" class="white-room">
        <intro-naming :registration="shipRegistration" :pilot-name="pilotName" :corp="corp" @submit="nameShip" @retry="retryShip" />
      </div>

      <!-- the blink: lids over everything, the console included -->
      <div class="lids" :class="{ shut: blinking }" aria-hidden="true"><i></i><i></i></div>
      <div class="whiteout" :class="{ on: whiteout }" aria-hidden="true"></div>
    </template>
  </div>
</template>

<script>
import { mapActions, mapState } from 'pinia'
import { useChainStore } from '@/stores/chain'
import { useGameStateStore } from '@/stores/gamestate'
import { useOnboardingStore } from '@/stores/onboarding'
import { useUIStore } from '@/stores/ui'
import { THREE_MODE } from '@/libs/three-mode'
import {
  BALANCE,
  CURFEW_WHY,
  HEALTH,
  MESSAGE_TITLES,
  SAY,
  VAPE_HITS_BEFORE,
  corporation,
  introStart,
  loadSubscription,
  clearSubscription,
  saveSubscription
} from '@/libs/intro'
import IntroScanner from './intro-scanner.vue'
import IntroConsole from './intro-console.vue'
import IntroNaming from './intro-naming.vue'
import IntroNotice from './intro-notice.vue'
import IntroPlain from './intro-plain.vue'

const NOTICE_MS = 7000
const LABELS = {
  reader: 'ID reader',
  door: 'Door',
  console: 'Minerva’s console',
  tv: 'TV',
  bed: 'Bed',
  vape: 'Vape',
  pillow: 'Pillow',
  switch: 'Light switch',
  glass: 'Balcony',
  window: 'Window',
  'rail-console': 'Minerva',
  slot: 'Card slot',
  inside: 'Back inside'
}
/** The car: how long it says it'll be (s), how long that's shown before the blink (ms), and the blink (ms). */
const CAR = { says: 47 * 60 + 12, waitMs: 4200, blinkMs: 900 }
/** Phones, small windows and the Efficient setting get the plain intro. */
const wantsPlain = () => !THREE_MODE || window.innerWidth < 760 || window.innerWidth / window.innerHeight < 0.9

export default {
  name: 'IntroScreen',
  components: { IntroScanner, IntroConsole, IntroNaming, IntroNotice, IntroPlain },
  data() {
    return {
      LABELS,
      plain: wantsPlain(),
      /** hall · dark · lit · car · leaving · freeze · naming */
      phase: 'hall',
      /** Where you stand (the scene's stops). */
      stop: 'hall',
      /** scanner · console · null */
      overlay: null,
      scannerPhase: 'name',
      consoleTab: 'Account',
      jobStep: 'board',
      powerFresh: false,
      power: false,
      fluorescent: false,
      subscription: null,
      channel: 0,
      health: HEALTH,
      hits: VAPE_HITS_BEFORE,
      countdown: null,
      notice: null,
      noticeCount: 0,
      hoverKey: null,
      focusKey: null,
      /** Advance intro was pressed: after the next thing that needs you, carry on to the one after (the job). */
      skipping: false,
      blinking: false,
      whiteout: false,
      busy: false,
      sceneReady: false,
      reduced: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    }
  },
  computed: {
    ...mapState(useChainStore, ['chainId', 'account']),
    ...mapState(useGameStateStore, ['haveAvatar', 'haveShip', 'gameDataLoaded', 'avatar']),
    ...mapState(useOnboardingStore, ['registration', 'callsigns', 'corporationNames']),
    corp() {
      return this.subscription ? corporation(this.subscription, this.corporationNames) : null
    },
    corps() {
      return [1, 2, 3].map((id) => corporation(id, this.corporationNames))
    },
    pilotName() {
      return this.avatar?.name || this.callsignRegistration?.name || ''
    },
    callsignRegistration() {
      return this.registration?.kind === 'callsign' ? this.registration : null
    },
    shipRegistration() {
      return this.registration?.kind === 'ship' ? this.registration : null
    },
    overlayOpen() {
      return Boolean(this.overlay) || this.phase === 'naming'
    },
    /** What answers the pointer now: by phase, then by where you stand. */
    usableKeys() {
      if (this.busy || this.overlay || !this.sceneReady) return []
      if (this.phase === 'hall') return ['reader']
      if (this.phase === 'dark') return ['slot', 'console', 'switch']
      if (this.phase !== 'lit') return []
      switch (this.stop) {
        case 'bed':
          // (whatever you can see from the bed answers: the console and the TV too)
          return ['vape', 'pillow', 'tv', 'console']
        case 'lying':
          return []
        case 'balcony':
          return ['vape', 'rail-console', 'inside']
        case 'tv':
          // at the set: the set itself (the channel), and the rest of the room
          return ['tv', 'console', 'bed', 'switch', 'glass', 'window', 'door']
        default: {
          // in the room, and at the window or the door: everything in the room but where you stand
          const all = ['console', 'tv', 'bed', 'switch', 'glass', 'window', 'door', 'slot']
          return all.filter((key) => key !== this.stop)
        }
      }
    },
    /** Only for the keyboard: which thing has focus. Nothing pops up on hover, and there's no line of what to
     *  do (Koda: no context help; Minerva's lines, the glow and the pointer are enough to find your way). */
    nameTag() {
      const key = this.focusKey
      if (!key || !this.usableKeys.includes(key) || !this.scene) return null
      const at = this.scene.anchor(key)
      if (!at) return null
      const text = LABELS[key]
      return { text, style: { left: `${at.x}px`, top: `${Math.max(56, at.y - 18)}px` } }
    },
    statusText() {
      const narrow = window.innerWidth < 900
      if (this.phase === 'hall') return narrow ? '23:41 · Block 7' : '23:41 · Block 7 · Corridor 22, outside unit 7-2216'
      if (!this.power) return narrow ? '23:41 · No power' : '23:41 · Unit 7-2216 · No power'
      return narrow ? '23:41 · Curfew' : `23:41 · Curfew: ${CURFEW_WHY} · Block 7 · Unit 7-2216`
    },
    /** Skipping jumps to the next thing that needs you; nothing skips a move on its way, or a transaction. */
    canSkip() {
      if (this.busy || this.phase === 'leaving' || this.phase === 'naming') return false
      if (this.overlay === 'scanner' && this.callsignRegistration) return false
      return true
    }
  },
  watch: {
    'registration.status'(status) {
      const reg = this.registration
      // (the plain intro runs its own story)
      if (!reg || this.plain) return
      if (reg.kind === 'callsign' && status === 'done') this.filed()
      if (reg.kind === 'ship' && status === 'done') this.toGame()
    },
    usableKeys(keys) {
      this.scene?.usable(keys)
    }
  },
  created() {
    // Only a connected pilot without a ship belongs here (the route checks too).
    if (!this.gameDataLoaded || this.haveShip) {
      this.$router.replace(this.haveShip ? '/play' : '/')
      return
    }
    const pending = this.registration?.status === 'sent' ? this.registration.kind : null
    // (a pick saved in an earlier run of a local chain, for a pilot with no name yet)
    if (!this.haveAvatar && pending !== 'callsign') clearSubscription(this.chainId, this.account)
    this.subscription = loadSubscription(this.chainId, this.account)
    this.start = introStart({ haveAvatar: this.haveAvatar, haveShip: this.haveShip, pending })
    this.loadCallsigns()
    this.loadCorporations()
  },
  async mounted() {
    if (this.plain) return
    this.onKeyDown = (event) => this.onKey(event)
    window.addEventListener('keydown', this.onKeyDown)
    this.onIntroCommand = (event) => event.detail?.command === 'back' && this.back()
    window.addEventListener('o8-intro', this.onIntroCommand)
    const { createIntroScene } = await import('@/three/intro/index.js')
    const { flybySound } = await import('@/three/intro/flyer.js')
    if (this.gone) return
    this.flybySound = flybySound()
    this.scene = createIntroScene(this.$refs.canvas, {
      reduced: this.reduced,
      corps: this.corps,
      onUse: (key) => this.use(key),
      onHover: (key) => (this.hoverKey = key),
      onMiss: () => this.clickScene(),
      // (inside, through the glass, as it is; out on the balcony, next to a noisy lane: louder and longer, Koda)
      // ?hand=outline or ?hand=solid: the hand drawn another way (ink is its look) (three/intro/hand.js LOOKS)
      hand: new URLSearchParams(location.search).get('hand')?.replace(/[^a-z]/gi, '').toLowerCase() || undefined,
      onFlyby: (pass) =>
        this.flybySound?.play(pass, this.o8audio?.effectsVolume ?? 0, this.stop === 'balcony' ? { loud: 2.6, long: 1.7, reach: 1.3 } : {})
    })
    if (this.subscription) this.scene.set({ corp: this.subscription })
    await this.scene.goTo('hall', { instant: true })
    await this.scene.ready
    if (this.gone) return
    this.sceneReady = true
    this.scene.usable(this.usableKeys)
    if (this.phase === 'hall') this.o8audio?.speak('introHallway')
    // back in the middle of things after a reload
    if (this.start === 'escort') return this.toNaming({ quietly: true })
    if (this.start === 'filing') this.openScanner('filing')
  },
  beforeUnmount() {
    this.gone = true
    this.timers?.forEach(clearTimeout)
    clearTimeout(this.noticeTimer)
    clearInterval(this.carClock)
    this.flybySound?.dispose()
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('o8-intro', this.onIntroCommand)
    this.o8audio?.speaking?.pause()
    this.o8audio?.stopRadio()
    this.scene?.dispose()
  },
  methods: {
    ...mapActions(useOnboardingStore, ['register', 'clearRegistration', 'loadCallsigns', 'loadCorporations']),

    later(ms, run) {
      this.timers = this.timers ?? []
      this.timers.push(setTimeout(run, this.reduced ? Math.min(ms, 200) : ms))
    },
    wait(ms) {
      return new Promise((resolve) => this.later(ms, resolve))
    },
    click() {
      this.o8audio?.playEffect('click')
    },
    /** A notice from Minerva; `hold` keeps it up until it's dismissed or replaced. */
    say(title, body, { hold = false, ...more } = {}) {
      clearTimeout(this.noticeTimer)
      this.notice = { key: ++this.noticeCount, title, body, state: 'talking', ...more }
      if (!hold) this.noticeTimer = setTimeout(() => (this.notice = null), NOTICE_MS)
    },
    /** Where an overlay grows from: its thing on screen. */
    growFrom(key) {
      const at = this.scene?.anchor(key)
      if (!at) return {}
      return { '--grow-x': `${(at.x / window.innerWidth) * 100}%`, '--grow-y': `${(at.y / window.innerHeight) * 100}%` }
    },
    /** Moves to a stop; nothing answers while you're on your way. */
    async goTo(stop) {
      // the vape stays in your hand only where you sit with it: the bed (and lying there), the balcony
      if (!['bed', 'lying', 'balcony'].includes(stop)) this.scene.set({ hand: null })
      this.stop = stop
      this.busy = true
      try {
        await this.scene.goTo(stop)
      } finally {
        this.busy = false
      }
    },

    // ---- using things
    async use(key) {
      if (!this.usableKeys.includes(key)) return
      this.o8audio?.unlock()
      this.click()
      this.notice = null
      switch (key) {
        case 'reader':
          return this.openScanner(this.haveAvatar ? 'known' : 'name')
        case 'switch':
          if (!this.power) return this.noPower()
          this.fluorescent = !this.fluorescent
          return this.scene.set({ fluorescent: this.fluorescent })
        case 'slot':
          if (this.phase === 'dark') return this.cardIn()
          this.o8audio?.speak('introCardStays')
          return this.say('Minerva', SAY.cardStays, { state: 'skeptical' })
        case 'console':
        case 'rail-console':
          if (this.phase === 'dark') return this.noPower()
          return this.toConsole(key === 'rail-console')
        case 'tv':
          if (this.stop === 'tv') return this.nextChannel()
          return this.goTo('tv')
        case 'bed':
          // sit first; the vape comes up as you sit (the scene's bed stop holds it)
          return this.goTo('bed')
        case 'vape':
          return this.hit()
        case 'pillow':
          this.scene.set({ lying: true, hand: null })
          return this.goTo('lying')
        case 'glass':
          // (the vape comes up as you reach the rail: the scene's balcony stop)
          return this.goTo('balcony')
        case 'inside':
          this.scene.set({ hand: null })
          return this.goTo('room')
        case 'window':
          return this.goTo('window')
        case 'door':
          await this.goTo('door')
          if (this.corp) this.say(this.corp.name + ' · Curfew', this.corp.curfew, { hold: true })
          else {
            this.say('Minerva · Public notice', SAY.curfew, { hold: true })
            this.o8audio?.speak('introCurfew')
          }
      }
    },
    /** A click on nothing (the scene's onMiss: not the end of a drag) steps back. */
    clickScene() {
      // with her console or the TV open, a click outside it closes it (not while it's busy: a registration, the car)
      if (this.overlay === 'console') {
        if (!this.$refs.console?.locked) this.back()
        return
      }
      if (this.busy || this.overlayOpen) return
      if (this.phase === 'lit' || this.phase === 'dark') this.back()
    },
    /** Back out one step: an overlay, lying down, a stop. */
    back() {
      if (this.busy) return
      if (this.overlay === 'scanner') return this.closeScanner()
      if (this.overlay === 'console') return this.closeConsole()
      if (this.phase !== 'lit') return
      if (this.stop === 'lying') {
        this.click()
        this.scene.set({ lying: false, hand: 'vape' })
        return this.goTo('bed')
      }
      if (this.stop !== 'room') {
        this.click()
        this.notice = null
        this.scene.set({ hand: null })
        return this.goTo('room')
      }
    },
    onKey(event) {
      if (event.target.closest?.('input, textarea')) return
      // (inside the console, its own Esc closes it and stops there)
      if (event.key === 'Escape') this.back()
      else if ((event.key === 's' || event.key === 'S') && !event.ctrlKey && !event.metaKey && this.canSkip && !this.overlay)
        this.skipIntro()
    },

    // ---- the vape: Minerva counts
    async hit() {
      if (this.hitting) return
      this.hitting = true
      await this.scene.play('hit')
      this.hitting = false
      this.hits++
      const before = this.health
      this.health = Math.max(1, this.health - 1)
      this.later(400, () => {
        if (this.overlay) return
        this.say(`Health score ${this.health}${this.health < before ? ' (−1)' : ''}`, SAY.vape(this.hits, this.health), {
          attention: true,
          state: 'skeptical'
        })
      })
    },
    /** The next picture: adverts (every sponsor's, before you choose; then your sponsor's) and the film guide. */
    nextChannel() {
      this.channel++
      this.scene.set({ tv: 'ads', channel: this.channel })
    },

    // ---- the hallway: your name, the first transaction
    /** The console or the light switch, in the dark. */
    noPower() {
      this.o8audio?.speak('introNoPower')
      return this.say('No power', SAY.noPower, { state: 'skeptical' })
    },
    openScanner(phase) {
      this.scannerPhase = phase
      this.scene.set({ hand: 'card' })
      this.overlay = 'scanner'
    },
    fileName(name) {
      this.scannerPhase = 'filing'
      this.register('callsign', name)
    },
    retryName() {
      this.clearRegistration()
      this.scannerPhase = 'name'
    },
    closeScanner() {
      if (this.scannerPhase === 'filing') return
      this.click()
      this.overlay = null
      this.scene.set({ hand: null })
    },
    /** Your name is on file (or was): Minerva opens the door, you step in, it locks behind you. */
    async filed() {
      if (this.phase !== 'hall') return
      // (the scanner closes at once: she says it as the door opens)
      this.o8audio?.speak('introVerified')
      this.overlay = null
      this.clearRegistration()
      this.scene.set({ hand: null })
      this.busy = true
      this.stop = 'door'
      await this.scene.play('arrive')
      if (this.gone) return
      this.busy = false
      this.phase = 'dark'
      // facing the door as it locks; she speaks, and you turn back to the room
      this.say('Minerva', SAY.arrive, { hold: true })
      // the welcome, then (still in the dark) where the power comes from
      this.o8audio?.speak('introWelcome')?.addEventListener(
        'ended',
        () => !this.gone && this.phase === 'dark' && !this.busy && this.o8audio?.speak('introPowerOff'),
        { once: true }
      )
      // (facing the door: the card slot beside it is where the power comes from)
      if (this.skipping) return this.cardIn()
    },

    // ---- the console: the power, the sponsor, the job
    /** Your card in the slot by the door, as in a hotel: the power comes on, and you turn to watch the lamps come up. */
    async cardIn() {
      if (this.phase !== 'dark' || this.busy) return
      this.busy = true
      this.notice = null
      if (this.stop !== 'door') {
        this.stop = 'door'
        await this.scene.goTo('door')
      }
      this.scene.set({ hand: 'card' })
      await this.wait(1100)
      this.scene.set({ hand: null })
      const lighting = this.scene.play('powerOn')
      this.o8audio?.playEffect('click')
      await this.wait(500)
      this.stop = 'room'
      await this.scene.goTo('room')
      await lighting
      this.busy = false
      this.power = true
      this.phase = 'lit'
      this.scene.set({ power: true, tv: this.corp ? 'ads' : 'sponsor' })
      this.o8audio?.startRadio()
      this.say('Minerva', this.corp ? SAY.powerOnSponsored(this.corp.name) : SAY.powerOn, { hold: true })
      if (!this.corp) this.o8audio?.speak('introPowerOn')
      if (this.skipping) this.toConsole()
    },
    async toConsole(fromRail = false) {
      if (!fromRail) await this.goTo('console')
      this.openConsole()
    },
    openConsole(tab, jobStep) {
      this.consoleTab = this.subscription ? (tab ?? this.consoleTab ?? 'Account') : 'Sponsor'
      if (jobStep) this.jobStep = jobStep
      // (she speaks inside her console: no notice over it)
      this.notice = null
      this.overlay = 'console'
    },
    closeConsole() {
      if (this.phase === 'car') return
      this.click()
      this.overlay = null
      this.powerFresh = false
      // closing it steps back from the desk too (Koda: one click, not two)
      if (this.stop === 'console') this.goTo('room')
    },
    /** Chosen (after the console's registration): the TV, the console's band and the mail change with it. */
    subscribe(id) {
      this.subscription = id
      saveSubscription(this.chainId, this.account, id)
      useOnboardingStore().corporation = id
      this.scene.set({ corp: id, tv: 'ads' })
      if (this.skipping) {
        this.skipping = false
        this.ignoreTab = true
        this.openConsole('Jobs', 'job')
      }
    },
    /** The console asks for a tab (after a registration it asks for Mail: not when skipping on to the job). */
    onTab(tab) {
      if (this.ignoreTab) {
        this.ignoreTab = false
        return
      }
      this.consoleTab = tab
    },
    /** The job is yours: a car is on its way. A blink, and it's nearly here. */
    async acceptJob() {
      this.skipping = false
      this.phase = 'car'
      this.jobStep = 'car'
      this.o8audio?.speak('introCar')
      this.countdown = CAR.says
      clearInterval(this.carClock)
      this.carClock = setInterval(() => this.countdown > 3 && this.countdown--, 1000)
      await this.wait(CAR.waitMs)
      clearInterval(this.carClock)
      this.blinking = true
      await this.wait(CAR.blinkMs)
      this.countdown = 3
      this.blinking = false
      for (let left = 2; left >= 0; left--) {
        await this.wait(1000)
        this.countdown = left
      }
      this.leave()
    },
    /** Your transportation has arrived: the door opens on a bright hallway, and white. */
    async leave() {
      if (this.phase === 'leaving' || this.gone) return
      clearInterval(this.carClock)
      this.phase = 'leaving'
      // (her console says it, if it's open)
      if (this.overlay !== 'console') this.say('Minerva', SAY.carArrived)
      this.o8audio?.speak('introCarArrived')
      await this.wait(1600)
      this.overlay = null
      this.notice = null
      this.scene.set({ hand: null, lying: false, fluorescent: false })
      this.o8audio?.stopRadio(2500)
      await this.scene.play('leave')
      this.whiteout = true
      await this.wait(1400)
      this.freeze()
    },
    /** Body storage: out of the white, and back into it. */
    async freeze() {
      if (this.gone) return
      this.phase = 'freeze'
      this.whiteout = false
      await this.scene.play('freeze')
      this.whiteout = true
      await this.wait(1200)
      this.toNaming()
    },

    // ---- naming your ship, in white: the second transaction
    toNaming() {
      if (this.gone) return
      this.phase = 'naming'
      this.whiteout = false
      this.overlay = null
      this.notice = null
    },
    nameShip(name) {
      this.shipName = name
      useOnboardingStore().corporation = this.subscription
      this.register('ship', name)
    },
    retryShip() {
      this.clearRegistration()
    },
    /** Into the game: it opens white, very close on your ship, and Minerva's first message comes (stores/ui.js landArrival). */
    toGame() {
      const ship = this.shipRegistration?.name || this.shipName || 'your ship'
      useUIStore().arrival = {
        message: { id: 'wake', title: MESSAGE_TITLES.wake, body: SAY.wake(ship, -BALANCE) }
      }
      this.whiteout = true
      this.clearRegistration()
      this.later(500, () => this.$router.push('/play'))
    },

    // ---- leaving
    toTitle() {
      this.click()
      this.$router.push('/')
    },
    /** To the next thing that needs you, and on from there. */
    skipIntro() {
      this.click()
      this.notice = null
      if (this.phase === 'hall') return this.openScanner(this.haveAvatar ? 'known' : 'name')
      if (this.phase === 'dark') {
        this.skipping = true
        return this.cardIn()
      }
      if (this.phase === 'lit') {
        this.scene.set({ lying: false, hand: null })
        if (!this.subscription) {
          this.skipping = true
          return this.openConsole('Sponsor')
        }
        return this.openConsole('Jobs', 'job')
      }
      if (this.phase === 'car') return this.leave()
      if (this.phase === 'freeze') return this.toNaming()
    }
  }
}
</script>

<style scoped>
.intro-screen {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: #030306;
  color: #f1eefa;
  font-family: 'Ubuntu', system-ui, sans-serif;
  text-align: left;
  user-select: none;
}
.intro-screen.plain {
  overflow: auto;
  user-select: auto;
}
.scene {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
}
.scene.pointing {
  cursor: pointer;
}

/* the things as buttons: out of sight, but focusable */
.things {
  position: absolute;
  left: 0;
  top: 0;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.name-tag {
  position: absolute;
  transform: translate(-50%, -100%);
  padding: 4px 12px;
  border: 1px solid #ffffff2e;
  border-radius: 999px;
  background: #1f1936e6;
  color: #f1eefa;
  font-size: 14px;
  white-space: nowrap;
  pointer-events: none;
  z-index: 3;
}

.status {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  background: linear-gradient(#030306cc, #03030600);
  font-family: 'Ubuntu Mono', ui-monospace, monospace;
  font-size: 13px;
  color: #b3a8d0;
  z-index: 4;
}
.status-buttons {
  display: flex;
  gap: 8px;
}
.status .small {
  height: 30px;
  padding: 0 14px;
  font-size: 13px;
}
/* naming your ship: white, and Minerva's console in it */
.white-room {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 50% 45%, #ffffff, #eeeaf8 70%, #e2dcf2);
  z-index: 5;
}

/* the blink: two lids, top and bottom */
.lids i {
  position: absolute;
  left: 0;
  right: 0;
  height: 50%;
  background: #000;
  z-index: 8;
  transition: transform 0.32s cubic-bezier(0.5, 0, 0.6, 1);
  pointer-events: none;
}
.lids i:first-child {
  top: 0;
  transform: translateY(-101%);
}
.lids i:last-child {
  bottom: 0;
  transform: translateY(101%);
}
.lids.shut i {
  transform: none;
}
.whiteout {
  position: absolute;
  inset: 0;
  background: #fff;
  opacity: 0;
  pointer-events: none;
  transition: opacity 1.2s ease;
  z-index: 9;
}
.whiteout.on {
  opacity: 1;
  pointer-events: auto;
}

.intro-pop-enter-active,
.intro-pop-leave-active {
  transition:
    opacity 0.25s,
    transform 0.25s;
}
.intro-pop-enter-from,
.intro-pop-leave-to {
  opacity: 0;
  transform: scale(0.96);
}
.intro-grow-enter-active,
.intro-grow-leave-active {
  transition:
    opacity 0.3s,
    transform 0.35s cubic-bezier(0.3, 0, 0.2, 1);
  transform-origin: var(--grow-x, 50%) var(--grow-y, 50%);
}
.intro-grow-enter-from,
.intro-grow-leave-to {
  opacity: 0;
  transform: scale(0.2);
}
.intro-slide-enter-active,
.intro-slide-leave-active {
  transition:
    opacity 0.3s,
    transform 0.3s;
}
.intro-slide-enter-from,
.intro-slide-leave-to {
  opacity: 0;
  transform: translateY(12px);
}
@media (prefers-reduced-motion: reduce) {
  .lids i,
  .whiteout {
    transition-duration: 0.01s;
  }
}
</style>
<style src="../hud/kit.css"></style>
