<template>
  <!-- Sitting at the TV: its guide, a lit glass panel beside the picture (the scene draws the picture
       itself). The one free channel is the sponsors' adverts (`next` changes the advert); the films
       (libs/intro.js FILMS) all cost entertainment credits, and you have none: asking for one gets
       Minerva's answer, and a reaction of hers. -->
  <aside class="intro-tv g-fr g-thin" role="dialog" aria-label="Television" @keydown.esc.stop="$emit('close')">
    <i class="g-edge" aria-hidden="true" /><i class="g-jewel" aria-hidden="true" />
    <header class="head">
      <span>
        <p class="ms-cap">Block 7 cable</p>
        <h2>Television</h2>
      </span>
      <button type="button" class="o8-pill small" aria-label="Stand up" @click="$emit('close')">✕</button>
    </header>

    <!-- she answers for the building -->
    <div class="her">
      <minerva-face ref="face" class="face" :state="faceState" :size="64" pokeable />
      <p :key="say" class="say" aria-live="polite">{{ say }}</p>
    </div>

    <div class="guide">
      <!-- channel 1: adverts, free -->
      <section class="channel" :style="{ '--corp': corp?.color ?? '#b9a0ff' }">
        <p class="ms-cap">Channel 1 · free</p>
        <div class="now">
          <!-- eslint-disable-next-line vue/no-v-html -- the game's own SVG art (libs/intro-art.js), not user content -->
          <span v-if="corp" :key="corp.key" class="now-logo g-pop" aria-hidden="true" v-html="logo(corp.key)"></span>
          <span class="now-words">
            <b :style="{ fontFamily: corp?.font }">{{
              corp ? `${corp.name}: sponsored messages` : 'Sponsored messages'
            }}</b>
            <span class="ms-hint">
              {{
                corp ? 'Your sponsor’s adverts, all night.' : `${sponsorNames}. Please choose your corporate sponsor.`
              }}
            </span>
          </span>
        </div>
        <button ref="next" type="button" class="o8-pill wide" @click="next">
          <span class="o8-well" aria-hidden="true">
            <svg viewBox="-12 -12 24 24"><path d="M-6 -7 L3 0 L-6 7z M7 -7 V7" /></svg>
          </span>
          Next advert
        </button>
      </section>

      <!-- the films: none of them yours to watch -->
      <section class="films">
        <h3 class="films-head">
          <span class="ms-cap">Films on demand</span>
          <span class="credits" :class="{ short: asked }">Your credits: {{ ENTERTAINMENT_CREDITS }}</span>
        </h3>
        <ul>
          <li v-for="film in FILMS" :key="film.title">
            <button
              type="button"
              class="film"
              :class="{ asked: asked === film }"
              :aria-expanded="asked === film ? 'true' : 'false'"
              @click="watch(film)"
            >
              <span class="film-title">{{ film.title }}</span>
              <span class="film-cost">{{ film.credits }} cr</span>
              <span class="film-kind">{{ film.kind }}</span>
              <span v-if="asked === film" class="film-blurb">{{ film.blurb }}</span>
              <span v-if="asked === film" class="film-no" role="alert">
                Entertainment credits required: {{ film.credits }}. You have {{ ENTERTAINMENT_CREDITS }}. Try getting a
                job.
              </span>
            </button>
          </li>
        </ul>
      </section>
    </div>
  </aside>
</template>

<script>
import '@/components/hud/glass.css'
import './minerva-screens.css'
import MinervaFace from '@/components/minerva/minerva-face.vue'
import { ENTERTAINMENT_CREDITS, FILMS, SAY } from '@/libs/intro'
import { corpLogo } from '@/libs/intro-art'

