<template>
  <!-- The ID reader in the hallway, close: a small lit glass device beside the door. Filing your name is the
       first transaction, and the door stays shut until it's on file: a failed filing says why, plainly, and
       offers another try. A card already on file is recognized instead (phase 'known': a beat, then `done`).
       Her face listens while you type (every key flashes her eyes), waits on your wallet, thinks while it's
       mined. -->
  <section class="intro-scanner" role="dialog" aria-labelledby="scanner-say" @keydown.esc.stop="back">
    <div class="device g-fr" :class="{ 'g-needs': failed || status === 'confirm' }">
      <i class="g-edge" aria-hidden="true" /><i class="g-jewel" aria-hidden="true" />
      <p class="device-name ms-cap" aria-hidden="true">Minerva · ID · Unit {{ UNIT }}</p>
      <minerva-face ref="face" class="face" :state="faceState" size="min(180px, 44vw)" />

      <!-- the card, read -->
      <div class="card-read" :class="{ reading: phase !== 'name' && !failed && !filed }" aria-hidden="true">
        <span class="chip"></span>
        <span class="card-lines"><i></i><i></i></span>
        <span class="scan-line"></span>
      </div>

      <!-- a card already on file -->
      <template v-if="phase === 'known'">
        <p id="scanner-say" class="say">{{ knownSay }}</p>
        <p class="ms-hint" role="status">Opening the door.</p>
      </template>

      <!-- no name on file: yours -->
      <template v-else-if="phase === 'name'">
        <p id="scanner-say" class="say">{{ SAY.askName }}</p>
        <form class="name-form" @submit.prevent="submit">
          <label class="ms-cap" for="intro-name">Your name</label>
          <input
            id="intro-name"
            ref="input"
            v-model="name"
            class="ms-input"
            type="text"
            autocomplete="off"
            spellcheck="false"
            :maxlength="NAME_MAX_LENGTH + 10"
            :aria-invalid="problem && problem !== 'empty' ? 'true' : 'false'"
            aria-describedby="intro-name-hint"
            @keydown="$refs.face?.play('flash')"
          />
          <p id="intro-name-hint" :class="problem && problem !== 'empty' ? 'ms-problem' : 'ms-hint'" aria-live="polite">
            {{ hint }}
          </p>
          <button type="submit" class="o8-pill main big ms-main" :disabled="Boolean(problem)">
            <i class="g-sheen" aria-hidden="true" />Verify
          </button>
          <p class="ms-hint">Your wallet signs this: your first move on chain.</p>
        </form>
      </template>

      <!-- filing it -->
      <template v-else>
        <p id="scanner-say" class="say filed-name">{{ registration?.name }}</p>
        <p class="sub" aria-live="polite">{{ sub }}</p>
        <ol class="ms-steps" aria-label="Verifying your identity">
          <li class="done">Card read</li>
          <li :class="signState">Your signature</li>
          <li :class="{ done: filed, now: status === 'sent' }">Verified</li>
        </ol>
        <p v-if="status === 'confirm'" class="ms-wallet" role="status">Confirm it in your wallet</p>
        <p v-else-if="status === 'sent'" class="ms-hint" role="status">
          On its way to the chain<span v-if="slow">: the network is slow, this can take a minute</span>.
        </p>
        <template v-else-if="failed">
          <div class="error" role="alert">
            <p class="ms-cap">Not verified</p>
            <p>{{ failureText }}</p>
            <p class="ms-hint">{{ SAY.mustFile }}</p>
          </div>
          <button ref="retry" type="button" class="o8-pill main ms-main" @click="$emit('retry')">Try again</button>
        </template>
      </template>
    </div>
    <button v-if="phase === 'name'" type="button" class="o8-pill quiet back" @click="$emit('close')">Step back</button>
  </section>
</template>

<script>
import '@/components/hud/glass.css'
import './minerva-screens.css'
import { mapState } from 'pinia'
import { useOnboardingStore } from '@/stores/onboarding'
import MinervaFace from '@/components/minerva/minerva-face.vue'
import { SAY, UNIT } from '@/libs/intro'
import { cleanName, nameProblem, NAME_MAX_LENGTH, PILOT_NAME_MIN_LENGTH } from '@/libs/onboarding'

// After this long on its way to the chain, say that waiting is normal.
const SLOW_MS = 30000
/** A known card: read, greeted, then the door (`done`). */
const KNOWN_MS = 2200

