<template>
  <!-- A dev-only try-out of a new title screen (docs/mockups/shine/README.md): a logo splash, then the real title
       scene, and over it the lit glass look: the logo, Settings and Network in a corner, and
       one button that opens the pilot's display. Nothing here is wired to the game. Reached at
       #/title-lab in dev builds. The frames' styles are copied from the mock; they aren't the game's yet. -->
  <div class="title-lab" :class="['s-' + state, { open, ready, beaming, shut: wasOpen && !open }]">
    <title-scene />
    <i class="pane"></i>
    <!-- The room: the wall is the pane's outer shadow; this is its polished floor. -->
    <div class="floor"><i></i><b></b></div>
    <!-- The splash: black, the logo wipes in, the logo goes, and the black lifts quickly off the title. -->
    <div :key="run" class="splash" :class="phase">
      <span class="mark">
        <i class="glow"><orbiter8-logo class="arc" /></i>
        <i class="glow"><orbiter8-logo class="word" /></i>
      </span>
    </div>
    <span class="logo" role="img" aria-label="Orbiter 8"><orbiter8-logo /></span>

    <div class="chrome">
      <div class="fr pillbar"><span class="ok"></span><b>Local Dev Chain</b><code>0x7099…79c8</code><span>#1,204</span></div>
      <div class="tools">
        <a><span class="med"><i class="wash"></i><!-- the game's own gear (star-map/hud/icons/gear-icon.svg.vue) --><svg viewBox="-17 -17 34 34"><g transform="scale(0.03) translate(-448 -512)"><path fill="#fff" d="M447.938 350C358.531 350 286 422.531 286 512c0 89.375 72.531 162.062 161.938 162.062 89.438 0 161.438-72.688 161.438-162.062C609.375 422.531 537.375 350 447.938 350zM772.625 605.062l-29.188 70.312 52.062 102.25 6.875 13.5-72.188 72.188L611.75 807.375l-70.312 28.875L505.75 945.5l-4.562 14.5H399.156L355 836.688l-70.312-29-102.404 51.938-13.5 6.75-72.156-72.125 55.875-118.5-28.969-70.25L14.469 569.875 0 565.188V463.219L123.406 419l28.969-70.188-51.906-102.469-6.844-13.438 72.062-72.062 118.594 55.844 70.219-29.031 35.656-109.188L394.75 64h102l44.188 123.469 70.125 29.031L713.5 164.53099999999995l13.625-6.844 72.125 72.062-55.875 118.406L772.25 418.5l109.375 35.656L896 458.75v101.938L772.625 605.062z" /></g></svg></span>Settings</a>
        <a><span class="med"><i class="wash"></i><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="5" r="2.2" /><circle cx="5" cy="18" r="2.2" /><circle cx="19" cy="18" r="2.2" /><path d="M11 7 6 16M13 7l5 9M7.5 18h9" /></svg></span>Network</a>
      </div>
      <span class="version">Version 3.2.1</span>
    </div>

    <!-- The projector's light: faint lines from the console to the display's corners. They follow the
         display as it switches on and off (trackBeams). In screen pixels. -->
    <svg ref="beams" class="beams" aria-hidden="true">
      <defs>
        <linearGradient id="beam" ref="beamFade" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="1" y2="0">
          <stop offset="0" stop-color="#cdbfff" stop-opacity="0.34" />
          <stop offset="1" stop-color="#cdbfff" stop-opacity="0.08" />
        </linearGradient>
      </defs>
      <path ref="beamPath" stroke="url(#beam)" />
    </svg>

  <div ref="you" class="you">
    <div class="rowy">
      <!-- a ship: its card, dealt face up -->
      <div class="fr pcard deal" data-s="ship"><i class="glint" style="right:14px;top:1px"><svg viewBox="-1 -1 2 2"><path d="M0 -1 L0.16 -0.16 L1 0 L0.16 0.16 L0 1 L-0.16 0.16 L-1 0 L-0.16 -0.16 Z" fill="#fff" /></svg></i><i class="glint g2" style="left:22px;bottom:0"><svg viewBox="-1 -1 2 2"><path d="M0 -1 L0.16 -0.16 L1 0 L0.16 0.16 L0 1 L-0.16 0.16 L-1 0 L-0.16 -0.16 Z" fill="#fff" /></svg></i><i class="edge"></i><i class="jewel"></i><i class="edge b"></i>
        <b class="badge">★</b>
        <div class="banner"><span>Hauler</span><span class="fact" title="Ship number">1</span><i class="sheen late"></i></div>
        <div class="art"><svg viewBox="0 0 202 118" preserveAspectRatio="xMidYMid slice">
          <defs><radialGradient id="sky2" cx="70%" cy="20%" r="100%"><stop offset="0" stop-color="#4a2a9a" /><stop offset="0.5" stop-color="#22124f" /><stop offset="1" stop-color="#0a0718" /></radialGradient>
          <linearGradient id="burn" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b9a0ff" stop-opacity="0" /><stop offset="1" stop-color="#e2d8ff" stop-opacity="0.7" /></linearGradient></defs>
          <rect width="202" height="118" fill="url(#sky2)" />
          <g fill="#fff"><circle cx="18" cy="16" r="0.8" /><circle cx="52" cy="96" r="0.7" opacity="0.7" /><circle cx="176" cy="22" r="0.9" /><circle cx="188" cy="88" r="0.6" opacity="0.7" /><circle cx="120" cy="10" r="0.6" /><circle cx="30" cy="60" r="0.5" opacity="0.6" /><circle cx="150" cy="104" r="0.7" /></g>
          <g transform="translate(108 58) rotate(-28)">
            <rect x="-92" y="-10" width="70" height="4" rx="2" fill="url(#burn)" /><rect x="-92" y="6" width="70" height="4" rx="2" fill="url(#burn)" /><rect x="-104" y="-2" width="82" height="4" rx="2" fill="url(#burn)" />
            <circle r="42" fill="#ccff00" opacity="0.07" /><circle r="42" fill="none" stroke="#ccff00" stroke-width="0.8" stroke-dasharray="2 4" opacity="0.8" />
            <g transform="rotate(90)"><image :href="ship" x="-34" y="-26" width="68" height="52" /></g>
          </g></svg><i class="foil"></i></div>
        <div class="typeline"><span class="cap">Starship · Orbiter 8</span><span class="mine">Yours</span></div>
        <div class="well"><dl><dt>Captain</dt><dd>Trader1</dd><dt>Holds</dt><dd>5 of 7 used</dd><dt>Carrying</dt><dd><b style="color:#74cf84">ORG</b> 5</dd><dt>At</dt><dd>Sol</dd></dl></div>
        <div class="foot"><span>SHIP · No. 1</span><span>ORBITER 8</span></div>
      </div>
      <!-- a name, no ship: where its card will go -->
      <div class="slot deal" data-s="named"><img :src="ship" alt=""><b>No ship yet</b><small>Yours is waiting at the end of your story.</small></div>
      <!-- nobody: a card face down -->
      <div class="fr cback deal" data-s="new"><span class="pat"></span><span class="seal"><img :src="minerva" alt=""></span></div>

      <div class="fr who2"><i class="edge"></i>
        <div class="hd" data-s="ship named"><span class="med" style="--c:#ccff00"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="7" r="3.2" fill="#fff" /><path d="M6 21v-6a6 6 0 0 1 12 0v6z" fill="#fff" /></svg></span><span><span class="cap" style="--c:#ebff99">Pilot</span><b>Trader1</b></span></div>
        <div class="hd" data-s="new"><span class="med"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="7" r="3.2" fill="#fff" /><path d="M6 21v-6a6 6 0 0 1 12 0v6z" fill="#fff" /></svg></span><span><span class="cap">Unknown</span><b>Who are you?</b></span></div>

        <div class="pair" data-s="ship">
          <div class="fr tile" style="--c:#ccff00"><span class="med" style="--c:#ccff00"><svg viewBox="0 0 24 24"><path d="M12 2 20 8 12 22 4 8z" fill="#ebff99" /><path d="M12 2 20 8H4z" fill="#fff" opacity="0.85" /><path d="M12 22 8 8h8z" fill="#ccff00" opacity="0.9" /></svg></span><span class="words"><span class="cap" style="--c:#ebff99">Credits</span><b class="lit" style="--c:#ccff00">545¢</b></span></div>
          <div class="fr tile"><span class="med"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="6" /><path d="M3 15c4 2 14 0 18-6" /></svg></span><span class="words"><span class="cap">Planets</span><b>None yet</b></span></div>
        </div>
        <div class="well" data-s="ship"><dl><dt>Last seen</dt><dd>Docked at the I.S.S., Earth</dd><dt>Standing</dt><dd>1st of 1 pilot</dd></dl></div>

        <div class="steps" data-s="named"><span class="done"><i></i>Name filed with Minerva</span><span class="next"><i></i>Take your ship</span><span><i></i>Make your first jump</span></div>

        <span class="grow"></span>
        <div class="caps"><i class="jewel l"></i><i class="jewel r"></i>
          <div class="main"><i class="sheen"></i>
            <span data-s="ship">Launch<small>Back to the I.S.S.</small></span>
            <span data-s="named">Continue your story<small>From where you left it</small></span>
            <span data-s="new">Begin</span></div>
        </div>
        <p class="alt" data-s="new">Flown before? <u>Connect your wallet</u></p>
      </div>
    </div>
  </div>

    <!-- Minerva's console: something you'd walk up to. Its screen carries what she says; the power key
         switches the pilot's display on the glass on and off. -->

    <div class="console" role="button" tabindex="0" @click="toggle" @keydown.enter="toggle">
      <i class="stand"></i>
      <div ref="consoleTop" class="top">
        <span class="screen">
          <span class="her"><img :src="minerva" alt=""></span>
          <span class="txt" data-s="ship"><b>Welcome back, Trader1.</b><small>Your Hauler is docked at the I.S.S., where you left it.</small></span>
          <span class="txt" data-s="named"><b>Trader1. Your name is on file.</b><small>Your ship isn't. Finish signing on and I'll put you in one.</small></span>
          <span class="txt" data-s="new"><b>I don't know you yet.</b><small>Shall we change that?</small></span>
        </span>
        <span class="key"><i></i></span>
      </div>
      <span class="leds"><i></i><i></i><i></i></span>
    </div>
    <div class="ctl">
      <button v-for="s in states" :key="s.id" type="button" :class="{ on: state === s.id }" @click="state = s.id">{{ s.label }}</button>
      <button type="button" @click="replay">Replay the splash</button>
      <router-link to="/">Back to the title</router-link>
    </div>
  </div>