export default {
  name: 'IntroTv',
  components: { MinervaFace },
  props: {
    /** Your sponsor (libs/intro corporation()), or null before you've chosen: then every sponsor advertises */
    corp: { type: Object, default: null },
    /** All three (libs/intro corporation(1..3)) */
    corps: { type: Array, default: () => [] }
  },
  /** next: change the advert (the scene's TV). close: stand up. */
  emits: ['next', 'close'],
  data() {
    return { FILMS, ENTERTAINMENT_CREDITS, asked: null, speaking: true }
  },
  computed: {
    sponsorNames() {
      return this.corps.map((c) => c.name).join(', ')
    },
    say() {
      if (this.asked) return this.asked.say ?? SAY.noCredits
      return this.corp ? SAY.tv : SAY.tvNoSponsor
    },
    faceState() {
      if (this.speaking) return 'talking'
      return this.asked ? 'skeptical' : 'idle'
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
    }
  },
  mounted() {
    this.$refs.next?.focus()
  },
  beforeUnmount() {
    clearTimeout(this.talkTimer)
  },
  methods: {
    logo(key) {
      return `<svg viewBox="-20 -20 40 40" width="34" height="34">${corpLogo(key, 0, 0, 32)}</svg>`
    },
    next() {
      this.o8audio?.playEffect('click')
      this.asked = null
      this.$refs.face?.play('blink')
      this.$emit('next')
    },
    /** Asking for a film: no credits. A second press folds it away. */
    watch(film) {
      this.o8audio?.playEffect('click')
      this.asked = this.asked === film ? null : film
      if (this.asked) this.$refs.face?.play(film.face ?? 'no')
    }
  }
}
</script>

<style scoped>
/* beside the picture, on the right: the TV itself stays in view */
.intro-tv {
  --r: 20px;
  --k: 24px;
  position: absolute;
  top: 4.2em;
  right: 2em;
  bottom: 2.2em;
  width: min(25em, 100% - 2em);
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr);
  gap: 0.8em;
  padding: 1em 1.1em 1.1em;
  z-index: 6;
  color: #f1eefa;
  text-align: left;
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1em;
}
h2 {
  margin: 0;
  font-size: 1.5em;
  font-weight: 500;
}
.her {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 0.8em;
  min-height: 4.6em;
}
.say {
  margin: 0;
  line-height: 1.35;
  animation: tv-say 0.3s ease-out both;
}
@keyframes tv-say {
  from {
    opacity: 0;
  }
}
.guide {
  min-height: 0;
  overflow-y: auto;
  display: grid;
  align-content: start;
  gap: 1em;
  padding: 2px 4px 2px 2px;
  scrollbar-color: #4a3d7a transparent;
}
.channel {
  display: grid;
  gap: 0.6em;
  padding: 0.8em 0.9em 0.9em;
  border: 1px solid #3f3566;
  border-left: 3px solid var(--corp);
  border-radius: 14px;
  background: linear-gradient(180deg, #100b22, #0b0819);
}
.now {
  display: flex;
  align-items: center;
  gap: 0.7em;
}
.now-logo {
  display: flex;
  flex: none;
}
.now-words {
  display: grid;
  gap: 0.15em;
  min-width: 0;
}
.channel .o8-pill {
  justify-content: flex-start;
  padding-left: 0.3em;
}
.films ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.45em;
}
.films-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 1em;
  margin: 0 0 0.5em;
  padding-bottom: 0.4em;
  border-bottom: 1px solid #ffffff1f;
  font-weight: 400;
}
.credits {
  color: #bdb5d4;
  font-size: 0.9em;
}
/* pink: it's what stands between you and the film */
.credits.short {
  color: #ff6fb0;
}
.film {
  width: 100%;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.15em 0.8em;
  padding: 0.6em 0.9em;
  border: 1.5px solid #4a3d7a;
  border-radius: 14px;
  background: linear-gradient(180deg, #2e2354 0%, #211839 100%);
  color: #efe7ff;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.film:hover,
.film.asked {
  border-color: #b9a0ff;
  background: linear-gradient(180deg, #3a2c69 0%, #2a1f4c 100%);
}
.film-title {
  font-weight: 700;
}
.film-cost {
  color: #bdb5d4;
  font-family: 'Ubuntu Mono', ui-monospace, monospace;
}
.film-kind {
  grid-column: 1 / -1;
  color: #9088aa;
  font-size: 0.85em;
}
.film-blurb {
  grid-column: 1 / -1;
  margin-top: 0.3em;
  color: #d0c9e4;
  line-height: 1.35;
}
.film-no {
  grid-column: 1 / -1;
  margin-top: 0.4em;
  padding: 0.45em 0.7em;
  border: 1.5px solid #e1177c;
  border-radius: 10px;
  background: #e1177c14;
  color: #ff6fb0;
  line-height: 1.35;
}
/* phones, plain: a sheet over the lower part of the screen */
@media (max-width: 760px) {
  .intro-tv {
    --r: 0px;
    inset: 38% 0 0;
    width: auto;
    border-width: 1.5px 0 0;
  }
  .intro-tv::before,
  .intro-tv::after,
  .intro-tv > .g-jewel {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .say {
    animation: none;
  }
}
</style>
