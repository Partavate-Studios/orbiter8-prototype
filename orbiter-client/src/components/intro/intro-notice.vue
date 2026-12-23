<template>
  <!-- A notice from Minerva while her console is closed: her face, small (as in a HUD corner), and a line,
       on a lit glass plate (hud/glass.css). Pink when it needs you (the vape's toll). She talks for as
       long as the line takes to say, then settles; `oneOff` is a reaction she plays as it arrives. -->
  <aside class="intro-notice g-fr g-thin g-pop" :class="{ 'g-needs': attention, attention }" role="status">
    <i class="g-edge" aria-hidden="true" />
    <minerva-face ref="face" class="face" :state="faceState" :size="84" pokeable />
    <div class="words">
      <p class="title">{{ title }}</p>
      <p class="body">{{ body }}</p>
    </div>
    <button type="button" class="o8-pill small close" aria-label="Dismiss" @click="$emit('close')">✕</button>
  </aside>
</template>

<script>
import '@/components/hud/glass.css'
import './minerva-screens.css'
import MinervaFace from '@/components/minerva/minerva-face.vue'

export default {
  name: 'IntroNotice',
  components: { MinervaFace },
  props: {
    title: { type: String, required: true },
    body: { type: String, default: '' },
    state: { type: String, default: 'talking' },
    oneOff: { type: String, default: null },
    attention: { type: Boolean, default: false }
  },
  emits: ['close'],
  data() {
    return { spoken: false }
  },
  computed: {
    /** Talking only while the line lasts: after it she's idle (any other state is kept). */
    faceState() {
      return this.state === 'talking' && this.spoken ? 'idle' : this.state
    }
  },
  watch: {
    body: {
      immediate: true,
      handler(body) {
        clearTimeout(this.spokenTimer)
        this.spoken = false
        this.spokenTimer = setTimeout(
          () => (this.spoken = true),
          Math.min(9000, 800 + (this.title.length + body.length) * 45)
        )
      }
    }
  },
  mounted() {
    if (this.oneOff) this.oneOffTimer = setTimeout(() => this.$refs.face?.play(this.oneOff), 250)
  },
  beforeUnmount() {
    clearTimeout(this.oneOffTimer)
    clearTimeout(this.spokenTimer)
  }
}
</script>

<style scoped>
.intro-notice {
  --r: 18px;
  --k: 18px;
  position: absolute;
  top: 3.6em;
  left: 1.5em;
  width: min(34em, 100% - 3em);
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 0.9em;
  align-items: center;
  padding: 0.7em 0.8em 0.7em 0.9em;
  z-index: 7;
  color: #f1eefa;
  text-align: left;
}
.title {
  margin: 0;
  font-weight: 700;
}
.attention .title {
  color: #ff6fb0;
}
.body {
  margin: 0.2em 0 0;
  color: #d0c9e4;
  line-height: 1.35;
}
.close {
  align-self: start;
}
@media (max-width: 760px) {
  .intro-notice {
    left: 0.6em;
    width: calc(100% - 1.2em);
  }
}
</style>