</template>

<script>
import TitleScene from './title-scene.vue'
import Orbiter8Logo from '@/components/assets/Orbiter8Logo.svg'
import minerva from '@/assets/art/minerva-face.svg'
import ship from '@/assets/Base_Ship.svg'

export default {
  name: 'TitleLab',
  components: { TitleScene, Orbiter8Logo },
  data() {
    return {
      minerva,
      ship,
      run: 0,
      phase: 'show',
      ready: false,
      open: false,
      wasOpen: false,
      beaming: false,
      state: 'ship',
      states: [
        { id: 'ship', label: 'Has a ship' },
        { id: 'named', label: 'A name, no ship' },
        { id: 'new', label: 'First visit' }
      ]
    }
  },
  mounted() {
    this.splash()
    window.addEventListener('resize', this.onResize)
  },
  unmounted() {
    clearTimeout(this.splashTimer)
    cancelAnimationFrame(this.beamFrame)
    window.removeEventListener('resize', this.onResize)
  },
  methods: {
    /** The logo wipes in and holds; then it goes, and the title fades up. */
    splash() {
      this.phase = 'show'
      this.splashTimer = setTimeout(() => {
        this.phase = 'out'
        this.splashTimer = setTimeout(() => {
          this.phase = 'done'
          this.ready = true
        }, 550)
      }, 2900)
    },
    toggle() {
      this.open = !this.open
      this.wasOpen = true
      this.trackBeams()
    },
    /**
     * Draws the projector's lines from the console to the display's four corners, every frame while the
     * display switches on or off (its box is read as the animation has it), and once more when it settles.
     */
    trackBeams() {
      cancelAnimationFrame(this.beamFrame)
      clearTimeout(this.beamTimer)
      this.beaming = true
      const until = performance.now() + (this.open ? 650 : 460)
      const draw = () => {
        const box = this.$refs.you.getBoundingClientRect()
        const top = this.$refs.consoleTop.getBoundingClientRect()
        const x = top.left + top.width / 2
        const y = top.top
        const corners = [
          [box.left, box.top],
          [box.right, box.top],
          [box.left, box.bottom],
          [box.right, box.bottom]
        ]
        this.$refs.beamPath.setAttribute('d', corners.map(([cx, cy]) => `M${x} ${y}L${cx} ${cy}`).join(''))
        this.$refs.beamFade.setAttribute('y1', y)
        this.$refs.beamFade.setAttribute('y2', box.top)
        if (performance.now() < until) this.beamFrame = requestAnimationFrame(draw)
        else if (!this.open) this.beaming = false
      }
      // Next frame, once the animation has begun.
      this.beamFrame = requestAnimationFrame(draw)
    },
    onResize() {
      if (this.open) this.trackBeams()
    },
    replay() {
      clearTimeout(this.splashTimer)
      this.ready = this.open = this.wasOpen = this.beaming = false
      this.run++
      this.splash()
    }
  }
}
</script>

<style scoped>


/* A mock, not game code (docs/mockups/shine/README.md). Every glow here is a gradient or a box-shadow on
   an HTML box, never an SVG filter; the only things that move are a few transforms and opacities. */
