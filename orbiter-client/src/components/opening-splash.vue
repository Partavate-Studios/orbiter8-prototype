<template>
  <!-- The game opens on black: the Orbiter 8 logo a third of the way down, the studio's small at the foot
       (Koda, 2026-12-23). It's there so the music can start with the opening: browsers allow sound only
       after a click, tap or key, so it waits for one, then fades once it has been black for at least
       MIN_MS, and the title's music starts as it does. Left alone, it stays black. The title loads
       underneath meanwhile. -->
  <transition name="splash">
    <div v-if="shown" class="opening-splash" @pointerdown="interact" @touchstart.passive="interact">
      <orbiter8-logo class="game" role="img" aria-label="Orbiter 8" />
      <img class="studio" :src="partavate" alt="Partavate Studios" />
    </div>
  </transition>
</template>

<script>
import Orbiter8Logo from '@/components/assets/Orbiter8Logo.svg.vue'
import partavate from '@/assets/partavate.png'

/** The least time on black (ms), whatever the player does. */
const MIN_MS = 3000

/**
 * Whether to open on it: on the title, the page's first route; not for the harness (a browser driven by
 * a script) unless ?splash=on, nor with ?splash=off.
 */
export function opensOnSplash(path) {
  if (path !== '/') return false
  const asked = new URLSearchParams(location.search).get('splash')
  if (asked) return asked !== 'off'
  return !(typeof navigator !== 'undefined' && navigator.webdriver)
}

export default {
  name: 'OpeningSplash',
  components: { Orbiter8Logo },
  data() {
    return { partavate, shown: true, started: performance.now(), interacted: false }
  },
  mounted() {
    window.addEventListener('keydown', this.interact, true)
  },
  beforeUnmount() {
    window.removeEventListener('keydown', this.interact, true)
    clearTimeout(this.timer)
  },
  methods: {
    interact(event) {
      if (!this.shown) return
      // (the key or click is the splash's: it doesn't reach the title underneath)
      event?.stopPropagation?.()
      if (event?.type === 'keydown') event.preventDefault()
      if (this.interacted) return
      this.interacted = true
      this.timer = setTimeout(() => {
        this.shown = false
        // the title's music starts as the black fades (the browser allows it: the page has had a click)
        this.o8audio.releaseMusic()
        window.removeEventListener('keydown', this.interact, true)
      }, Math.max(0, MIN_MS - (performance.now() - this.started)))
    }
  }
}
</script>

<style scoped>
.opening-splash {
  position: fixed;
  inset: 0;
  z-index: 10000;
  background: #000;
  cursor: pointer;
}

/* centred across, its middle a third of the way down */
.game {
  position: absolute;
  left: 50%;
  top: 33.3%;
  width: min(44vw, 54vh, 560px);
  height: auto;
  transform: translate(-50%, -50%);
}

.studio {
  position: absolute;
  left: 50%;
  bottom: max(4.5vh, 24px);
  width: min(30vw, 150px);
  transform: translateX(-50%);
  opacity: 0.75;
}

.splash-leave-active {
  transition: opacity 0.9s ease;
}

.splash-leave-to {
  opacity: 0;
}

@media (max-width: 600px) {
  .game {
    width: 72vw;
  }

  .studio {
    width: 38vw;
  }
}
</style>