export default {
  name: 'IntroScanner',
  components: { MinervaFace },
  props: {
    /** 'name': the prompt; 'filing': the registration on its way (or failed); 'known': a card already on file */
    phase: { type: String, required: true },
    /** onboarding's registration of the callsign, if one is under way */
    registration: { type: Object, default: null },
    /** The name on file, for a known card */
    pilotName: { type: String, default: '' }
  },
  /** submit(name): file it. retry: back to the form after a failure. close: step back. done: a known card was read. */
  emits: ['submit', 'retry', 'close', 'done'],
  data() {
    return { SAY, UNIT, NAME_MAX_LENGTH, name: this.registration?.name ?? '', slow: false }
  },
  computed: {
    ...mapState(useOnboardingStore, ['callsigns']),
    status() {
      return this.registration?.status ?? 'confirm'
    },
    failed() {
      return this.phase === 'filing' && this.status === 'failed'
    },
    filed() {
      return this.phase === 'filing' && this.status === 'done'
    },
    knownSay() {
      return this.pilotName ? SAY.known(this.pilotName) : SAY.recognized
    },
    sub() {
      if (this.failed) return 'Not verified.'
      if (this.filed) return SAY.filed(this.registration.name)
      return SAY.filing
    },
    faceState() {
      if (this.phase === 'known') return 'scanning'
      if (this.phase === 'name') return 'listening'
      if (this.failed) return 'annoyed'
      if (this.filed) return 'talking'
      return this.status === 'confirm' ? 'waiting' : 'thinking'
    },
    signState() {
      if (this.status === 'confirm') return 'you'
      return this.failed && this.registration?.failure === 'rejected' ? 'you' : 'done'
    },
    problem() {
      return nameProblem(this.name, { taken: this.callsigns, minLength: PILOT_NAME_MIN_LENGTH })
    },
    hint() {
      switch (this.problem) {
        case 'too short':
          return `At least ${PILOT_NAME_MIN_LENGTH} characters.`
        case 'too long':
          return `At most ${NAME_MAX_LENGTH} characters.`
        case 'taken':
          return 'That name belongs to another resident.'
        default:
          return 'The name you’re registered under with Minerva.'
      }
    },
    /** Why it wasn't filed, plainly. */
    failureText() {
      switch (this.registration?.failure) {
        case 'rejected':
          return 'You declined in your wallet, so nothing was signed and you’re not verified.'
        case 'pending':
          return 'Your wallet already has a request waiting. Open it, finish or cancel that one, then try again.'
        default:
          return `The network refused it: ${this.registration?.reason ?? 'no reason given'}.`
      }
    }
  },
  watch: {
    status: {
      immediate: true,
      handler(status) {
        clearTimeout(this.slowTimer)
        this.slow = false
        if (this.phase !== 'filing') return
        if (status === 'sent') this.slowTimer = setTimeout(() => (this.slow = true), SLOW_MS)
        if (status === 'done') this.$refs.face?.play('noted')
        if (status === 'failed') {
          this.$refs.face?.play('glitch')
          this.$nextTick(() => this.$refs.retry?.focus())
        }
      }
    },
    phase: {
      immediate: true,
      handler(phase) {
        clearTimeout(this.knownTimer)
        if (phase === 'known') {
          this.knownTimer = setTimeout(() => {
            this.$refs.face?.play('nod')
            this.knownTimer = setTimeout(() => this.$emit('done'), 700)
          }, KNOWN_MS - 700)
        }
        if (phase === 'name') {
          this.o8audio?.speak('introVerify')
          this.$nextTick(() => this.$refs.input?.focus())
        }
      }
    }
  },
  beforeUnmount() {
    clearTimeout(this.slowTimer)
    clearTimeout(this.knownTimer)
  },
  methods: {
    submit() {
      if (this.problem) return
      this.o8audio?.playEffect('click')
      this.$emit('submit', cleanName(this.name))
    },
    back() {
      if (this.phase === 'name') this.$emit('close')
    }
  }
}
</script>

<style scoped>
.intro-scanner {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 0.9em;
  padding: 3.5em 1em 1em;
  box-sizing: border-box;
  background: #03030699;
  z-index: 6;
  color: #f1eefa;
}
/* the reader: a tall, narrow device */
.device {
  --r: 26px;
  --k: 26px;
  width: min(25em, 100%);
  display: grid;
  justify-items: center;
  gap: 0.7em;
  padding: 1.3em 1.5em 1.5em;
  text-align: center;
}
.device-name {
  letter-spacing: 0.3em;
  color: #9088aa;
}
/* the card against the reader: a line of light crosses it while it's read */
.card-read {
  position: relative;
  width: 7.5em;
  height: 4.6em;
  overflow: hidden;
  border: 1.5px solid #5a4c8c;
  border-radius: 9px;
  background: linear-gradient(135deg, #2a2150, #140e2a);
}
.chip {
  position: absolute;
  left: 0.7em;
  top: 0.8em;
  width: 1.3em;
  height: 1em;
  border: 1.5px solid #b9a0ff;
  border-radius: 3px;
}
.card-lines {
  position: absolute;
  left: 0.7em;
  right: 0.7em;
  bottom: 0.7em;
  display: grid;
  gap: 0.35em;
}
.card-lines i {
  height: 3px;
  border-radius: 2px;
  background: #5a4c8c;
}
.card-lines i:last-child {
  width: 60%;
}
.scan-line {
  position: absolute;
  inset: 0 auto 0 0;
  width: 2px;
  background: #ffffff;
  box-shadow: 0 0 12px 3px #b9a0ff;
  opacity: 0;
}
.reading .scan-line {
  opacity: 1;
  animation: scan 1.5s ease-in-out infinite alternate;
}
@keyframes scan {
  to {
    transform: translateX(7.4em);
  }
}
.say {
  margin: 0;
  font-size: 1.2em;
  line-height: 1.35;
}
.filed-name {
  font-size: 1.9em;
  font-weight: 500;
  color: #ebff99;
  overflow-wrap: anywhere;
}
.sub {
  margin: 0;
  color: #bdb5d4;
}
.name-form {
  display: grid;
  gap: 0.55em;
  width: 100%;
}
.name-form .ms-cap {
  justify-self: center;
}
.ms-steps {
  width: 100%;
  margin-top: 0.3em;
}
.error {
  width: 100%;
  box-sizing: border-box;
  display: grid;
  gap: 0.35em;
  padding: 0.8em 1em;
  border: 1.5px solid #e1177c;
  border-radius: 12px;
  background: #e1177c14;
  text-align: left;
}
.error p {
  margin: 0;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.error .ms-cap {
  color: #ff6fb0;
}
@media (prefers-reduced-motion: reduce) {
  .reading .scan-line {
    animation: none;
    left: 50%;
  }
}
</style>