.title-lab {
  --space: #130e24; --deep: #0b0916;
  --s1: #1b1531; --s2: #251d40; --s3: #302651;
  --text: #f1eefa; --text2: #bdb5d4; --text3: #9088aa;
  --brand: #7b4fe6; --brand4: #8b5cf6; --lav: #b9a0ff;
  --yellow: #ccff00; --yellow2: #ebff99; --pink: #e1177c;
  --earth: #3d9bff;
}
* { box-sizing: border-box; }
html { background: #07050f; }
body { margin: 0; padding: 20px 16px 40px; background: #07050f; color: var(--text2); font: 14px/1.4 Ubuntu, 'Segoe UI', system-ui, sans-serif; }
.intro { max-width: 820px; margin: 0 auto 18px; }
.intro h1 { margin: 0 0 4px; color: var(--text); font-size: 20px; font-weight: 500; }
.intro p { margin: 0; }
.screens { display: flex; flex-wrap: wrap; justify-content: center; gap: 28px; }
figure { margin: 0; }
figcaption { margin-top: 8px; color: var(--text3); font-size: 12.5px; text-align: center; }
.fit { width: 390px; height: 844px; }
.phone {
  position: relative; width: 390px; height: 844px; overflow: hidden; transform-origin: 0 0;
  color: var(--text);
  background:
    radial-gradient(58% 34% at 14% 30%, #4a22a055, transparent 72%),
    radial-gradient(52% 30% at 92% 52%, #1f4bb040, transparent 72%),
    radial-gradient(44% 26% at 66% 12%, #9a2a8a2e, transparent 72%),
    radial-gradient(70% 40% at 40% 78%, #3a1d6e44, transparent 72%),
    linear-gradient(#150f2a, #0b0916);
}
.world { position: absolute; inset: 0; width: 100%; height: 100%; }
.tw { animation: twinkle 3.6s ease-in-out infinite; transform-origin: 0 0; }
.t1 { animation-delay: -0.9s; } .t2 { animation-delay: -1.9s; animation-duration: 4.6s; } .t3 { animation-delay: -2.7s; animation-duration: 2.9s; }
@keyframes twinkle { 0%, 100% { opacity: 0.25; transform: scale(0.6) rotate(0deg); } 50% { opacity: 1; transform: scale(1.15) rotate(18deg); } }

/* ── the frame: our soft corners, with the borrowed parts: a lit double border, brighter corners,
      a light along the top edge, a jewel where the edge meets it, and a sheen across the glass ── */
.fr {
  --c: var(--lav); --r: 18px; --k: 22px;
  position: absolute; border-radius: var(--r);
  border: 1.5px solid color-mix(in srgb, var(--c) 72%, transparent);
  background:
    linear-gradient(112deg, transparent 0 34%, #ffffff0b 34% 43%, transparent 43% 49%, #ffffff07 49% 52%, transparent 52%),
    linear-gradient(180deg, color-mix(in srgb, var(--c) 17%, #150f2b), #130d27 55%, #0d0920);
  box-shadow:
    0 0 0 1px #08061499,
    0 0 14px color-mix(in srgb, var(--c) 42%, transparent),
    inset 0 0 0 1px #0a071880,
    inset 0 0 20px color-mix(in srgb, var(--c) 16%, transparent);
}
.fr::before { /* the inner hairline */
  content: ''; position: absolute; inset: 3px; border-radius: calc(var(--r) - 3px); pointer-events: none;
  border: 1px solid color-mix(in srgb, var(--c) 34%, transparent);
}
.fr::after { /* the corners, lit */
  content: ''; position: absolute; inset: -2.5px; border-radius: calc(var(--r) + 1.5px); pointer-events: none;
  border: 2px solid color-mix(in srgb, var(--c) 55%, #ffffff);
  filter: drop-shadow(0 0 3px var(--c));
  -webkit-mask: linear-gradient(#000 0 0) 0 0 / var(--k) var(--k) no-repeat, linear-gradient(#000 0 0) 100% 0 / var(--k) var(--k) no-repeat,
    linear-gradient(#000 0 0) 0 100% / var(--k) var(--k) no-repeat, linear-gradient(#000 0 0) 100% 100% / var(--k) var(--k) no-repeat;
  mask: linear-gradient(#000 0 0) 0 0 / var(--k) var(--k) no-repeat, linear-gradient(#000 0 0) 100% 0 / var(--k) var(--k) no-repeat,
    linear-gradient(#000 0 0) 0 100% / var(--k) var(--k) no-repeat, linear-gradient(#000 0 0) 100% 100% / var(--k) var(--k) no-repeat;
}
.fr > * { position: relative; z-index: 1; }
/* a light along an edge, and the jewel on it */
.edge { position: absolute !important; left: 22%; right: 22%; top: -2px; height: 2px; z-index: 2 !important; pointer-events: none;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--c) 40%, #fff) 50%, transparent); }
.edge.b { top: auto; bottom: -2px; }
.jewel { position: absolute !important; left: 50%; top: -5px; width: 8px; height: 8px; z-index: 3 !important; pointer-events: none;
  transform: translateX(-50%) rotate(45deg); border-radius: 1.5px;
  background: linear-gradient(135deg, #ffffff, color-mix(in srgb, var(--c) 60%, #fff));
  box-shadow: 0 0 7px 2px color-mix(in srgb, var(--c) 80%, transparent); }
.jewel.b { top: auto; bottom: -5px; }
.jewel.l { left: -1px; top: 50%; transform: translate(-50%, -50%) rotate(45deg); }
.jewel.r { left: auto; right: -1px; top: 50%; transform: translate(50%, -50%) rotate(45deg); }

/* a four-point star that twinkles on a corner */
.glint { position: absolute !important; z-index: 4 !important; width: 22px; height: 22px; margin: -11px; pointer-events: none; filter: drop-shadow(0 0 4px var(--c)); }
.glint svg { width: 100%; height: 100%; animation: twinkle 3.8s ease-in-out infinite; transform-origin: 50% 50%; }
.glint.g2 svg { animation-delay: -1.7s; animation-duration: 4.7s; }
/* a round gem that holds an icon */
.med {
  --c: var(--lav); flex: none; position: relative; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%;
  border: 1.5px solid color-mix(in srgb, var(--c) 80%, #fff);
  background:
    radial-gradient(circle at 34% 26%, #ffffff66 0 7%, #ffffff00 34%),
    radial-gradient(circle at 50% 60%, color-mix(in srgb, var(--c) 62%, #1b1531), #140e2a 78%);
  box-shadow: 0 0 10px color-mix(in srgb, var(--c) 55%, transparent), inset 0 0 9px color-mix(in srgb, var(--c) 45%, transparent);
}
.med::after { content: ''; position: absolute; inset: -5px; border-radius: 50%; border: 1px solid color-mix(in srgb, var(--c) 34%, transparent); }
.med svg, .med img { width: 58%; height: 58%; }
svg.ic { fill: none; stroke: #fff; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

.cap { color: var(--c, var(--lav)); font-size: 9.5px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; }
.lit { text-shadow: 0 0 10px color-mix(in srgb, var(--c, var(--lav)) 70%, transparent); }

/* ── the pilot's plate, as one bar of readouts with lit dividers ── */
.plate { left: 8px; right: 8px; top: 8px; height: 60px; --c: var(--brand4); display: flex; align-items: center; padding: 0 12px 0 10px; gap: 10px; }
.plate .who { flex: 1; min-width: 0; }
.plate .who b { display: block; font-size: 16px; font-weight: 500; line-height: 1.15; }
.plate .who small { color: var(--text2); font-size: 11.5px; }
.cell { display: flex; align-items: center; gap: 7px; padding-left: 11px; height: 38px; position: relative; }
.cell::before { content: ''; position: absolute; left: 0; top: -2px; bottom: -2px; width: 1.5px;
  background: linear-gradient(180deg, transparent, color-mix(in srgb, var(--c) 70%, #fff), transparent); }
.cell b { display: block; font-size: 16px; font-weight: 500; line-height: 1.1; }
.pips { display: flex; gap: 2.5px; margin-top: 3px; }
.pips i { width: 7px; height: 7px; border-radius: 2px; background: #74cf84; box-shadow: 0 0 5px #74cf84aa; }
.pips i.e { background: #2a2145; box-shadow: inset 0 0 0 1px #5a4c8c; }
.gem { width: 20px; height: 20px; }

/* ── Minerva ── */
.minerva { left: 8px; top: 78px; width: 108px; height: 46px; --r: 23px; --k: 17px; display: flex; align-items: center; padding: 0 12px 0 8px; gap: 8px; }
.minerva img { width: 48px; height: 48px; filter: drop-shadow(0 0 5px #b9a0ffcc); }
.minerva .bar { width: 1.5px; height: 26px; background: linear-gradient(180deg, transparent, var(--lav), transparent); }
.minerva svg { width: 18px; height: 18px; stroke: var(--text2); }

/* ── the star system ── */
.system { right: 8px; top: 78px; width: 150px; height: 160px; padding: 8px 10px; }
.system .name { text-align: right; line-height: 1.1; }
.system .name b { display: block; font-size: 19px; font-weight: 500; }
.system .map { position: absolute; left: 9px; bottom: 20px; width: 94px; height: 94px; border-radius: 10px; border: 1px solid #5a4c8c;
  background: radial-gradient(circle, #24184a, #0d0920 75%); box-shadow: inset 0 0 12px #000a; }
.system .rail { position: absolute; right: 9px; bottom: 20px; width: 28px; height: 94px; border-radius: 14px; border: 1px solid #5a4c8c; background: #0d0920;
  display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 6px 0; color: #fff; font-size: 17px; line-height: 1; }
.system .rail i { position: absolute; left: 4px; right: 4px; top: 36px; height: 10px; border-radius: 5px; background: linear-gradient(#fff, #cdbfff); box-shadow: 0 0 8px #b9a0ff; }
.system .chev { position: absolute; left: 0; right: 0; bottom: 3px; text-align: center; color: var(--text2); font-size: 10px; }

/* ── the strip of bodies ── */
.strip { left: 8px; right: 8px; top: 462px; height: 38px; --r: 19px; --k: 15px; display: flex; align-items: center; justify-content: space-between; padding: 0 8px 0 12px; }
.strip .arrow { color: var(--text2); font-size: 15px; }
.body { position: relative; width: 17px; height: 17px; border-radius: 50%; }
.body.sel::after { content: ''; position: absolute; inset: -6px; border-radius: 50%; border: 1.5px solid #fff; box-shadow: 0 0 8px var(--earth), inset 0 0 6px var(--earth); }
.body .dot { position: absolute; left: 50%; top: -9px; width: 5px; height: 5px; margin-left: -2.5px; border-radius: 50%; background: #74cf84; box-shadow: 0 0 5px #74cf84; }
.strip .list { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 9px; border: 1px solid #5a4c8c; background: #0d0920; }
.strip .list svg { width: 14px; height: 14px; }

/* ── the card ── */
.card { left: 8px; right: 8px; top: 510px; height: 252px; --c: var(--earth); --r: 20px; --k: 30px; padding: 9px 10px 10px; }
.tabs { display: flex; height: 26px; border-radius: 13px; overflow: hidden; border: 1px solid color-mix(in srgb, var(--c) 70%, #fff);
  box-shadow: 0 0 10px color-mix(in srgb, var(--c) 50%, transparent); font-size: 14px; font-weight: 700; }
.tabs span { flex: 1; display: grid; place-items: center; color: #cfe6ff; background: #17305c; }
.tabs span.on { flex: 1.5; color: #081a33; position: relative; overflow: hidden;
  background: linear-gradient(180deg, #bfe0ff, #5fb0ff 45%, #2f7fd9); }
.pair { display: flex; gap: 8px; margin-top: 9px; }
.tile { --c: var(--lav); --r: 14px; --k: 16px; position: relative !important; flex: 1; height: 54px; display: flex; align-items: center; gap: 9px; padding: 0 8px 0 9px; }
.tile .med { width: 36px; height: 36px; }
.tile .words { flex: 1; min-width: 0; line-height: 1.2; }
.tile .words b { display: block; font-size: 15px; font-weight: 500; white-space: nowrap; }
.tile .go { color: var(--c); font-size: 17px; }
.rowc { display: flex; gap: 8px; margin-top: 9px; height: 136px; }
.drawer { flex: none; width: 44px; display: flex; flex-direction: column; justify-content: space-between; }
.pill { display: grid; place-items: center; width: 44px; height: 38px; border-radius: 12px; border: 1px solid #4a3f75; background: #120c26; }
.pill.on { border: 1.5px solid #cfe6ff; box-shadow: 0 0 9px var(--earth), inset 0 0 8px #3d9bff66; background: #142445; }
.pill i { width: 20px; height: 20px; border-radius: 50%; }
.face { flex: 1; min-width: 0; border-radius: 12px; border: 1px solid #3f3566; background: linear-gradient(180deg, #100b22, #0b0819); padding: 6px 9px 4px; font-size: 10.5px; line-height: 1.3; }
.face .hd { display: flex; justify-content: space-between; padding-bottom: 3px; border-bottom: 1px solid #ffffff22; }
.face dl { margin: 3px 0 0; display: grid; grid-template-columns: auto 1fr; gap: 0 8px; }
.face dt { color: var(--text3); }
.face dd { margin: 0; text-align: right; font-weight: 700; }
.codes { letter-spacing: 1.5px; }
.prices { margin-top: 4px; padding-top: 4px; border-top: 1px solid #ffffff14; display: grid; grid-template-columns: 1fr 1fr; gap: 0 10px; font-size: 9.5px; line-height: 1.32; }
.prices span { display: flex; justify-content: space-between; }
.prices b { font-weight: 700; }
.side { flex: none; width: 116px; display: flex; flex-direction: column; gap: 8px; }
.side .tile { flex: none; height: 46px; }
.side .tile .med { width: 30px; height: 30px; }
.here { display: flex; align-items: center; gap: 6px; padding: 5px 8px; border-radius: 10px; border: 1px solid #ccff0066; background: #ccff0010; color: var(--yellow2); font-size: 10.5px; line-height: 1.2;
  box-shadow: 0 0 10px #ccff0022; }
.here i { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--yellow); box-shadow: 0 0 7px var(--yellow); }
.badge { position: absolute !important; right: -7px; top: -9px; z-index: 4 !important; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--yellow); color: #1b1531; font-size: 12px;
  box-shadow: 0 0 10px #ccff00aa; }

/* ── the dock ── */
.dock { position: absolute; left: 0; right: 0; bottom: 0; height: 74px; display: flex; justify-content: space-around; align-items: center; padding: 0 6px;
  background: linear-gradient(180deg, #1a1236ee, #0d0920); border-top: 1.5px solid #8b5cf6aa; box-shadow: 0 -6px 18px #7b4fe633; }
.dock .edge { --c: var(--lav); left: 30%; right: 30%; }
.dock .jewel { --c: var(--lav); }
.dock a { display: flex; flex-direction: column; align-items: center; gap: 5px; color: var(--text2); font-size: 11px; position: relative; }
.dock .med { width: 42px; height: 42px; }
.count { position: absolute; left: 30px; top: -5px; min-width: 18px; height: 18px; padding: 0 4px; border-radius: 9px; display: grid; place-items: center; font-size: 10px; color: #fff;
  background: #251d40; border: 1px solid var(--lav); box-shadow: 0 0 6px #b9a0ff88; }

/* ── the main action: still our purple pill, now lit, with a sheen that crosses it now and then ── */
.main { position: relative; display: flex; align-items: center; justify-content: center; gap: 10px; height: 50px; border-radius: 25px; overflow: hidden;
  border: 1.5px solid #e2d8ff; color: #fff; font-size: 17px; font-weight: 700;
  background: linear-gradient(180deg, #b49bff, #7b4fe6 52%, #5631c4);
  box-shadow: 0 0 18px #8b5cf6aa, 0 0 0 1px #0a0718, inset 0 1px 0 #ffffffaa, inset 0 -8px 14px #3a1f9088; }
.main small { display: block; color: #e6dcf5; font-size: 11px; font-weight: 400; }
.main .gain { color: var(--yellow2); }
.sheen { position: absolute; top: -20%; bottom: -20%; left: 0; width: 46px; transform: translateX(-80px) skewX(-22deg); pointer-events: none;
  background: linear-gradient(90deg, transparent, #ffffff55, transparent); animation: sheen 5.5s ease-in-out infinite; }
.sheen.late { animation-delay: -2.4s; }
@keyframes sheen { 0%, 62% { transform: translateX(-80px) skewX(-22deg); } 100% { transform: translateX(430px) skewX(-22deg); } }
.caps { position: relative; margin: 0 14px; }
.caps .jewel { --c: #c9b8ff; }

/* ── the menu: Port of Trade ── */
.dim { position: absolute; inset: 0; background: #07050fb0; }
.sheet { left: 8px; right: 8px; top: 78px; bottom: 64px; --r: 22px; --k: 30px; padding: 12px 12px 10px; }
.sheet .head { display: flex; align-items: center; gap: 11px; }
.sheet .head .nm { display: block; font-size: 22px; font-weight: 500; line-height: 1.1; }
.sheet .head small { color: var(--text2); font-size: 12px; }
.sheet .pair { margin-top: 12px; }
.sheet .tile { height: 56px; }
.sheet .tile b { font-size: 17px; }
.goods { margin-top: 10px; display: flex; flex-direction: column; gap: 5px; }
.good { --g: #a9b3c1; display: grid; grid-template-columns: 26px 34px 1fr auto 22px; align-items: center; column-gap: 7px; height: 58px; padding: 0 9px 14px; position: relative;
  border-radius: 12px; border: 1px solid #3f3566; background: linear-gradient(180deg, #1c1535, #130d27); font-size: 13px; }
.good.on { border-color: color-mix(in srgb, var(--g) 70%, #fff); box-shadow: 0 0 10px color-mix(in srgb, var(--g) 45%, transparent), inset 0 0 12px color-mix(in srgb, var(--g) 16%, transparent); }
.good .gm { width: 24px; height: 24px; border-radius: 50%; border: 1px solid var(--g);
  background: radial-gradient(circle at 34% 26%, #ffffff77 0 8%, #fff0 36%), radial-gradient(circle at 50% 60%, color-mix(in srgb, var(--g) 70%, #1b1531), #140e2a 80%);
  box-shadow: 0 0 7px color-mix(in srgb, var(--g) 60%, transparent); }
.good .code { color: var(--g); font-weight: 700; font-size: 12px; letter-spacing: 0.5px; }
.good .deal { color: var(--text2); font-size: 11.5px; white-space: nowrap; }
.good .deal b { color: var(--text); font-weight: 500; }
.good .held { text-align: right; font-weight: 700; }
.track { position: absolute; left: 44px; right: 40px; bottom: 11px; height: 5px; border-radius: 3px; background: #0b0819; box-shadow: inset 0 0 0 1px #4a3f75; }
.track u { position: absolute; left: 50%; top: 0; bottom: 0; border-radius: 3px; background: linear-gradient(90deg, var(--brand), var(--lav)); box-shadow: 0 0 8px var(--brand4); }
.track i { position: absolute; top: 50%; width: 11px; height: 11px; margin: -5.5px 0 0 -5.5px; transform: rotate(45deg); border-radius: 2px; background: #fff; box-shadow: 0 0 8px 1px var(--lav); }
.track i.rest { left: 50%; background: #6d629a; box-shadow: none; }
.sheet .caps { margin-top: 14px; }
.after { margin: 12px 0 0; text-align: center; color: var(--text2); font-size: 12px; }
.after b { color: var(--text); font-weight: 500; }
.close { position: absolute; left: 50%; bottom: 12px; width: 150px; height: 40px; margin-left: -75px; border-radius: 12px; display: grid; place-items: center;
  border: 1.5px solid #8f84c4; background: linear-gradient(180deg, #2a2150, #1b1531); box-shadow: 0 0 12px #7b4fe655; }
.close svg { width: 26px; height: 14px; stroke-width: 3; }

/* ── the desktop, built from docs/style-guide.md: each corner one job (P2), the loop bottom right (P1),
      what you can own as a card (P3), glass not paint (P4) ── */
body { padding: 16px; }
.fitd { width: 1440px; height: 900px; margin: 0 auto; }
.desk { width: 1440px; height: 900px;
  background:
    radial-gradient(40% 46% at 8% 0%, #fff1c41f, transparent 70%),
    radial-gradient(46% 40% at 22% 34%, #4a22a050, transparent 72%),
    radial-gradient(40% 36% at 88% 40%, #1f4bb03a, transparent 72%),
    radial-gradient(34% 30% at 62% 8%, #9a2a8a2a, transparent 72%),
    radial-gradient(50% 40% at 46% 86%, #3a1d6e40, transparent 72%),
    linear-gradient(#150f2a, #0b0916); }
/* the hover shine (section 7): one pass of light, and a brighter rim */
.wash { position: absolute !important; inset: 0; z-index: 0 !important; overflow: hidden; border-radius: inherit; pointer-events: none; }
.wash::after { content: ''; position: absolute; top: -20%; bottom: -20%; left: 0; width: 42%; transform: translateX(-170%) skewX(-22deg);
  background: linear-gradient(90deg, transparent, #ffffff3d, transparent); }
:hover > .wash::after { transform: translateX(360%) skewX(-22deg); transition: transform 0.7s ease-out; }
.tile, .tools a, .objs, .hexb, .starb, .zb, .tab { cursor: pointer; }
.tile:hover { border-color: color-mix(in srgb, var(--c) 45%, #fff); box-shadow: 0 0 0 1px #08061499, 0 0 20px color-mix(in srgb, var(--c) 60%, transparent), inset 0 0 0 1px #0a071880, inset 0 0 20px color-mix(in srgb, var(--c) 22%, transparent); }
.med:hover, a:hover > .med { border-color: #fff; box-shadow: 0 0 15px color-mix(in srgb, var(--c) 75%, transparent), inset 0 0 9px color-mix(in srgb, var(--c) 45%, transparent); }
.tile:active, a:active > .med { transform: translateY(1px); filter: brightness(0.9); }

/* top left: you, then the tools */
.desk .plate { left: 16px; right: auto; top: 16px; width: 336px; }
.tools { position: absolute; left: 16px; top: 92px; width: 336px; display: flex; justify-content: space-between; padding: 0 10px; }
.tools a { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; width: 52px; color: var(--text2); font-size: 11px; }
.tools .med { width: 38px; height: 38px; }
.tools .count { left: 32px; top: -6px; }

/* top right: every body, always open */
.bodies { right: 16px; top: 16px; width: 590px; height: 104px; padding: 10px 18px 0 16px; }
.bodies .top { display: flex; align-items: center; justify-content: space-between; height: 30px; }
.bodies .top .nm { font-size: 19px; font-weight: 500; margin-left: 8px; }
.objs { position: relative; display: block; }
.objs .med { width: 32px; height: 32px; }
.objs .count { left: auto; right: -7px; top: -6px; }
.bodies .row { display: flex; justify-content: space-between; margin-top: 7px; padding: 0 4px; }
.bd { display: flex; flex-direction: column; align-items: center; gap: 6px; width: 44px; cursor: pointer; }
.bd .body { width: 22px; height: 22px; transition: transform 0.2s; }
.bd:hover .body { transform: scale(1.18); }
.bd .subs { display: flex; gap: 4px; height: 12px; align-items: center; }
.bd .subs i { width: 7px; height: 7px; border-radius: 50%; background: #8f84c4; }
.bd .subs i.st { border-radius: 2px; background: none; border: 1.5px solid #cdbfff; }
.bd .subs i.port { border-color: #74cf84; box-shadow: 0 0 5px #74cf84; }
.bd .subs i.on { width: 11px; height: 11px; border: 2px solid #fff; box-shadow: 0 0 8px var(--earth), inset 0 0 4px var(--earth); }

/* bottom left: the map, for when you explore */
.mapb { left: 16px; bottom: 16px; width: 252px; height: 228px; }
.mapb .where { position: absolute !important; right: 44px; top: 7px; text-align: right; line-height: 1.1; }
.mapb .where b { display: block; font-size: 16px; font-weight: 500; }
.mapb .map { position: absolute !important; left: 10px; bottom: 10px; width: 180px; height: 180px; border-radius: 14px; border: 1px solid #5a4c8c; overflow: hidden;
  background: radial-gradient(circle, #24184a, #0d0920 75%); box-shadow: inset 0 0 16px #000b; }
.rail { position: absolute !important; right: 10px; bottom: 10px; width: 42px; height: 180px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; }
.zb { --c: var(--lav); width: 30px; height: 30px; }
.zb svg { width: 50%; height: 50%; }
.rail .stop { width: 15px; height: 15px; opacity: 0.85; }
.rail .ztrack { display: block; position: relative; width: 8px; height: 62px; border-radius: 4px; background: #0b0819; box-shadow: inset 0 0 0 1px #4a3f75; }
.rail .ztrack u { position: absolute; left: 0; right: 0; top: 0; height: 22px; border-radius: 4px; background: linear-gradient(180deg, var(--lav), var(--brand)); box-shadow: 0 0 8px var(--brand4); }
.rail .ztrack i { position: absolute; left: -9px; right: -9px; top: 16px; height: 11px; border-radius: 6px; background: linear-gradient(#fff, #cdbfff); box-shadow: 0 0 9px #b9a0ff; }
/* the galaxy: three glass hexagons hanging over the map's corner (section 9) */
.hexb { position: absolute !important; left: -20px; top: -44px; z-index: 5 !important; width: 96px; height: 92px; transition: transform 0.2s, filter 0.2s; }
.hexb:hover { transform: scale(1.06); filter: brightness(1.25); }
.hexb svg { width: 100%; height: 100%; overflow: visible; }
/* the star: the star itself, quieter */
.starb { position: absolute !important; right: -9px; top: -13px; z-index: 5 !important; width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center;
  border: 1px solid #b9a0ff88; background: radial-gradient(circle, #2a1d5a, #120c26 78%); box-shadow: 0 0 12px #7b4fe655; }
.starb i { width: 22px; height: 22px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff, #fff1c4 60%); box-shadow: 0 0 12px 2px #fff1c4aa; }
.starb:hover { border-color: #fff; }

/* bottom right: Minerva, the actions, the card */
.co { right: 16px; bottom: 380px; width: 482px; height: 54px; --r: 27px; --k: 19px; display: flex; align-items: center; gap: 10px; padding: 0 12px 0 6px; }
.co .her { flex: none; width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle, #2a1d5a, #120c26 75%); border: 1px solid #8f84c4; box-shadow: 0 0 10px #b9a0ff66; overflow: hidden; }
.co .her img { width: 52px; height: 52px; filter: drop-shadow(0 0 4px #b9a0ffcc); }
.co .says { flex: 1; min-width: 0; line-height: 1.25; }
.co .says b { display: block; font-size: 14px; font-weight: 500; }
.co .says small { color: var(--text2); font-size: 11.5px; }
.co .key { display: flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border-radius: 14px; border: 1px solid #5a4c8c; background: #0d0920; color: var(--text2); font-size: 11.5px; white-space: nowrap; }
.co .key svg { width: 15px; height: 15px; stroke: var(--text2); }

.acts { right: 308px; bottom: 16px; width: 190px; height: 352px; padding: 11px 10px 10px; }
.acts .hd { line-height: 1.15; padding: 0 3px; }
.acts .hd b { display: block; font-size: 19px; font-weight: 500; }
.acts .hd small { display: flex; align-items: center; gap: 6px; color: var(--yellow2); font-size: 11px; margin-top: 3px; }
.acts .hd small i { width: 6px; height: 6px; border-radius: 50%; background: var(--yellow); box-shadow: 0 0 6px var(--yellow); }
.acts .stack { display: flex; flex-direction: column; gap: 7px; margin-top: 10px; }
.acts .tile { flex: none; height: 50px; overflow: visible; }
.acts .tile .med { width: 34px; height: 34px; }
.well { border-radius: 10px; border: 1px solid #3f3566; background: linear-gradient(180deg, #100b22, #0b0819); box-shadow: inset 0 0 10px #0008; }
.acts .well { margin-top: 10px; padding: 7px 10px 6px; font-size: 10.5px; }
.acts .prices { margin-top: 3px; padding-top: 4px; grid-template-columns: 1fr 1fr; gap: 1px 12px; font-size: 10.5px; line-height: 1.4; }

/* what's attached to the card's body: tabs behind its left edge */
.attach { position: absolute; right: 260px; bottom: 150px; width: 46px; display: flex; flex-direction: column; gap: 6px; }
.tab { display: grid; place-items: center; width: 46px; height: 42px; padding-right: 8px; border-radius: 13px 0 0 13px; border: 1px solid #3d6ba8; border-right: 0; background: linear-gradient(90deg, #142445, #0f1a36); transition: transform 0.2s; }
.tab i { width: 20px; height: 20px; border-radius: 50%; }
.tab:hover { transform: translateX(-3px); }
.tab.on { transform: translateX(-5px); border: 1.5px solid #cfe6ff; border-right: 0; background: linear-gradient(90deg, #1d3a70, #142445); box-shadow: -4px 0 12px #3d9bff88, inset 0 0 8px #3d9bff55; }

/* the card (section 8): a collectible, in its body's color */
.pcard { right: 16px; bottom: 16px; width: 252px; height: 352px; --c: var(--earth); --r: 16px; --k: 36px; padding: 10px; }
.pcard::after { border-width: 3.5px; inset: -3.5px; border-radius: calc(var(--r) + 2.5px); }
.banner { position: relative; overflow: hidden; height: 30px; border-radius: 15px; display: flex; align-items: center; justify-content: space-between; padding: 0 5px 0 14px;
  border: 1px solid #dff0ff; color: #081a33; font-size: 16px; font-weight: 700;
  background: linear-gradient(180deg, #bfe0ff, #5fb0ff 45%, #2f7fd9); box-shadow: 0 0 10px #3d9bff88; }
.banner .fact { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; font-size: 10.5px; border: 1px solid #081a3366;
  background: radial-gradient(circle at 35% 28%, #fff, #bfe0ff 45%, #5fa0e6); }
.art { position: relative; overflow: hidden; margin-top: 8px; height: 138px; border-radius: 10px; border: 1px solid #9fd0ff99; box-shadow: inset 0 0 0 2px #0a0718, inset 0 0 20px #000c; }
.art svg { display: block; width: 100%; height: 100%; }
.foil { position: absolute; top: 0; bottom: 0; left: 0; width: 70%; pointer-events: none; transform: translateX(-110%) skewX(-18deg);
  background: linear-gradient(90deg, transparent, #7fd0ff1f 30%, #d6a0ff26 50%, #ffffff30 58%, transparent); animation: foil 9s ease-in-out infinite; }
@keyframes foil { 0%, 35% { transform: translateX(-110%) skewX(-18deg); } 85%, 100% { transform: translateX(210%) skewX(-18deg); } }
.typeline { margin-top: 7px; height: 22px; display: flex; align-items: center; justify-content: space-between; padding: 0 10px; border-radius: 11px; border: 1px solid #3d9bff88; background: linear-gradient(180deg, #1d3a70, #142445); font-size: 11px; }
.typeline .cap { --c: #cfe6ff; }
.pcard .well { margin-top: 7px; padding: 6px 10px; font-size: 11.5px; line-height: 1.45; }
.pcard dl { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: 0 8px; }
.pcard dt { color: var(--text3); }
.pcard dd { margin: 0; text-align: right; font-weight: 700; }
.pcard dd.sel { color: #cfe6ff; text-shadow: 0 0 8px #3d9bff; }
.foot { position: absolute !important; left: 15px; right: 15px; bottom: 7px; display: flex; justify-content: space-between; color: var(--text3); font-size: 8.5px; letter-spacing: 1.3px; }

/* the trail (section 11): dots the selected thing leaves behind, shrinking for 8 seconds */
.dot { fill: #ffffff; transform-box: fill-box; transform-origin: center; animation: shrink 8s linear forwards; }
@keyframes shrink { to { transform: scale(0); } }
@media (prefers-reduced-motion: reduce) { .sheen, .foil, .tw, .glint svg { animation: none; } .wash::after { transition: none; } }

/* ── the lab's own layout ── */
.title-lab { position: fixed; inset: 0; overflow: hidden; text-align: left; color: var(--text); font: 14px/1.4 Ubuntu, 'Segoe UI', system-ui, sans-serif; }
/* the screen as a pane of glass: a lit edge and two faint streaks. The display lights it up. */
.pane { position: absolute; inset: 22px 22px 100px 22px; border-radius: 36px; pointer-events: none; border: 2px solid #b9a0ff88;
  /* the frame, then the wall: one shadow big enough to cover everything outside the window */
  box-shadow: 0 0 0 11px #241b4a, 0 0 0 12.5px #7d6fc0, 0 0 0 200vmax #130d27, inset 0 0 10px #8b5cf633;
  background: linear-gradient(112deg, transparent 16%, #ffffff09 16.2% 22%, transparent 22.2% 25%, #ffffff06 25.2% 27%, transparent 27.2%);
  transition: border-color 0.5s 0.25s, box-shadow 0.5s 0.25s; }
/* lit at the edge only: the glass stays clear */
.open .pane { border-color: #e2d8ff; box-shadow: 0 0 0 11px #2f2460, 0 0 0 12.5px #cdbfff, 0 0 0 200vmax #130d27, inset 0 0 14px #cdbfff99; }
/* the floor: polished, so it carries the window's light, the planet's blue and the console */
.floor { position: absolute; left: 0; right: 0; bottom: 0; height: 82px; pointer-events: none; overflow: hidden;
  border-top: 1.5px solid #6a5cab;
  background:
    radial-gradient(60% 150% at 50% 0, #b9a0ff3d, transparent 70%),
    radial-gradient(26% 150% at 93% 0, #3d9bff73, transparent 70%),
    radial-gradient(22% 100% at 14% 0, #fff1c41f, transparent 70%),
    linear-gradient(#1c1440, #0a0716 85%); }
/* the window's bottom edge, mirrored, and a few long soft streaks */
.floor::before { content: ''; position: absolute; left: 34px; right: 34px; top: 16px; height: 1.5px; border-radius: 2px; background: linear-gradient(90deg, transparent, #b9a0ff66 12% 88%, transparent); }
.floor::after { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(90deg, transparent 0 140px, #ffffff07 140px 144px, transparent 144px 260px); -webkit-mask: linear-gradient(#000, transparent); mask: linear-gradient(#000, transparent); }
.floor i { position: absolute; inset: 0; opacity: 0; transition: opacity 0.5s 0.3s; background: radial-gradient(40% 170% at 50% 0, #cdbfff66, transparent 70%); }
.open .floor i { opacity: 1; }
/* the console stands in the window's light, so it throws a shadow toward us: dark at its foot, spreading and
   softening as it comes forward */
.floor b { position: absolute; left: 50%; top: 0; bottom: 0; width: 700px; margin-left: -350px;
  background:
    radial-gradient(34% 46% at 50% 62%, #04020af0, transparent 100%),
    linear-gradient(#05030ccc, #05030c99);
  -webkit-mask: linear-gradient(90deg, transparent, #000 22% 78%, transparent); mask: linear-gradient(90deg, transparent, #000 22% 78%, transparent);
  clip-path: polygon(18% 0, 82% 0, 100% 100%, 0 100%); }
/* the splash: black; the logo's arc wipes across and its name rises; the logo goes; the black lifts */
.splash { position: absolute; inset: 0; z-index: 5; display: grid; place-items: center; background: #000; pointer-events: none; transition: opacity 0.45s ease-out; }
.splash.done { opacity: 0; }
.splash .mark { position: relative; width: min(520px, 76vw); aspect-ratio: 1253 / 560; transition: opacity 0.5s ease-in; }
.splash.out .mark, .splash.done .mark { opacity: 0; }
.splash svg { position: absolute; inset: 0; width: 100%; height: 100%; }
/* The glow is on a wrapper: a filter on the clipped logo itself gets cut off with it, at hard edges. */
.splash .glow { position: absolute; inset: 0; filter: drop-shadow(0 0 10px #b9a0ffaa); }
.splash .arc { clip-path: inset(0 0 30% 0); animation: wipe 1.2s cubic-bezier(0.3, 0, 0.2, 1) 0.35s both; }
.splash .word { clip-path: inset(70% 0 0 0); animation: rise 0.8s ease-out 1.3s both; }
@keyframes wipe { from { clip-path: inset(0 100% 30% 0); } to { clip-path: inset(0 0 30% 0); } }
@keyframes rise { from { opacity: 0; transform: translateY(14px); } }
/* on the title it's small, in the corner */
.logo { position: absolute; left: 50%; top: 42px; width: 108px; margin-left: -54px; aspect-ratio: 1253 / 560; filter: drop-shadow(0 0 6px #b9a0ff88); opacity: 0; transition: opacity 0.8s ease-out 0.3s; }
.ready .logo { opacity: 1; }
.chrome, .console { opacity: 0; transition: opacity 0.6s ease-out 0.2s; }
.ready .chrome, .ready .console { opacity: 1; }
/* the projector's light */
.beams { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; pointer-events: none; }
.beams path { fill: none; stroke-width: 1.2; }
.beaming .beams { opacity: 1; }
.open .beams { animation: beam 3.4s ease-in-out 0.8s infinite alternate; }
@keyframes beam { from { opacity: 1; } to { opacity: 0.55; } }
/* the chain, and Settings and Network, sit on the window's bottom edge: half over the glass, half below,
   as more of the console. Each is centered in the space beside Minerva's console. */
.pillbar { left: calc(25% - 114px); top: auto; bottom: 77px; transform: translateX(-50%); box-shadow: 0 6px 14px #000a, 0 0 14px #8b5cf655; height: 34px; --r: 17px; --k: 13px; display: flex; align-items: center; gap: 9px; padding: 0 14px 0 12px; font-size: 12.5px; color: var(--text2); }
.pillbar .ok { width: 8px; height: 8px; border-radius: 50%; background: #74cf84; box-shadow: 0 0 7px #74cf84; }
.pillbar b { color: var(--text); font-weight: 500; }
.pillbar code { font-family: 'Ubuntu Mono', ui-monospace, monospace; font-size: 12px; }
.tools { left: calc(75% + 114px); right: auto; top: auto; bottom: 50px; transform: translateX(-50%); width: auto; gap: 14px; padding: 0; }
.tools .med { width: 46px; height: 46px; box-shadow: 0 6px 14px #000a, 0 0 14px #8b5cf655; }
.tools a { width: 58px; cursor: pointer; }
.version { position: absolute; right: 40px; bottom: 14px; color: var(--text3); font-size: 11.5px; }
/* Minerva's console: a stand rising from the floor, a sloped top with her screen and one lit key */
.console { position: absolute; left: 50%; bottom: 26px; -webkit-box-reflect: below 0 linear-gradient(transparent 45%, #0008); width: 500px; height: 128px; margin-left: -250px; cursor: pointer; }
.console .stand { position: absolute; left: 90px; right: 90px; top: 60px; bottom: 0; clip-path: polygon(8% 0, 92% 0, 100% 100%, 0 100%);
  /* lit from behind: its near face is dim, with light only along its edges */
  background: linear-gradient(90deg, #3a2f6a, #17112e 9%, #120c26 50%, #17112e 91%, #3a2f6a); }
.console .top { position: absolute; left: 0; right: 0; top: 0; height: 78px; border-radius: 16px 16px 10px 10px; display: flex; align-items: center; gap: 12px; padding: 0 14px 4px 12px;
  border: 1.5px solid #8b7bd0; border-bottom-width: 5px; border-bottom-color: #17112e;
  background: linear-gradient(#3a2f6a, #221a48 55%, #17112e);
  box-shadow: inset 0 1.5px 0 #cdbfff, 0 10px 26px #000c, 0 0 30px #8b5cf655; }
.console .screen { flex: 1; height: 54px; border-radius: 10px; display: flex; align-items: center; gap: 10px; padding: 0 12px 0 6px;
  border: 1px solid #0b0818; background: linear-gradient(#0b0818, #150f2b); box-shadow: inset 0 0 14px #8b5cf655, inset 0 2px 5px #000; }
.console .her { flex: none; width: 42px; height: 42px; display: grid; place-items: center; }
.console .her img { width: 38px; height: 38px; filter: drop-shadow(0 0 5px #b9a0ffcc); }
.console .txt { flex: 1; line-height: 1.2; }
.console .txt b { display: block; font-size: 15px; font-weight: 500; text-shadow: 0 0 8px #b9a0ff99; }
.console .txt small { color: var(--text2); font-size: 12px; }
.console .key { flex: none; width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center;
  border: 2px solid #0b0818; background: radial-gradient(circle at 35% 30%, #cdbfff, #7b4fe6 55%, #3a1d8a); box-shadow: 0 4px 0 #17112e, 0 0 16px #8b5cf6; transition: transform 0.12s, box-shadow 0.12s; }
.console .key i { width: 18px; height: 18px; border-radius: 50%; border: 2.5px solid #fff; border-top-color: transparent; position: relative; }
.console .key i::after { content: ''; position: absolute; left: 50%; top: -6px; width: 2.5px; height: 10px; margin-left: -1.25px; background: #fff; border-radius: 2px; }
.console:hover .key { filter: brightness(1.2); }
.console:active .key, .open .console .key { transform: translateY(3px); box-shadow: 0 1px 0 #17112e, 0 0 22px #ccff0088; }
.open .console .key { background: radial-gradient(circle at 35% 30%, #fff, #b9a0ff 55%, #7b4fe6); }
.console .leds { position: absolute; left: 50%; top: 92px; display: flex; gap: 8px; transform: translateX(-50%); }
.console .leds i { width: 5px; height: 5px; border-radius: 50%; background: #74cf84; box-shadow: 0 0 6px #74cf84; }
.console .leds i:nth-child(2) { background: #cdbfff; box-shadow: 0 0 6px #b9a0ff; }
.open .when-shut, .title-lab:not(.open) .when-open { display: none !important; }
/* the pilot's display: lit on the glass. It switches on like an old television: a dot, a line, a picture. */
.you { position: absolute; left: 50%; top: 50%; width: 664px; margin: -185px 0 0 -332px; opacity: 0; pointer-events: none; transform-origin: 50% 50%;
  filter: drop-shadow(0 0 10px #8b5cf655); }
.you::before { content: ''; position: absolute; inset: 0; z-index: 3; border-radius: 18px; pointer-events: none;
  background: repeating-linear-gradient(#ffffff0a 0 1px, transparent 1px 3px); }
.you::after { content: ''; position: absolute; inset: 0; z-index: 4; border-radius: 18px; pointer-events: none; background: #fff; opacity: 0; }
.open .you { opacity: 0.94; pointer-events: auto; animation: tv-on 0.55s both; }
.open .you::after { animation: tv-flash 0.55s both; }
.shut .you { animation: tv-off 0.42s both; }
.shut .you::after { animation: tv-flash 0.42s reverse both; }
@keyframes tv-on {
  0% { opacity: 1; transform: scale(0.012, 0.012); animation-timing-function: cubic-bezier(0.2, 0.7, 0.2, 1); }
  38% { opacity: 1; transform: scale(1, 0.008); animation-timing-function: cubic-bezier(0.3, 0, 0.2, 1); }
  100% { opacity: 0.94; transform: none; }
}
@keyframes tv-off {
  0% { opacity: 0.94; transform: none; animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.4); }
  55% { opacity: 1; transform: scale(1, 0.008); animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.4); }
  96% { opacity: 1; transform: scale(0.012, 0.012); }
  100% { opacity: 0; transform: scale(0.012, 0.012); }
}
@keyframes tv-flash { 0%, 40% { opacity: 1; } 100% { opacity: 0; } }
.you .fr { position: relative; right: auto; bottom: auto; }
.you .co { width: 100%; }
.you .rowy { display: flex; gap: 14px; margin-top: 12px; align-items: flex-start; }
.you .pcard { flex: none; width: 222px; height: 310px; --c: #9b6cff; }
.you .pcard .banner { color: #1b0f3d; border-color: #ece4ff; background: linear-gradient(180deg, #e2d6ff, #a887ff 45%, #7c39cd); box-shadow: 0 0 10px #8b5cf688; }
.you .pcard .banner .fact { background: radial-gradient(circle at 35% 28%, #fff, #e2d6ff 45%, #a887ff); }
.you .pcard .art { height: 118px; border-color: #c9b8ff99; }
.you .pcard .typeline { border-color: #8b5cf688; background: linear-gradient(180deg, #3a2478, #251650); }
.you .pcard .typeline .cap { --c: #e2d6ff; }
.pcard .mine { color: var(--yellow2); font-weight: 700; }
/* nothing on file: the card face down */
.cback { flex: none; width: 222px; height: 310px; --r: 16px; --k: 36px; padding: 12px; transform: rotate(-3deg); }
.cback .pat { position: absolute; inset: 12px; border-radius: 9px; border: 1px solid #b9a0ff66; overflow: hidden;
  background:
    repeating-linear-gradient(60deg, #b9a0ff14 0 2px, transparent 2px 16px),
    repeating-linear-gradient(-60deg, #b9a0ff14 0 2px, transparent 2px 16px),
    radial-gradient(circle, #3a2478, #150f2b 78%); }
.cback .seal { position: absolute; left: 50%; top: 50%; width: 112px; height: 112px; margin: -56px; border-radius: 50%; display: grid; place-items: center;
  border: 1.5px solid #cdbfff; background: radial-gradient(circle, #2a1d5a, #120c26 75%); box-shadow: 0 0 18px #8b5cf688, inset 0 0 14px #8b5cf655; }
.cback .seal img { width: 96px; height: 96px; filter: drop-shadow(0 0 5px #b9a0ffcc); }
.cback .q { position: absolute; left: 0; right: 0; bottom: 26px; text-align: center; color: var(--text2); font-size: 11.5px; letter-spacing: 1.4px; text-transform: uppercase; }
/* a name, no ship: the place a card will go */
.slot { flex: none; position: relative; width: 222px; height: 310px; border-radius: 16px; border: 2px dashed #8f84c4aa; background: #130d2766; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; text-align: center; }
.slot img { width: 118px; opacity: 0.2; transform: rotate(-35deg); }
.slot b { font-size: 16px; font-weight: 500; }
.slot small { color: var(--text2); font-size: 12px; max-width: 160px; }

.who2 { flex: 1; height: 310px; padding: 14px 14px 14px; display: flex; flex-direction: column; }
.who2 .hd { display: flex; align-items: center; gap: 12px; }
.who2 .hd .med { width: 44px; height: 44px; }
.who2 .hd b { display: block; font-size: 23px; font-weight: 500; line-height: 1.1; }
.who2 .pair { margin-top: 12px; }
.who2 .well { margin-top: 10px; padding: 8px 12px; font-size: 12.5px; line-height: 1.5; }
.who2 .well dl { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: 0 10px; }
.who2 .well dt { color: var(--text3); }
.who2 .well dd { margin: 0; text-align: right; font-weight: 500; }
.steps { margin-top: 14px; display: flex; flex-direction: column; gap: 9px; font-size: 13.5px; }
.steps span { display: flex; align-items: center; gap: 10px; color: var(--text2); }
.steps i { flex: none; width: 18px; height: 18px; border-radius: 50%; border: 1.5px solid #8f84c4; }
.steps .done { color: var(--text); }
.steps .done i { border-color: var(--yellow); background: radial-gradient(circle, var(--yellow) 0 38%, transparent 44%); box-shadow: 0 0 8px #ccff0088; }
.steps .next i { border-color: #fff; box-shadow: 0 0 8px var(--lav); }
.who2 .grow { flex: 1; }
.who2 .caps { margin: 0 12px; }
.who2 .main { height: 54px; font-size: 19px; }
.who2 .main > span { display: flex; flex-direction: column; align-items: center; line-height: 1.15; }
.alt { margin-top: 9px; text-align: center; color: var(--text2); font-size: 12px; }
.alt u { color: var(--lav); text-decoration: none; border-bottom: 1px solid #b9a0ff66; }

/* which of the three it found */
.s-new [data-s]:not([data-s~="new"]), .s-named [data-s]:not([data-s~="named"]), .s-ship [data-s]:not([data-s~="ship"]) { display: none !important; }



/* the lab's own buttons, out of the way on the floor */
.ctl { position: absolute; left: 36px; bottom: 12px; display: flex; gap: 6px; font-size: 11.5px; opacity: 0.7; white-space: nowrap; }
.ctl button, .ctl a { font: inherit; color: var(--text2); background: #1b1531; border: 1px solid #5a4c8c; border-radius: 12px; padding: 3px 10px; cursor: pointer; text-decoration: none; }
.ctl button.on { color: var(--text); border-color: var(--lav); }
/* phones: the same parts, smaller; the pilot's display is not laid out for them yet */
@media (max-width: 720px) {
  .pane { inset: 12px 12px 78px 12px; border-radius: 26px; }
  .floor { height: 68px; }
  .logo { top: 52px; width: 96px; margin-left: -48px; }
  .tools .med { width: 38px; height: 38px; }
  .you { zoom: 0.52; }
  .console { zoom: 0.7; bottom: 30px; }
  .beams { display: none; }
  /* no room beside the console: they go to the window's top edge instead */
  .pillbar { left: 24px; top: -5px; bottom: auto; transform: none; } .pillbar code { display: none; }
  .tools { left: auto; right: 26px; top: -8px; bottom: auto; transform: none; zoom: 0.8; }
  .ctl { left: 7%; bottom: auto; top: 130px; flex-wrap: wrap; justify-content: center; width: 86%; }
  .version { display: none; }
}
@media (prefers-reduced-motion: reduce) { .title-lab * { animation: none !important; transition: none !important; } }
/* the small logo: its art reaches the edge of its box, so the svg must not clip the glow */
.logo svg { display: block; width: 100%; height: 100%; overflow: visible; }
</style>
