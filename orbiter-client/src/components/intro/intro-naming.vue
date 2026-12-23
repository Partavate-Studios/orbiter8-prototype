<template>
  <!-- Naming your ship, floating in white: after the freeze you're in a computer, and there's nothing here
       but Minerva and what she needs from you. The process is complete, you've been given your own
       Orbiter 8, and it needs a name: the second transaction (it carries your sponsor). Its states show
       here (onboarding's registration), with another try when it fails. Dark ink on white; yellow is still
       yours (the ship, its name), pink still needs you (the wallet, a failure). -->
  <section class="intro-naming" role="dialog" aria-labelledby="naming-say">
    <div class="haze" aria-hidden="true"></div>
    <div class="float">
      <minerva-face ref="face" class="face" :state="faceState" :size="faceSize" color="#2b2150" pokeable />
      <p class="her-name" aria-hidden="true">MINERVA</p>
      <p id="naming-say" :key="say" class="say" aria-live="polite">{{ say }}</p>

      <div class="ship" :class="{ made: status === 'done' }" aria-hidden="true">
        <svg viewBox="-6.5 -6.5 13 13"><ship /></svg>
      </div>

      <!-- the form -->
      <form v-if="!registration" class="name-form" @submit.prevent="submit">
        <label for="intro-ship" class="cap">Name your Orbiter 8</label>
        <input
          id="intro-ship"
          ref="input"
          v-model="name"
          type="text"
          autocomplete="off"
          spellcheck="false"
          :maxlength="NAME_MAX_LENGTH + 10"
          :aria-invalid="problem && problem !== 'empty' ? 'true' : 'false'"
          aria-describedby="intro-ship-hint"
          @keydown="$refs.face?.play('flash')"
        />
        <p id="intro-ship-hint" class="hint" :class="{ problem: problem && problem !== 'empty' }" aria-live="polite">
          {{ hint }}
        </p>
        <button type="submit" class="o8-pill main big ms-main" :disabled="Boolean(problem)">
          <i class="g-sheen" aria-hidden="true" />Sign and name her
        </button>
        <p class="hint">
          Your wallet signs: the ship is made<template v-if="corp">, and you fly for {{ corp.name }}</template
          >.
        </p>
      </form>

      <!-- the registration, as it goes -->
      <div v-else class="progress">
        <p class="cap">{{ pilotName ? `${pilotName}’s ship` : 'Your ship' }}</p>
        <p class="ship-name">{{ registration.name }}</p>
        <ol class="ms-steps" aria-label="Registering your ship">
          <li :class="signState">Signed</li>
          <li :class="{ done: status === 'done', now: status === 'sent' }">Ship registered</li>
          <li :class="{ done: status === 'done' }">Waking</li>
        </ol>
        <p v-if="status === 'confirm'" class="ms-wallet" role="status">Confirm it in your wallet</p>
        <p v-else-if="status === 'sent'" class="hint" role="status">
          On its way to the chain<span v-if="slow">: the network is slow, this can take a minute</span>.
        </p>
        <template v-else-if="status === 'failed'">
          <div class="error" role="alert">
            <p class="cap">Not registered</p>
            <p>{{ failureText }}</p>
          </div>
          <button ref="retry" type="button" class="o8-pill main ms-main" @click="$emit('retry')">Try again</button>
        </template>
      </div>
    </div>
  </section>
</template>

<script>
import '@/components/hud/glass.css'
import './minerva-screens.css'
import MinervaFace from '@/components/minerva/minerva-face.vue'
import Ship from '@/components/star-map/sprites/ship.svg.vue'
import { SAY } from '@/libs/intro'
import { cleanName, nameProblem, NAME_MAX_LENGTH, PILOT_NAME_MIN_LENGTH } from '@/libs/onboarding'

// After this long on its way to the chain, say that waiting is normal.
const SLOW_MS = 30000

export default {
  name: 'IntroNaming',
  components: { MinervaFace, Ship },
  props: {
    /** onboarding's registration of the ship, if one is under way (null: the form) */
    registration: { type: Object, default: null },
    pilotName: { type: String, default: '' },
    /** Your sponsor (libs/intro corporation()) */
    corp: { type: Object, default: null }
  },
  /** submit(name): register the ship. retry: back to the form after a failure (the name is kept). */
  emits: ['submit', 'retry'],
  data() {
    return { NAME_MAX_LENGTH, name: this.registration?.name ?? '', slow: false, speaking: true, faceSize: 190 }
  },
  computed: {
    status() {
      return this.registration ? (this.registration.status ?? 'confirm') : null
    },
    say() {
      switch (this.status) {
        case 'confirm':
          return SAY.shipSigning
        case 'sent':
          return SAY.shipSent
        case 'done':
          return SAY.shipDone(this.registration.name)
        case 'failed':
          return SAY.shipFailed
        default:
          return SAY.processed
      }
    },
    faceState() {
      if (this.status === 'failed') return 'annoyed'
      if (this.status === 'confirm') return 'waiting'
      if (this.status === 'sent') return 'thinking'
      return this.speaking ? 'talking' : 'listening'
    },
    signState() {
      if (this.status === 'confirm') return 'you'
      return this.status === 'failed' && this.registration?.failure === 'rejected' ? 'you' : 'done'
    },
    problem() {
      return nameProblem(this.name, { minLength: PILOT_NAME_MIN_LENGTH })
    },
    hint() {
      if (this.problem === 'too short') return `At least ${PILOT_NAME_MIN_LENGTH} characters.`
      if (this.problem === 'too long') return `At most ${NAME_MAX_LENGTH} characters.`
      return 'Registered with Minerva by name.'
    },
    failureText() {
      switch (this.registration?.failure) {
        case 'rejected':
          return 'You declined in your wallet, so nothing was signed and no ship was made.'
        case 'pending':
          return 'Your wallet already has a request waiting. Open it, finish or cancel that one, then try again.'
        default:
          return `The network refused it: ${this.registration?.reason ?? 'no reason given'}.`
      }
    }
  },
  watch: {
    say: {
      immediate: true,
      handler(say) {
        clearTimeout(this.talkTimer)
        this.speaking = true
        this.talkTimer = setTimeout(() => (this.speaking = false), 600 + say.length * 45)
      }
    },
    status: {
      immediate: true,
      handler(status) {
        clearTimeout(this.slowTimer)
        this.slow = false
        if (status === 'sent') this.slowTimer = setTimeout(() => (this.slow = true), SLOW_MS)
        if (status === 'done') this.$refs.face?.play('paid')
        // (her recorded lines: the ones without a name in them)
        if (status === 'done') this.o8audio?.speak('introShipDone')
        if (status === 'failed') this.o8audio?.speak('introShipFailed')
        if (status === null && !this.registration) this.o8audio?.speak('introProcessed')
        if (status === 'failed') {
          this.$refs.face?.play('glitch')
          this.$nextTick(() => this.$refs.retry?.focus())
        }
        if (status === null) {
          if (this.registration?.name) this.name = this.registration.name
          this.$nextTick(() => this.$refs.input?.focus())
        }
      }
    },
    // the name typed is kept for another try
    'registration.name'(name) {
      if (name) this.name = name
    },
    problem(problem) {
      if (problem === 'too long') this.$refs.face?.play('no')
    }
  },
  mounted() {
    this.fit = () => (this.faceSize = window.innerWidth < 760 || window.innerHeight < 760 ? 120 : 190)
    this.fit()
    window.addEventListener('resize', this.fit)
  },
  beforeUnmount() {
    clearTimeout(this.talkTimer)
    clearTimeout(this.slowTimer)
    window.removeEventListener('resize', this.fit)
  },
  methods: {
    submit() {
      if (this.problem) return
      this.o8audio?.playEffect('click')
      this.$emit('submit', cleanName(this.name))
    }
  }
}
</script>

<style scoped>
.intro-naming {
  position: absolute;
  inset: 0;
  z-index: 8;
  display: grid;
  place-items: center;
  overflow: auto;
  padding: 1.5em 1em;
  box-sizing: border-box;
  background: #ffffff;
  color: #1b1531;
  text-align: center;
}
/* the white isn't flat: a breath of lavender, far off */
.haze {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(60% 50% at 50% 42%, #ffffff 0 40%, #ffffff00 100%),
    radial-gradient(90% 80% at 30% 70%, #e9e2ff 0, #ffffff00 70%),
    radial-gradient(80% 70% at 75% 25%, #e4ecff 0, #ffffff00 70%);
  animation: haze 14s ease-in-out infinite alternate;
  pointer-events: none;
}
@keyframes haze {
  to {
    transform: scale(1.12) translateY(-2%);
  }
}
/* nothing holds anything up here */
.float {
  position: relative;
  width: min(30em, 100%);
  display: grid;
  justify-items: center;
  gap: 0.7em;
  animation: float 7s ease-in-out infinite alternate;
}
@keyframes float {
  from {
    transform: translateY(-5px);
  }
  to {
    transform: translateY(5px);
  }
}
.her-name {
  margin: -0.2em 0 0;
  font-size: 0.72em;
  font-weight: 700;
  letter-spacing: 0.35em;
  color: #8a80a8;
}
.say {
  margin: 0;
  font-size: 1.3em;
  line-height: 1.4;
  animation: say-in 0.4s ease-out both;
}
@keyframes say-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
}
/* your ship: ink, on a yellow light (yellow: yours) */
.ship {
  width: 6.5em;
  height: 6.5em;
  margin: 0.2em 0;
  border-radius: 50%;
  background: radial-gradient(circle, #ccff0066 0 30%, #ccff0000 68%);
  transition: background 0.8s;
}
.ship.made {
  background: radial-gradient(circle, #ccff00cc 0 36%, #ccff0000 70%);
}
.ship svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.ship :deep(path) {
  fill: none;
  stroke: #2b2150;
  stroke-width: 90;
}
.cap {
  margin: 0;
  color: #5631c4;
  font-size: 0.75em;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.hint {
  margin: 0;
  color: #6a6188;
  font-size: 0.92em;
}
.hint.problem {
  color: #c4126b;
}
.name-form,
.progress {
  width: 100%;
  display: grid;
  justify-items: center;
  gap: 0.6em;
}
.name-form input {
  width: 100%;
  box-sizing: border-box;
  padding: 0.35em 0.6em;
  border: 2px solid #2b2150;
  border-radius: 14px;
  background: #ffffff;
  box-shadow: 0 0 0 5px #ccff0055;
  color: #1b1531;
  font: inherit;
  font-size: 1.7em;
  text-align: center;
}
.name-form input:focus-visible {
  outline: 2.5px solid #7b4fe6;
  outline-offset: 6px;
}
.ship-name {
  margin: 0;
  font-size: 2.2em;
  font-weight: 500;
  overflow-wrap: anywhere;
  /* yours: a yellow line under it */
  box-shadow: inset 0 -0.35em #ccff0099;
}
/* the steps, in ink */
.ms-steps {
  width: 100%;
  margin-top: 0.4em;
  color: #a39bbd;
}
.ms-steps :deep(.done),
.ms-steps .done {
  color: #5631c4;
}
.ms-steps .done::before {
  background: #7b4fe6;
  box-shadow: 0 0 8px #7b4fe688;
}
.ms-steps .now {
  color: #7b4fe6;
}
.ms-steps .you {
  color: #c4126b;
}
.ms-wallet {
  color: #c4126b;
  background: #ffffff;
}
.error {
  width: 100%;
  box-sizing: border-box;
  display: grid;
  gap: 0.35em;
  padding: 0.8em 1em;
  border: 1.5px solid #e1177c;
  border-radius: 12px;
  background: #e1177c0f;
  text-align: left;
}
.error p {
  margin: 0;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.error .cap {
  color: #c4126b;
}
@media (prefers-reduced-motion: reduce) {
  .haze,
  .float,
  .say {
    animation: none;
  }
}
</style>
