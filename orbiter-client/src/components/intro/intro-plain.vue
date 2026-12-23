<template>
  <!-- The intro without the 3D scene (phones, the Efficient setting, no WebGL): Koda, 2026-12-23, "static flat
       screens that have words and a form". Minerva's own screens one after another: your name (the first
       transaction), her console (a sponsor, the job, everything else it has), then naming your ship (the
       second), and the game. intro-screen.vue chooses this. -->
  <section class="intro-plain" :class="'step-' + step">
    <header class="top">
      <span>Block 7 · Unit 7-2216</span>
      <button type="button" class="k-quiet small" @click="toTitle">Title</button>
    </header>

    <intro-scanner
      v-if="step === 'name'"
      class="flat"
      :phase="scannerPhase"
      :registration="callsignRegistration"
      :pilot-name="pilotName"
      @submit="fileName"
      @retry="retryName"
      @close="toTitle"
      @done="filed"
    />
    <intro-console
      v-else-if="step === 'console'"
      class="flat"
      :tab="consoleTab"
      :job-step="jobStep"
      :corp="corp"
      :corp-names="corporationNames"
      :subscription="subscription"
      :health="health"
      :hits="hits"
      :pilot-name="pilotName"
      :countdown="null"
      :power-fresh="powerFresh"
      @tab="consoleTab = $event"
      @job-step="jobStep = $event"
      @subscribe="subscribe"
      @accept="step = 'naming'"
      @close="powerFresh = false"
    />
    <div v-else class="white-room">
      <intro-naming :registration="shipRegistration" :pilot-name="pilotName" :corp="corp" @submit="nameShip" @retry="clearRegistration" />
    </div>
  </section>
</template>

<script>
import { mapActions, mapState } from 'pinia'
import { useChainStore } from '@/stores/chain'
import { useGameStateStore } from '@/stores/gamestate'
import { useOnboardingStore } from '@/stores/onboarding'
import { useUIStore } from '@/stores/ui'
import { BALANCE, HEALTH, MESSAGE_TITLES, SAY, VAPE_HITS_BEFORE, corporation, introStart, loadSubscription, saveSubscription } from '@/libs/intro'
import IntroScanner from './intro-scanner.vue'
import IntroConsole from './intro-console.vue'
import IntroNaming from './intro-naming.vue'

export default {
  name: 'IntroPlain',
  components: { IntroScanner, IntroConsole, IntroNaming },
  data() {
    return {
      /** name · console · naming */
      step: 'name',
      scannerPhase: 'name',
      consoleTab: 'Sponsor',
      jobStep: 'board',
      powerFresh: true,
      subscription: null,
      health: HEALTH,
      hits: VAPE_HITS_BEFORE
    }
  },
  computed: {
    ...mapState(useChainStore, ['chainId', 'account']),
    ...mapState(useGameStateStore, ['haveAvatar', 'haveShip', 'avatar']),
    ...mapState(useOnboardingStore, ['registration', 'corporationNames']),
    corp() {
      return this.subscription ? corporation(this.subscription, this.corporationNames) : null
    },
    pilotName() {
      return this.avatar?.name || this.callsignRegistration?.name || ''
    },
    callsignRegistration() {
      return this.registration?.kind === 'callsign' ? this.registration : null
    },
    shipRegistration() {
      return this.registration?.kind === 'ship' ? this.registration : null
    }
  },
  watch: {
    'registration.status'(status) {
      const reg = this.registration
      if (reg?.kind === 'callsign' && status === 'done') this.filed()
      if (reg?.kind === 'ship' && status === 'done') this.toGame()
    }
  },
  created() {
    this.subscription = loadSubscription(this.chainId, this.account)
    if (this.subscription) this.consoleTab = 'Jobs'
    const pending = this.registration?.status === 'sent' ? this.registration.kind : null
    const start = introStart({ haveAvatar: this.haveAvatar, haveShip: this.haveShip, pending })
    if (start === 'escort') this.step = 'naming'
    else if (start === 'filing') this.scannerPhase = 'filing'
    else if (start === 'lit') this.scannerPhase = 'known'
  },
  methods: {
    ...mapActions(useOnboardingStore, ['register', 'clearRegistration']),
    fileName(name) {
      this.scannerPhase = 'filing'
      this.register('callsign', name)
    },
    retryName() {
      this.clearRegistration()
      this.scannerPhase = 'name'
    },
    filed() {
      if (this.step !== 'name') return
      this.clearRegistration()
      this.step = 'console'
    },
    subscribe(id) {
      this.subscription = id
      saveSubscription(this.chainId, this.account, id)
      useOnboardingStore().corporation = id
    },
    nameShip(name) {
      this.shipName = name
      useOnboardingStore().corporation = this.subscription
      this.register('ship', name)
    },
    toGame() {
      const ship = this.shipRegistration?.name || this.shipName || 'your ship'
      useUIStore().arrival = {
        message: { id: 'wake', title: MESSAGE_TITLES?.wake ?? 'You’re awake', body: SAY.wake(ship, -BALANCE) }
      }
      this.clearRegistration()
      this.$router.push('/play')
    },
    toTitle() {
      this.o8audio?.playEffect('click')
      this.$router.push('/')
    }
  }
}
</script>

<style scoped>
.intro-plain {
  min-height: 100%;
  display: flex;
  flex-direction: column;
  background: radial-gradient(circle at 50% 0%, #2a2350, #0b0918 70%);
}
.top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 14px;
  font-family: 'Ubuntu Mono', ui-monospace, monospace;
  font-size: 13px;
  color: #b3a8d0;
}
.top .small {
  height: 30px;
  padding: 0 14px;
  font-size: 13px;
}
/* Minerva's screens laid flat on the page instead of over a scene */
.flat {
  position: relative !important;
  inset: auto !important;
  margin: 0 auto 24px;
  max-width: 980px;
  width: calc(100% - 20px);
}
.white-room {
  flex: 1;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 50% 45%, #ffffff, #eeeaf8 70%, #e2dcf2);
}
</style>
<style src="../hud/kit.css"></style>
