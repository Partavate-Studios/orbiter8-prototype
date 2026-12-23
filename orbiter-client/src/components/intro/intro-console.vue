<template>
  <!--
    Minerva's console, opened from a terminal, in lit glass (hud/glass.css; minerva-screens.css). Her face
    and her words are its left side; what she's talking about is the right, under a row of tabs. Your
    sponsor's skin is the band across the top (its color, logo, typeface and name) and its plate under her
    words; her face and how she speaks never change with it.

    Tabs are TABS below: Sponsor (compare the three, choose or switch: a made-up registration runs, at
    least 4 s, before `subscribe`), Account, Health, Mail, Jobs, your sponsor's database, Music. A new tab
    is an entry in TABS and a block in the template; the words and lists are libs/intro.js.
    The job runs on in Jobs: the board, the opening (`accept`), then the car's countdown (jobStep 'car').
  -->
  <section
    class="intro-console g-fr"
    :class="{ unsponsored: !corp, busy: Boolean(reg) }"
    role="dialog"
    aria-modal="true"
    aria-label="Minerva"
    :style="{ '--corp': corp?.color ?? '#b9a0ff' }"
    @keydown.esc.stop="close"
  >
    <i class="g-edge" aria-hidden="true" /><i class="g-jewel" aria-hidden="true" />
    <header class="band" :style="{ background: corp?.band }">
      <!-- eslint-disable-next-line vue/no-v-html -- the game's own SVG art (libs/intro-art.js), not user content -->
      <span v-if="corp" :key="corp.key" class="logo g-pop" aria-hidden="true" v-html="logo(corp.key, 22)"></span>
      <span class="band-text" :style="{ fontFamily: corp?.font }">{{ bandText }}</span>
      <span v-if="!corp" class="grace">24-hour grace</span>
      <button
        ref="close"
        type="button"
        class="o8-pill small close"
        aria-label="Close"
        :disabled="Boolean(reg)"
        @click="close"
      >
        ✕
      </button>
    </header>

    <div class="body">
      <aside class="minerva">
        <minerva-face
          ref="face"
          class="face"
          :state="faceState"
          :size="faceSize"
          :assemble-on-mount="powerFresh"
          pokeable
        />
        <p class="name" aria-hidden="true">MINERVA</p>
        <p :key="face.say" class="say" aria-live="polite">{{ face.say }}</p>
        <!-- your sponsor, in the corner of her screen -->
        <button
          type="button"
          class="plate"
          :class="{ none: !corp }"
          :disabled="locked"
          :title="corp ? 'Your sponsor' : 'Choose a corporate sponsor'"
          @click="go('Sponsor')"
        >
          <!-- eslint-disable vue/no-v-html -- the game's own SVG art (libs/intro-art.js), not user content -->
          <span
            v-if="corp"
            :key="corp.key"
            class="g-med g-halo g-pop plate-logo"
            :style="{ '--c': corp.color }"
            aria-hidden="true"
            v-html="logo(corp.key, 26)"
          ></span>
          <!-- eslint-enable vue/no-v-html -->
          <span v-else class="g-med plate-logo blank" aria-hidden="true">?</span>
          <span class="plate-words">
            <span class="ms-cap">{{ corp ? 'Sponsored by' : 'No sponsor' }}</span>
            <span class="plate-name" :style="{ fontFamily: corp?.font }">
              {{ corp ? corp.name : 'Choose a sponsor' }}
            </span>
          </span>
        </button>
      </aside>

      <div class="pane">
        <nav class="tabs" aria-label="Console">
          <button
            v-for="(t, i) in TABS"
            :key="t.key"
            type="button"
            class="o8-pill tab"
            :class="{ on: view === t.key }"
            :aria-current="view === t.key ? 'page' : null"
            :disabled="locked && view !== t.key"
            :title="`${tabLabel(t)} (${i + 1})`"
            @click="go(t.key)"
          >
            <span class="o8-well" aria-hidden="true">
              <svg viewBox="-12 -12 24 24"><path :d="t.glyph" /></svg>
            </span>
            <span class="tab-name">{{ tabLabel(t) }}</span>
            <span v-if="t.key === 'Mail'" class="badge" aria-label="2 overdue">2</span>
            <span v-if="t.key === 'Sponsor' && !corp" class="badge" aria-label="needs you">!</span>
          </button>
        </nav>

        <div ref="content" class="content" :class="'in-' + view">
          <!-- ======== Sponsor: the three, side by side; choosing or switching registers you ======== -->
          <template v-if="view === 'Sponsor'">
            <div v-if="reg" class="registration" role="status">
              <!-- eslint-disable vue/no-v-html -- the game's own SVG art (libs/intro-art.js), not user content -->
              <span
                class="g-med g-halo reg-logo"
                :style="{ '--c': reg.corp.color }"
                aria-hidden="true"
                v-html="logo(reg.corp.key, 46)"
              ></span>
              <!-- eslint-enable vue/no-v-html -->
              <p class="ms-cap">Sponsorship · Unit {{ UNIT }}</p>
              <h2 :class="{ 'g-lit': reg.done }" :style="{ fontFamily: reg.corp.font }">
                {{ reg.done ? REGISTRATION_DONE : `Registering with ${reg.corp.name}` }}
              </h2>
              <div
                class="ms-bar reg-bar"
                role="progressbar"
                aria-label="Registration"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-valuenow="Math.round((reg.step / REGISTRATION_STEPS.length) * 100)"
              >
                <span :class="{ full: reg.done }" :style="{ animationDuration: regMs + 'ms' }"></span>
              </div>
              <ol class="reg-steps">
                <li
                  v-for="(step, i) in REGISTRATION_STEPS"
                  :key="step"
                  :class="{ done: i < reg.step, doing: i === reg.step && !reg.done }"
                >
                  {{ step }}
                </li>
                <li class="last" :class="{ done: reg.done }">{{ REGISTRATION_DONE }}</li>
              </ol>
              <!-- room for the wallet's guidance, once sponsorship is a signed move -->
              <p class="ms-hint wallet-line">{{ SAY.sponsorWallet }}</p>
            </div>

            <template v-else>
              <p v-if="!corp" class="grace-note" role="status">
                <b>Utilities: 24-hour grace.</b> Please select a corporate sponsor to prevent any interruption to your
                power, water and air.
              </p>
              <h2>{{ corp ? 'Your sponsor' : 'Choose a corporate sponsor' }}</h2>
              <div class="corps">
                <article
                  v-for="c in corps"
                  :key="c.id"
                  class="corp g-fr"
                  :class="{ on: c.id === subscription }"
                  :style="{ '--c': c.color, '--r': '16px', '--k': '18px' }"
                >
                  <header class="corp-head">
                    <!-- eslint-disable-next-line vue/no-v-html -- the game's own SVG art (libs/intro-art.js), not user content -->
                    <span class="corp-logo" aria-hidden="true" v-html="logo(c.key, 40)"></span>
                    <span>
                      <h3 :style="{ fontFamily: c.font }">{{ c.name }}</h3>
                      <p class="kind">{{ c.kind }}</p>
                    </span>
                  </header>
                  <!-- its "we need pilots" advert -->
                  <div class="advert" :style="{ fontFamily: c.font }">
                    <p class="ms-cap">Now hiring</p>
                    <p class="advert-head">{{ c.pilots.head }}</p>
                    <p v-for="line in c.pilots.lines" :key="line" class="advert-line">{{ line }}</p>
                    <p class="advert-sign">{{ c.name }}. {{ c.pilots.sign }}</p>
                  </div>
                  <p class="character">{{ c.character }}</p>
                  <p class="feels">{{ c.feels }}</p>
                  <p v-if="c.id === subscription" class="is-yours">Your sponsor</p>
                  <button
                    v-else
                    type="button"
                    class="o8-pill main wide choose"
                    @mouseenter="hover('perk', 'choose' + c.id)"
                    @click="register(c)"
                  >
                    <i class="g-wash" aria-hidden="true" />
                    {{ corp ? `Switch to ${c.name}` : `Choose ${c.name}` }}
                  </button>
                  <dl class="offer" :style="{ fontFamily: c.font }">
                    <template v-for="[k, v] in offerOf(c)" :key="k">
                      <dt>{{ k }}</dt>
                      <dd>{{ v }}</dd>
                    </template>
                  </dl>
                  <p class="sample">
                    <span class="ms-cap">Your terminal will say</span>
                    <span :style="{ fontFamily: c.font }">{{ c.greeting }}</span>
                  </p>
                </article>
              </div>
              <p class="note">
                Your sponsor runs this unit, your job board, the curfew, the TV and this console’s look. Minerva works
                the same for everyone.
              </p>
              <dl class="terms ms-card">
                <dt>Here, on Earth</dt>
                <dd>Free. Your curfew warnings, ads, job board and this console’s look change with it.</dd>
                <dt>Later, as a pilot</dt>
                <dd>
                  A fee, and maybe a wait before some benefits start. Your ports’ taxes, and the law over what you own,
                  move with you.
                </dd>
                <dt>Never</dt>
                <dd>Minerva: her face, her records and how she speaks to you.</dd>
              </dl>
            </template>
          </template>

          <!-- ======== Account ======== -->
          <template v-else-if="view === 'Account'">
            <p v-if="corp" class="greeting" :style="{ color: corp.color, fontFamily: corp.font }">
              {{ corp.greeting }}
            </p>
            <div class="cards two">
              <div class="ms-card stat">
                <p class="ms-cap">Balance</p>
                <p class="figure owed">{{ money(BALANCE) }}</p>
                <p class="ms-hint">Owed. The stipend comes in 6 days.</p>
              </div>
              <div class="ms-card stat">
                <p class="ms-cap">This cycle</p>
                <table class="cycle">
                  <tr v-for="[what, amount] in CYCLE" :key="what">
                    <td>{{ what }}</td>
                    <td>{{ amount }}</td>
                  </tr>
                </table>
              </div>
              <div class="ms-card stat">
                <p class="ms-cap">Entertainment credits</p>
                <p class="mid">{{ ENTERTAINMENT_CREDITS }}</p>
                <p class="ms-hint">Earned by working.</p>
              </div>
              <div class="ms-card stat">
                <p class="ms-cap">Sponsor</p>
                <p class="mid" :style="{ fontFamily: corp?.font }">{{ corp ? corp.name : 'None' }}</p>
                <p class="ms-hint">
                  {{ corp ? 'Status: sponsored. Not a citizen.' : 'Utilities on a 24-hour grace.' }}
                </p>
              </div>
            </div>
          </template>

          <!-- ======== Health ======== -->
          <template v-else-if="view === 'Health'">
            <div class="ms-card stat">
              <p class="ms-cap">Health score</p>
              <p class="figure owed">{{ health }} <span class="of">/ 100</span></p>
              <div
                class="meter"
                role="meter"
                :aria-valuenow="health"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-label="Health score"
                @mouseenter="hover('twitch', 'meter')"
              >
                <span :style="{ width: health + '%' }"></span>
              </div>
              <p class="ms-hint">Vape −{{ hits }} today · Sleep −2 · Air quality −1</p>
            </div>
          </template>

          <!-- ======== Mail: your sponsor's welcome on top, once you have one ======== -->
          <template v-else-if="view === 'Mail'">
            <div class="mail">
              <ul class="mail-list">
                <li v-for="m in mail" :key="m.subject">
                  <button
                    type="button"
                    class="row"
                    :class="{ open: m === letter, welcome: m.welcome }"
                    @click="openMail = m.subject"
                  >
                    <span class="from">{{ m.from }}</span>
                    <span class="subject">{{ m.subject }}</span>
                    <span v-if="m.tag" class="tag" :class="{ overdue: m.tag === 'Overdue', fresh: m.welcome }">
                      {{ m.tag }}
                    </span>
                  </button>
                </li>
              </ul>
              <article
                :key="letter.subject"
                class="letter ms-card g-pop"
                :class="{ welcome: letter.welcome }"
                :style="{ fontFamily: corp?.font, '--c': corp?.color }"
              >
                <!-- eslint-disable vue/no-v-html -- the game's own SVG art (libs/intro-art.js), not user content -->
                <span v-if="letter.welcome" class="letter-logo" aria-hidden="true" v-html="logo(corp.key, 44)"></span>
                <!-- eslint-enable vue/no-v-html -->
                <p class="ms-cap">{{ letter.from }}</p>
                <p v-if="pilotName" class="ms-cap letter-to">To {{ pilotName }} · Unit {{ UNIT }}</p>
                <h3>{{ letter.subject }}</h3>
                <p v-for="line in letter.body" :key="line">{{ line }}</p>
                <button
                  v-if="letter.action"
                  type="button"
                  class="o8-pill main ms-main letter-action"
                  @click="go(letter.action)"
                >
                  <i class="g-sheen" aria-hidden="true" />Open the job database
                </button>
              </article>
            </div>
          </template>

          <!-- ======== anything that comes from a sponsor, before you have one ======== -->
          <div v-else-if="needsSponsor" class="empty ms-card">
            <p class="ms-cap">{{ tabLabel(current) }}</p>
            <h2>Choose a sponsor first</h2>
            <p>
              {{
                view === 'Jobs'
                  ? 'The job board belongs to your corporate sponsor. An unsponsored unit has no listings.'
                  : 'These files belong to your corporate sponsor. An unsponsored unit has none.'
              }}
            </p>
            <button type="button" class="o8-pill main ms-main" @click="go('Sponsor')">
              <i class="g-sheen" aria-hidden="true" />Compare the sponsors
            </button>
          </div>

          <!-- ======== your sponsor's database: its name and voice are theirs (intro-database.vue) ======== -->
          <intro-database v-else-if="view === 'Database'" :corp="corp" @page="openDbPage" />

          <!-- Music: the apartment's radio, at its own volume (08audio.js) -->
          <template v-else-if="view === 'Music'">
            <h2>Music</h2>
            <div class="radio" role="radiogroup" aria-label="What the radio plays">
              <button
                v-for="t in RADIO_TRACKS"
                :key="t.key"
                type="button"
                role="radio"
                class="o8-pill track"
                :class="{ on: radio.track === t.key }"
                :aria-checked="radio.track === t.key ? 'true' : 'false'"
                @click="tune(t.key)"
              >
                <span class="o8-well" :class="{ playing: radio.track === t.key }" aria-hidden="true">
                  <svg viewBox="-12 -12 24 24"><path :d="radio.track === t.key ? BARS : NOTE" /></svg>
                </span>
                <span class="track-words">
                  <span class="track-title">{{ t.title }}</span>
                  <span class="track-by">{{ t.composer }}</span>
                </span>
                <span v-if="radio.track === t.key" class="now">Playing</span>
              </button>
              <button
                type="button"
                role="radio"
                class="o8-pill track"
                :class="{ on: radio.track === 'off' }"
                :aria-checked="radio.track === 'off' ? 'true' : 'false'"
                @click="tune('off')"
              >
                <span class="o8-well" aria-hidden="true">
                  <svg viewBox="-12 -12 24 24"><path d="M-7 -7 L7 7 M7 -7 L-7 7" /></svg>
                </span>
                <span class="track-words"><span class="track-title">Off</span></span>
              </button>
            </div>
            <div class="volume">
              <label for="intro-radio-volume" class="ms-hint">Volume</label>
              <div class="volume-row">
                <button type="button" class="o8-pill step" aria-label="Quieter" @click="setVolume(radio.volume - 0.1)">
                  −
                </button>
                <input
                  id="intro-radio-volume"
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  :value="Math.round(radio.volume * 100)"
                  :style="{ '--fill': Math.round(radio.volume * 100) + '%' }"
                  @input="setVolume($event.target.value / 100)"
                />
                <button type="button" class="o8-pill step" aria-label="Louder" @click="setVolume(radio.volume + 0.1)">
                  +
                </button>
                <output for="intro-radio-volume" class="volume-value">{{ Math.round(radio.volume * 100) }}%</output>
              </div>
              <p class="ms-hint">
                The radio has its own volume: the music level in Settings doesn’t change it. The tracks play in turn.
              </p>
            </div>
          </template>

          <!-- ======== Jobs: the board and the opening ======== -->
          <template v-else-if="view === 'Jobs' && jobStep !== 'car'">
            <div class="jobs">
              <ul class="board" aria-label="Job board">
                <li>
                  <button
                    type="button"
                    class="row yours"
                    :class="{ open: jobStep === 'job' }"
                    @click="$emit('job-step', 'job')"
                  >
                    <span class="from">Pilot · Orbiter 8 program</span>
                    <span class="eligible">You’re eligible</span>
                  </button>
                </li>
                <li v-for="job in OTHER_JOBS" :key="job" class="row other" @mouseenter="hover('sideEye', job)">
                  <span class="from">{{ job }}</span>
                  <span class="subject">Requires citizenship</span>
                </li>
              </ul>
              <article v-if="jobStep === 'job'" class="opening ms-card g-pop">
                <div class="ship-outline" aria-hidden="true">
                  <svg viewBox="-6.5 -6.5 13 13"><ship /></svg>
                </div>
                <p class="ms-cap">{{ corp.name }} Shipping · one opening · starts tonight</p>
                <h2>Pilot, Orbiter 8 program</h2>
                <p class="pitch">A new life, out there. We’ll be honest about what it takes.</p>
                <dl class="terms">
                  <template v-for="[k, v] in terms" :key="k">
                    <dt>{{ k }}</dt>
                    <dd>{{ v }}</dd>
                  </template>
                </dl>
                <div class="actions">
                  <button
                    ref="accept"
                    type="button"
                    class="o8-pill main big ms-main"
                    @mouseenter="hover('perk', 'accept')"
                    @click="accept"
                  >
                    <i class="g-sheen" aria-hidden="true" />Accept the job
                  </button>
                  <button
                    type="button"
                    class="o8-pill quiet"
                    @mouseenter="hover('slowBlink', 'not yet')"
                    @click="$emit('job-step', 'board')"
                  >
                    Not yet
                  </button>
                </div>
                <p class="ms-hint">Accepting is the only way out (or back to the title).</p>
              </article>
              <p v-else class="ms-hint pick">One opening you qualify for. Open it to read the terms.</p>
            </div>
          </template>

          <!-- ======== Jobs: accepted. The car's countdown (the story runs the clock) ======== -->
          <template v-else-if="view === 'Jobs'">
            <div class="car" :class="carState">
              <p class="ms-cap">Pickup · Pilot, Orbiter 8 program · {{ corp.name }} Shipping</p>
              <h2 aria-live="assertive">
                {{ arrived ? 'Your transportation has arrived.' : 'A car has been dispatched to pick you up.' }}
              </h2>
              <div class="clock-row">
                <p class="ready">{{ arrived ? 'The door is open' : 'Be ready in' }}</p>
                <p :key="soon ? countdown : 'far'" class="clock" role="timer">{{ clock }}</p>
              </div>
              <div class="pickup">
                <div class="map" aria-hidden="true">
                  <span class="route"></span>
                  <span class="car-dot"></span>
                  <span class="home">Block 7</span>
                </div>
                <div class="ms-card waiting">
                  <p class="ms-cap">While you wait</p>
                  <p>Nothing to pack. They take the body as it is.</p>
                  <p>Your debts and your name go with you.</p>
                  <p>The car drives itself. Minerva opens the door when it arrives; curfew doesn’t apply to it.</p>
                </div>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>
  </section>
</template>

<script>
import '@/components/hud/glass.css'
import './minerva-screens.css'
import MinervaFace from '@/components/minerva/minerva-face.vue'
import Ship from '@/components/star-map/sprites/ship.svg.vue'
import IntroDatabase from './intro-database.vue'
import { corpDatabase } from '@/libs/corp-database'
import {
  BALANCE,
  CYCLE,
  ENTERTAINMENT_CREDITS,
  MAIL,
  OTHER_JOBS,
  REGISTRATION_DONE,
  REGISTRATION_STEPS,
  REGISTRATION_STEP_MS,
  SAY,
  UNIT,
  corporation,
  jobTerms,
  welcomeMail
} from '@/libs/intro'
import { RADIO_TRACKS } from '@/libs/08audio'
import { corpLogo } from '@/libs/intro-art'

/**
 * The tabs, in order (keys 1–7 pick them). `glyph`: its picture, in its well (24 units, centered);
 * `needsSponsor`: it's your sponsor's, so before you have one it only says to choose; `face`: the one-off
 * Minerva plays as it opens, a beat after she turns to it (components/minerva/minerva-poses.js).
 */
const TABS = [
  {
    key: 'Sponsor',
    glyph: 'M0 -9 L8 -5 V1 C8 5 4 8 0 9.5 C-4 8 -8 5 -8 1 V-5z M-3.5 0 L-1 2.5 L4 -3',
    face: 'blinkOne'
  },
  {
    key: 'Account',
    glyph:
      'M-8 -5 h16 a2 2 0 0 1 2 2 v8 a2 2 0 0 1 -2 2 h-16 a2 2 0 0 1 -2 -2 v-8 a2 2 0 0 1 2 -2z M-10 -1 h20 M-6 4 h5',
    face: 'sideEye'
  },
  {
    key: 'Health',
    glyph: 'M0 8 C-9 2 -10 -3 -7 -6 C-4 -9 -1 -7 0 -4 C1 -7 4 -9 7 -6 C10 -3 9 2 0 8z',
    face: 'slowBlink'
  },
  { key: 'Mail', glyph: 'M-9 -6 h18 v12 h-18z M-9 -6 L0 2 L9 -6' },
  { key: 'Jobs', glyph: 'M-9 -3 h18 v10 h-18z M-4 -3 v-3 h8 v3 M-9 2 h18', needsSponsor: true },
  {
    key: 'Database',
    glyph: 'M-8 -6 a8 3 0 1 0 16 0 a8 3 0 1 0 -16 0 v12 a8 3 0 0 0 16 0 v-12 M-8 0 a8 3 0 0 0 16 0',
    needsSponsor: true,
    face: 'ruffle'
  },
  {
    key: 'Music',
    glyph: 'M-3 6 a3 3 0 1 1 -6 0 a3 3 0 1 1 6 0 M-3 6 V-8 L8 -10 V4 M8 4 a3 3 0 1 1 -6 0 a3 3 0 1 1 6 0'
  }
]
/** Older names for the Sponsor tab (the first boot, and switching). */
const TAB_ALIASES = { boot: 'Sponsor', corp: 'Sponsor' }
/** A track's picture: a note, or bars when it's the one playing. */
const NOTE = 'M2 5 a3 3 0 1 1 -6 0 a3 3 0 1 1 6 0 M2 5 V-8 l5 2'
const BARS = 'M-6 7 V1 M-2 7 V-6 M2 7 V-2 M6 7 V-8'

// Her reactions (Koda, 2026-11-24: showcase her expressions here; 2026-12-23: use them a lot), as one-offs
// and states of components/minerva/minerva-poses.js. A tab's is in TABS; a letter's is in MAIL (libs/intro.js).
/** The database's pages: a one-off as one opens; on the classified ship page she stays skeptical. */
const DB_FACE = { orbiter8: 'noted', how: 'perk', ship: 'sideEye', history: 'slowBlink' }
const DB_STATE = { ship: 'skeptical' }
/** The radio: how she takes to each track (a one-off as it starts, then a state while the Music page is open). */
const TRACK_FACE = { murmurings: 'ruffle', funkytunz: 'tuftFlick', carrier: 'slowBlink', off: 'nod' }
const TRACK_STATE = { murmurings: 'grooving', funkytunz: 'grooving', carrier: 'swaying' }
/** Pointing at things: at most one reaction this often (ms), and not twice in a row for the same thing. */
const HOVER_GAP_MS = 2500
/** She talks for as long as a line takes to say, then settles into how she feels about it. */
const TALK_MS_PER_LETTER = 45
const TALK_MS_MAX = 6000
/** "Registration complete" stays this long before the switch. */
const REGISTERED_HOLD_MS = 1100
/** The car's last seconds: the clock goes big. */
const SOON_S = 3

export default {
  name: 'IntroConsole',
  components: { MinervaFace, Ship, IntroDatabase },
  props: {
    /** 'Sponsor' | 'Account' | 'Health' | 'Mail' | 'Jobs' | 'Database' | 'Music' ('boot' and 'corp' mean Sponsor) */
    tab: { type: String, required: true },
    /** In Jobs: 'board' | 'job' | 'car' */
    jobStep: { type: String, default: 'board' },
    /** Your sponsor (libs/intro corporation()), or null before you've chosen */
    corp: { type: Object, default: null },
    corpNames: { type: Array, default: () => [] },
    subscription: { type: Number, default: null },
    health: { type: Number, required: true },
    hits: { type: Number, required: true },
    pilotName: { type: String, default: '' },
    /** The car's seconds left, or null: the story runs the clock (and the blink that jumps it to 3) */
    countdown: { type: Number, default: null },
    /** The first open, as the lights come on: she assembles, and asks for a sponsor within 24 hours */
    powerFresh: { type: Boolean, default: false }
  },
  /**
   * tab(name), job-step(step): ask the story to show it. subscribe(id): the registration's progress has
   * finished (it's followed by tab('Mail'): the welcome). accept: the job. close.
   */
  emits: ['tab', 'job-step', 'subscribe', 'accept', 'close'],
  data() {
    return {
      TABS,
      RADIO_TRACKS,
      NOTE,
      BARS,
      SAY,
      UNIT,
      REGISTRATION_STEPS,
      REGISTRATION_DONE,
      ENTERTAINMENT_CREDITS,
      // the apartment's radio (08audio.js): reactive, so the playing track is marked as it changes
      radio: this.o8audio?.radio ?? { track: 'off', volume: 0.5 },
      BALANCE,
      CYCLE,
      OTHER_JOBS,
      /** the letter open, by its subject (null: the one on top) */
      openMail: null,
      dbPage: 'orbiter8',
      /** a registration with a sponsor under way: { corp, step, done } */
      reg: null,
      regMs: REGISTRATION_STEPS.length * REGISTRATION_STEP_MS,
      /** she's saying her line (then she settles) */
      speaking: true,
      faceSize: 210
    }
  },
  computed: {
    /** The tab shown. */
    view() {
      const name = TAB_ALIASES[this.tab] ?? this.tab
      return TABS.some((t) => t.key === name) ? name : 'Sponsor'
    },
    current() {
      return TABS.find((t) => t.key === this.view)
    },
    corps() {
      return [1, 2, 3].map((id) => corporation(id, this.corpNames))
    },
    needsSponsor() {
      return Boolean(this.current.needsSponsor) && !this.corp
    },
    /** The job accepted (the car on its way), or a registration running: nowhere else to go. */
    locked() {
      return Boolean(this.reg) || (this.view === 'Jobs' && this.jobStep === 'car')
    },
    bandText() {
      // (your name first: she knows you, Koda 2026-12-23)
      const you = this.pilotName ? `${this.pilotName} · ` : ''
      if (!this.corp) return `${you}Housing unit ${UNIT} · unsponsored`
      return `${you}${this.corp.name} sponsored housing · Unit ${UNIT}`
    },
    /** The unit's mail: your sponsor's welcome first. */
    mail() {
      return this.corp ? [welcomeMail(this.corp), ...MAIL] : MAIL
    },
    letter() {
      // before a sponsor, the rejection is the one open (as it always was)
      return this.mail.find((m) => m.subject === this.openMail) ?? (this.corp ? this.mail[0] : MAIL[2])
    },
    terms() {
      return jobTerms(this.corp?.name ?? 'your corporation')
    },
    arrived() {
      return this.countdown !== null && this.countdown <= 0
    },
    soon() {
      return this.countdown !== null && this.countdown <= SOON_S
    },
    carState() {
      return this.arrived ? 'here' : this.soon ? 'near' : 'far'
    },
    clock() {
      if (this.countdown === null) return '––:––'
      const s = Math.max(0, Math.ceil(this.countdown))
      if (this.soon) return String(s)
      return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
    },
    /** How she feels about what's on screen, and what she says about it. */
    face() {
      switch (this.view) {
        case 'Sponsor':
          if (this.reg?.done) return { state: 'idle', say: SAY.registered(this.reg.corp.name) }
          if (this.reg) return { state: 'thinking', say: SAY.registering, quiet: true }
          if (this.corp) return { state: 'idle', say: SAY.switching }
          return { state: 'waiting', say: this.powerFresh ? SAY.powerOn : SAY.sponsorless }
        case 'Account':
          return { state: 'skeptical', say: SAY.account }
        case 'Health':
          return { state: 'skeptical', say: SAY.health(this.health) }
        case 'Mail':
          return { state: 'listening', say: this.corp ? SAY.welcome : SAY.mail }
        case 'Music':
          return { state: TRACK_STATE[this.radio.track] ?? 'idle', say: SAY.music, quiet: this.radio.track !== 'off' }
      }
      if (this.needsSponsor) return { state: 'skeptical', say: SAY.needsSponsor }
      if (this.view === 'Database') return { state: DB_STATE[this.dbPage] ?? 'idle', say: SAY.database }
      if (this.jobStep === 'car') {
        if (this.arrived) return { state: 'alert', say: SAY.carArrived, quiet: true }
        if (this.soon) return { state: 'surprised', say: SAY.carSoon, quiet: true }
        return { state: 'waiting', say: SAY.car }
      }
      return { state: 'listening', say: SAY.jobs }
    },
    /** Talking while she says it, unless the moment has a look of its own. */
    faceState() {
      return this.speaking && !this.face.quiet ? 'talking' : this.face.state
    }
  },
  watch: {
    view(name) {
      this.focusFirst()
      this.$refs.content?.scrollTo?.({ top: 0 })
      if (name !== 'Database') this.dbPage = 'orbiter8'
      this.reactSoon(this.needsSponsor ? 'no' : this.current.face)
    },
    'face.say': {
      immediate: true,
      handler(say) {
        clearTimeout(this.talkTimer)
        this.speaking = true
        this.talkTimer = setTimeout(
          () => (this.speaking = false),
          Math.min(TALK_MS_MAX, 600 + say.length * TALK_MS_PER_LETTER)
        )
      }
    },
    jobStep(step) {
      this.focusFirst()
      if (step === 'job') this.reactSoon('perk')
      if (step === 'car') this.reactSoon('noted')
    },
    letter(m, old) {
      if (m.subject !== old?.subject) this.react(m.face)
    },
    'corp.key'() {
      // a new sponsor: its welcome is the letter on top
      this.openMail = null
    },
    'radio.track'(track) {
      if (this.view === 'Music') this.reactSoon(TRACK_FACE[track])
    },
    soon(soon) {
      if (soon) this.react('startle')
    },
    arrived(arrived) {
      if (arrived) this.react('nod')
    }
  },
  mounted() {
    this.fit = () => (this.faceSize = window.innerWidth < 760 ? 96 : window.innerHeight < 760 ? 160 : 210)
    this.fit()
    window.addEventListener('resize', this.fit)
    this.onKey = (event) => {
      // 1–7 pick the tabs
      if (this.locked || event.target.tagName === 'INPUT' || event.ctrlKey || event.metaKey || event.altKey) return
      const picked = TABS[Number(event.key) - 1]
      if (picked) this.go(picked.key)
    }
    window.addEventListener('keydown', this.onKey)
    this.focusFirst()
  },
  beforeUnmount() {
    clearTimeout(this.reactTimer)
    clearTimeout(this.talkTimer)
    clearTimeout(this.regTimer)
    window.removeEventListener('resize', this.fit)
    window.removeEventListener('keydown', this.onKey)
  },
  methods: {
    /** Plays one of her one-offs (none if `name` is empty, or she's apart, or it's skipped for reduced motion). */
    react(name) {
      if (name) this.$refs.face?.play(name)
    },
    /** The same, a beat later: after she's turned to what just opened. */
    reactSoon(name) {
      clearTimeout(this.reactTimer)
      if (name) this.reactTimer = setTimeout(() => this.react(name), 350)
    },
    /** A page of the database opened. */
    openDbPage(page) {
      this.dbPage = page
      this.react(DB_FACE[page])
    },
    /** Pointing at something: a reaction, now and then. */
    hover(name, what) {
      const now = performance.now()
      if (what === this.lastHover || now - (this.lastHoverAt ?? -Infinity) < HOVER_GAP_MS) return
      this.lastHover = what
      this.lastHoverAt = now
      this.react(name)
    },
    /** A tab's name: the database goes by your sponsor's name for it. */
    tabLabel(t) {
      return t.key === 'Database' && this.corp ? corpDatabase(this.corp.key).name : t.key
    },
    /** What a sponsor offers, row by row: its own lines, then its files' name. */
    offerOf(c) {
      const db = corpDatabase(c.key)
      return [...c.offer, ['Files', `${db.name}. ${db.motto}`]]
    },
    logo(key, size) {
      return `<svg viewBox="${-size / 2 - 2} ${-size / 2 - 2} ${size + 4} ${size + 4}" width="${size + 4}" height="${size + 4}">${corpLogo(key, 0, 0, size)}</svg>`
    },
    money(n) {
      return (n < 0 ? '−' : '') + Math.abs(n) + '¢'
    },
    go(name) {
      if (this.locked || name === this.view) return
      this.o8audio?.playEffect('click')
      this.$emit('tab', name)
    },
    close() {
      if (!this.reg) this.$emit('close')
    },
    focusFirst() {
      this.$nextTick(() => {
        if (this.jobStep === 'job' && this.view === 'Jobs') this.$refs.accept?.focus()
        else this.$el.querySelector?.('.tabs .on')?.focus()
      })
    },
    /**
     * Choosing or switching a sponsor. Not a transaction yet, so the wait is made up (at least 4 s:
     * REGISTRATION_STEPS, one every REGISTRATION_STEP_MS), then `subscribe`, and the welcome in Mail.
     * When it becomes a transaction, this is where it's sent, and its states take the steps' place.
     */
    register(c) {
      if (this.reg) return
      this.o8audio?.playEffect('click')
      this.react('nod')
      this.reg = { corp: c, step: 0, done: false }
      this.$refs.content?.scrollTo?.({ top: 0 })
      const next = () => {
        this.reg.step++
        if (this.reg.step < REGISTRATION_STEPS.length) {
          this.react('flash')
          this.regTimer = setTimeout(next, REGISTRATION_STEP_MS)
          return
        }
        this.reg.done = true
        this.react('noted')
        this.regTimer = setTimeout(() => {
          const id = this.reg.corp.id
          this.reg = null
          this.$emit('subscribe', id)
          this.$emit('tab', 'Mail')
        }, REGISTERED_HOLD_MS)
      }
      this.regTimer = setTimeout(next, REGISTRATION_STEP_MS)
    },
    accept() {
      this.o8audio?.playEffect('click')
      this.$emit('accept')
    },
    /** The radio: a track from its start, or off. */
    tune(key) {
      this.o8audio?.playEffect('click')
      this.o8audio?.tuneRadio(key)
    },
    setVolume(volume) {
      // all the way up: she winces
      if (volume >= 1 && this.radio.volume < 1) this.react('wince')
      this.o8audio?.setRadioVolume(volume)
    }
  }
}
</script>

<style scoped>
.intro-console {
  --c: #b9a0ff;
  --r: 20px;
  --k: 28px;
  position: absolute;
  inset: 4.2em 3.5em 2.2em;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr);
  z-index: 6;
  color: #f1eefa;
  text-align: left;
  /* the frame's own light (glass.css .g-fr), and the room dimmed behind it */
  box-shadow:
    0 0 0 1px #08061499,
    0 0 22px color-mix(in srgb, var(--c) 42%, transparent),
    inset 0 0 0 1px #0a071880,
    inset 0 0 26px color-mix(in srgb, var(--c) 14%, transparent),
    0 0 0 100vmax #030306b8;
}
/* your sponsor's band: its color is the line under it, lit */
.band {
  display: flex;
  align-items: center;
  gap: 0.7em;
  padding: 0.5em 0.7em 0.5em 1.1em;
  border-radius: 18px 18px 0 0;
  border-bottom: 2px solid var(--corp);
  box-shadow: 0 6px 16px -8px var(--corp);
  background: #120d24;
  color: #bdb5d4;
  font-size: 0.95em;
  transition: background 0.6s;
}
.band-text {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.logo {
  display: flex;
}
/* pink: it needs you */
.grace {
  flex: none;
  padding: 0.2em 0.8em;
  border: 1.5px solid #e1177c;
  border-radius: 999px;
  color: #ff6fb0;
  font-size: 0.85em;
  font-weight: 600;
}
.close {
  font-size: 1.05em;
}
.body {
  display: grid;
  grid-template-columns: 19em minmax(0, 1fr);
  min-height: 0;
}

/* ---- her side */
.minerva {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  min-height: 0;
  padding: 1.3em 1.4em 1.2em;
  border-right: 1px solid #3f3566;
  border-radius: 0 0 0 18px;
  background: linear-gradient(180deg, #0d0920cc, #0a0717cc);
}
.face {
  align-self: center;
}
.name {
  margin: 0.3em 0 0;
  text-align: center;
  font-size: 0.72em;
  font-weight: 700;
  letter-spacing: 0.35em;
  color: #9088aa;
}
.say {
  margin: 0.9em 0 1em;
  font-size: 1.15em;
  line-height: 1.4;
  animation: say-in 0.35s ease-out both;
}
@keyframes say-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
}
/* your sponsor's plate, in the corner */
.plate {
  margin-top: auto;
  display: flex;
  align-items: center;
  gap: 0.8em;
  padding: 0.55em 0.9em 0.55em 0.6em;
  border: 1px solid #3f3566;
  border-radius: 999px;
  background: linear-gradient(180deg, #100b22, #0b0819);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.plate:hover:not(:disabled) {
  border-color: #b9a0ff;
}
.plate:disabled {
  cursor: default;
}
.plate.none {
  border-color: #e1177c;
}
.plate.none .ms-cap {
  color: #ff6fb0;
}
.plate-logo {
  width: 44px;
  height: 44px;
}
.plate-logo :deep(svg) {
  width: 26px;
  height: 26px;
}
.plate-logo.blank {
  --c: #e1177c;
  color: #ff6fb0;
  font-weight: 700;
}
.plate-words {
  display: grid;
  min-width: 0;
}
.plate-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 1.05em;
}

/* ---- the tabs, and what's open */
.pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
.tabs {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5em;
  padding: 0.8em 1.6em 0.8em;
  border-bottom: 1px solid #3f356688;
}
.tab {
  justify-content: flex-start;
  min-height: 2.6em;
  padding: 0 1em 0 0.3em;
  font-size: 0.95em;
}
.tab.on {
  box-shadow: 0 0 12px #b9a0ff55;
}
.badge {
  min-width: 1.5em;
  height: 1.5em;
  border-radius: 999px;
  background: #e1177c;
  color: #fff;
  font-size: 0.7em;
  font-weight: 700;
  display: grid;
  place-items: center;
}
.content {
  flex: 1;
  min-height: 0;
  padding: 1.3em 1.6em 1.8em;
  overflow-y: auto;
  display: grid;
  align-content: start;
  gap: 1em;
  scrollbar-color: #4a3d7a transparent;
}
h2 {
  margin: 0;
  font-weight: 500;
  font-size: 1.6em;
}
h3 {
  margin: 0;
  font-weight: 600;
}
.note {
  margin: 0;
  color: #bdb5d4;
}

/* ---- Sponsor: the three side by side */
.grace-note {
  margin: 0;
  padding: 0.6em 1em;
  border: 1.5px solid #e1177c;
  border-radius: 12px;
  background: #e1177c14;
  color: #f1eefa;
}
.grace-note b {
  color: #ff6fb0;
}
.corps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 1.1em;
  padding: 3px;
}
/* each is seven rows (its name, its advert, what it's like, how it feels, the button, what it offers, how
   it sounds), and the rows line up across the three */
.corp {
  grid-row: span 7;
  display: grid;
  grid-template-rows: subgrid;
  row-gap: 0.7em;
  align-items: start;
  padding: 1.1em 1.1em 1.1em;
}
.corp .advert {
  align-self: stretch;
  align-content: start;
}
.corp.on {
  border-color: #ffffff;
}
.corp-head {
  display: flex;
  align-items: center;
  gap: 0.8em;
}
.corp-logo {
  display: flex;
  flex: none;
}
.corp h3 {
  font-size: 1.45em;
  line-height: 1.1;
}
.kind {
  margin: 0.15em 0 0;
  font-size: 0.8em;
  color: #9088aa;
}
/* its advert: a small poster in its color and its typeface */
.advert {
  display: grid;
  gap: 0.35em;
  padding: 0.9em 1em 1em;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--c) 40%, transparent);
  background: linear-gradient(135deg, color-mix(in srgb, var(--c) 34%, #0b0819), #0b0819 78%);
}
.advert p {
  margin: 0;
}
.advert-head {
  font-size: 1.4em;
  font-weight: 700;
  line-height: 1.15;
  color: #ffffff;
}
.advert-line {
  color: #d8d4e4;
  font-size: 0.95em;
  line-height: 1.35;
}
.advert-sign {
  margin-top: 0.3em;
  color: var(--c);
  font-size: 0.85em;
  font-weight: 600;
}
.character {
  margin: 0;
  color: #bdb5d4;
}
.feels {
  margin: 0;
  font-style: italic;
}
.offer {
  margin: 0;
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 0.35em 0.9em;
  font-size: 0.9em;
}
.offer dt {
  color: #9088aa;
  font-family: 'Ubuntu', system-ui, sans-serif;
}
.offer dd {
  margin: 0;
  color: #d8d4e4;
}
.sample {
  margin: 0;
  display: grid;
  gap: 0.15em;
}
.choose,
.is-yours {
  margin: 0.2em 0 0.4em;
}
.choose {
  overflow: hidden;
  white-space: normal;
  font-size: 1.05em;
}
/* yours: yellow */
.is-yours {
  align-self: stretch;
  min-height: 2.6em;
  display: grid;
  place-items: center;
  border: 1.5px solid #ccff00;
  border-radius: 999px;
  color: #ebff99;
  font-weight: 700;
}
.terms {
  margin: 0;
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 0.6em 1.4em;
}
.terms dt {
  color: #9088aa;
  font-weight: 600;
}
.terms dd {
  margin: 0;
}

/* registering with a sponsor */
.registration {
  justify-self: center;
  width: min(30em, 100%);
  display: grid;
  justify-items: center;
  gap: 0.8em;
  padding-top: 1.5em;
  text-align: center;
}
.reg-logo {
  width: 92px;
  height: 92px;
}
.reg-bar {
  width: 100%;
}
.reg-bar > span {
  width: 100%;
  transform-origin: 0 50%;
  animation: reg-fill linear both;
}
.reg-bar > span.full {
  background: linear-gradient(90deg, #b9a0ff, #ffffff);
}
@keyframes reg-fill {
  from {
    transform: scaleX(0);
  }
}
.reg-steps {
  list-style: none;
  margin: 0.4em 0 0;
  padding: 0;
  display: grid;
  gap: 0.45em;
  justify-self: stretch;
  text-align: left;
  color: #6f678a;
}
.reg-steps li {
  display: flex;
  align-items: center;
  gap: 0.7em;
  transition: color 0.3s;
}
.reg-steps li::before {
  content: '';
  flex: none;
  width: 12px;
  height: 12px;
  box-sizing: border-box;
  border: 2px solid currentColor;
  border-radius: 50%;
}
.reg-steps .doing {
  color: #f1eefa;
}
.reg-steps .doing::before {
  border-color: #b9a0ff;
  border-top-color: transparent;
  animation: reg-spin 0.8s linear infinite;
}
.reg-steps .done {
  color: #c3b3da;
}
.reg-steps .done::before {
  background: #c3b3da;
  box-shadow: 0 0 8px #b9a0ffaa;
}
.reg-steps .last.done {
  color: #ffffff;
  font-weight: 700;
}
@keyframes reg-spin {
  to {
    transform: rotate(360deg);
  }
}
.wallet-line {
  margin-top: 0.6em;
}

/* ---- account and health */
.greeting {
  margin: 0;
}
.cards.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1em;
}
.stat {
  display: grid;
  gap: 0.4em;
  align-content: start;
}
.figure {
  margin: 0;
  font-size: 3.6em;
  font-weight: 500;
  line-height: 1.1;
}
.mid {
  margin: 0;
  font-size: 1.8em;
  font-weight: 500;
}
.owed {
  color: #ff6fb0;
  text-shadow: 0 0 14px #e1177c66;
}
.of {
  font-size: 0.35em;
  color: #9088aa;
  text-shadow: none;
}
.cycle {
  border-collapse: collapse;
}
.cycle td {
  padding: 0.2em 0;
}
.cycle td:last-child {
  text-align: right;
  font-family: 'Ubuntu Mono', monospace;
}
.meter {
  height: 14px;
  border-radius: 7px;
  border: 1px solid #3f3566;
  background: #0b0819;
  overflow: hidden;
}
.meter span {
  display: block;
  height: 100%;
  background: #e1177c;
  box-shadow: 0 0 10px #e1177c;
}

/* ---- mail, and the job board: rows */
.mail {
  display: grid;
  grid-template-columns: minmax(16em, 22em) 1fr;
  gap: 1.2em;
  align-items: start;
}
.mail-list,
.board {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.5em;
}
.row {
  width: 100%;
  min-width: 0;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.2em 0.6em;
  text-align: left;
  font: inherit;
  color: #efe7ff;
  background: linear-gradient(180deg, #2e2354 0%, #211839 100%);
  border: 1.5px solid #4a3d7a;
  border-radius: 14px;
  padding: 0.65em 0.9em;
  box-sizing: border-box;
}
button.row {
  cursor: pointer;
}
button.row:hover,
.row.open {
  background: linear-gradient(180deg, #3a2c69 0%, #2a1f4c 100%);
  border-color: #b9a0ff;
}
.row.open {
  box-shadow: 0 0 12px #b9a0ff55;
}
button.row:focus-visible {
  outline: 2.5px solid var(--o8-brand-300, #b9a0ff);
  outline-offset: 3px;
}
.from {
  font-weight: 600;
}
.subject {
  grid-column: 1;
  color: #bdb5d4;
  font-size: 0.92em;
}
.tag {
  grid-column: 2;
  grid-row: 1 / span 2;
  align-self: center;
  font-size: 0.78em;
  font-weight: 600;
  border: 1.5px solid #9088aa;
  color: #bdb5d4;
  border-radius: 999px;
  padding: 0.15em 0.7em;
}
.tag.overdue {
  border-color: #e1177c;
  color: #ff6fb0;
}
/* your sponsor's welcome: good for you, so yellow */
.tag.fresh {
  border-color: #ccff00;
  color: #ebff99;
}
.letter {
  position: relative;
  padding: 1.3em 1.5em 1.4em;
}
.letter .letter-to {
  margin: 0.15em 0 0.5em;
  opacity: 0.75;
}
.letter h3 {
  margin-top: 0.3em;
  font-size: 1.25em;
}
.letter p:not(.ms-cap) {
  color: #d0c9e4;
  line-height: 1.5;
}
.letter.welcome {
  border-color: color-mix(in srgb, var(--c) 60%, transparent);
  border-top: 3px solid var(--c);
}
.letter-logo {
  position: absolute;
  top: 1em;
  right: 1.1em;
  opacity: 0.9;
}
.letter.welcome h3,
.letter.welcome .ms-cap {
  padding-right: 4em;
}
.letter-action {
  margin-top: 0.4em;
}

/* ---- before a sponsor */
.empty {
  justify-self: center;
  width: min(32em, 100%);
  margin-top: 1.5em;
  display: grid;
  gap: 0.7em;
  justify-items: start;
  padding: 1.6em 1.8em;
}
.empty p {
  margin: 0;
  color: #bdb5d4;
  line-height: 1.45;
}

/* Music: the radio's tracks as big pills, the playing one marked; its own volume */
.radio {
  display: grid;
  gap: 0.6em;
  max-width: 34em;
}
.track {
  justify-content: flex-start;
  min-height: 3.4em;
  padding: 0 1.2em 0 0.35em;
  border-radius: 1.7em;
  text-align: left;
}
.track .o8-well {
  width: 2.6em;
  height: 2.6em;
}
.track-words {
  display: grid;
  min-width: 0;
}
.track-title {
  overflow: hidden;
  text-overflow: ellipsis;
}
.track-by {
  font-weight: 400;
  font-size: 0.85em;
  color: #bdb5d4;
}
.now {
  margin-left: auto;
  font-size: 0.8em;
  font-weight: 600;
  color: #c3b3da;
}
.o8-well.playing path {
  animation: bars 1s ease-in-out infinite alternate;
  transform-origin: 0 7px;
}
@keyframes bars {
  to {
    transform: scaleY(0.6);
  }
}
.volume {
  margin-top: 1.4em;
  max-width: 34em;
  display: grid;
  gap: 0.4em;
}
.volume-row {
  display: flex;
  align-items: center;
  gap: 0.7em;
}
.step {
  flex: none;
  width: 2.8em;
  min-height: 2.8em;
  padding: 0;
  font-size: 1.2em;
}
.volume input[type='range'] {
  flex: 1;
  min-width: 0;
  height: 2.8em;
  margin: 0;
  background: none;
  appearance: none;
  -webkit-appearance: none;
  cursor: pointer;
  border-radius: 1.4em;
}
.volume input[type='range']:focus-visible {
  outline: 2.5px solid var(--o8-brand-300, #b9a0ff);
  outline-offset: 3px;
}
.volume input[type='range']::-webkit-slider-runnable-track {
  height: 10px;
  border-radius: 5px;
  border: 1.5px solid #4a3d7a;
  background: linear-gradient(90deg, #b9a0ff var(--fill), #211839 var(--fill));
}
.volume input[type='range']::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 28px;
  height: 28px;
  margin-top: -11px;
  border-radius: 50%;
  border: 2px solid #b9a0ff;
  background: #efe7ff;
}
.volume input[type='range']::-moz-range-track {
  height: 10px;
  border-radius: 5px;
  border: 1.5px solid #4a3d7a;
  background: linear-gradient(90deg, #b9a0ff var(--fill), #211839 var(--fill));
}
.volume input[type='range']::-moz-range-thumb {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 2px solid #b9a0ff;
  background: #efe7ff;
}
.volume-value {
  flex: none;
  width: 3.2em;
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: #bdb5d4;
}

/* ---- jobs */
.jobs {
  display: grid;
  grid-template-columns: minmax(14em, 17em) 1fr;
  gap: 1.2em;
  align-items: start;
}
.row.yours {
  border-color: #ccff00;
}
.row.yours.open {
  border-color: #ccff00;
  box-shadow: 0 0 0 3px #b9a0ff;
}
.eligible {
  grid-column: 1;
  color: #ebff99;
  font-size: 0.9em;
  font-weight: 600;
}
.eligible::before {
  content: '';
  display: inline-block;
  width: 0.6em;
  height: 0.6em;
  border-radius: 50%;
  background: #ccff00;
  margin-right: 0.45em;
}
.row.other {
  color: #9088aa;
  background: #100b22;
  border-color: #3f3566;
}
.row.other .from {
  font-weight: 400;
}
.pick {
  align-self: center;
}
.opening {
  position: relative;
  padding: 1.4em 1.6em;
  display: grid;
  gap: 0.8em;
}
.pitch {
  margin: 0;
  font-size: 1.2em;
}
.actions {
  display: flex;
  gap: 1em;
  flex-wrap: wrap;
}
/* your ship to be: the game's ship, drawn as a yellow outline (yellow: yours) */
.ship-outline {
  position: absolute;
  right: 1.2em;
  top: 1em;
  width: 4.5em;
  height: 4.5em;
  transform: rotate(30deg);
  filter: drop-shadow(0 0 6px #ccff0066);
}
.ship-outline svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.ship-outline :deep(path) {
  fill: none;
  stroke: #ccff00;
  stroke-width: 120;
}

/* ---- the car */
.car {
  display: grid;
  gap: 0.8em;
}
.clock-row {
  display: flex;
  align-items: baseline;
  gap: 1em;
  flex-wrap: wrap;
}
.ready {
  margin: 0;
  font-size: 1.3em;
  color: #bdb5d4;
}
.clock {
  margin: 0;
  font-family: 'Ubuntu Mono', ui-monospace, monospace;
  font-size: 5em;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: #ffffff;
  text-shadow: 0 0 18px #b9a0ffaa;
}
/* the last seconds: each lands */
.near .clock,
.here .clock {
  font-size: 8em;
  animation: clock-land 0.5s ease-out both;
}
.here .clock {
  color: #ebff99;
  text-shadow: 0 0 22px #ccff0088;
}
@keyframes clock-land {
  from {
    opacity: 0.2;
    scale: 1.35;
  }
}
.pickup {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 1em;
}
.waiting p:not(.ms-cap) {
  margin: 0.5em 0 0;
  line-height: 1.4;
}
/* the block from above: the car drives in */
.map {
  position: relative;
  min-height: 16em;
  border: 1px solid #3f3566;
  border-radius: 14px;
  background: repeating-linear-gradient(90deg, #0a0910 0 46px, #16131f 46px 60px), #0a0910;
  box-shadow: inset 0 0 14px #000000aa;
  overflow: hidden;
}
.map::after {
  content: '';
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(#0000 0 44px, #16131f 44px 56px);
}
.route {
  position: absolute;
  left: 8%;
  top: 45%;
  width: 72%;
  height: 0;
  border-top: 4px dotted #b9a0ff;
  z-index: 1;
}
.car-dot {
  position: absolute;
  left: 8%;
  top: calc(45% - 7px);
  width: 24px;
  height: 16px;
  border-radius: 5px;
  background: #e6dcf5;
  box-shadow: 0 0 10px #e6dcf5aa;
  z-index: 2;
  transition: left 2.6s ease-out;
}
.far .car-dot {
  animation: creep 6s ease-in-out infinite alternate;
}
.near .car-dot {
  left: 62%;
}
.here .car-dot {
  left: 76%;
  transition-duration: 0.8s;
}
@keyframes creep {
  to {
    transform: translateX(60px);
  }
}
.home {
  position: absolute;
  left: 80%;
  top: calc(45% - 28px);
  padding: 4px 6px;
  border: 2px solid #c3b3da;
  border-radius: 6px;
  background: #221d30;
  font-size: 0.75em;
  color: #bdb5d4;
  z-index: 2;
}
.here .home {
  border-color: #ccff00;
  color: #ebff99;
}

/* a short screen: her words a little smaller */
@media (max-height: 760px) {
  .say {
    font-size: 1.02em;
  }
}

/* narrow screens, kept plain: her face and words across the top, the tabs along the bottom */
@media (max-width: 760px) {
  .intro-console {
    --r: 0px;
    inset: 2.6em 0 0;
    border-width: 1.5px 0 0;
  }
  .intro-console::before,
  .intro-console::after,
  .intro-console > .g-edge,
  .intro-console > .g-jewel {
    display: none;
  }
  .band {
    border-radius: 0;
  }
  .body {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }
  .minerva {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: 0 0.9em;
    padding: 0.6em 0.9em;
    border-right: 0;
    border-bottom: 1px solid #3f3566;
    border-radius: 0;
  }
  .name,
  .plate {
    display: none;
  }
  .say {
    margin: 0;
    font-size: 1em;
    min-height: 4.2em;
  }
  .tabs {
    order: 2;
    flex-wrap: nowrap;
    overflow-x: auto;
    gap: 0.4em;
    padding: 0.5em 0.5em 0.7em;
    border-top: 1px solid #3f3566;
    border-bottom: 0;
    background: #0d0920;
  }
  /* each tab stacks its picture over its name */
  .tab {
    flex: 1 0 4.4em;
    flex-direction: column;
    justify-content: center;
    gap: 0.25em;
    min-height: 0;
    padding: 0.45em 0.3em 0.5em;
    border-radius: 16px;
    font-size: 0.8em;
    white-space: normal;
    text-align: center;
    line-height: 1.1;
  }
  .tab .badge {
    position: absolute;
    top: 0.2em;
    right: 0.3em;
  }
  .content {
    padding: 1em;
  }
  .corp {
    grid-row: auto;
    display: grid;
    grid-template-rows: none;
    margin-bottom: 1em;
  }
  .corps,
  .cards.two,
  .mail,
  .jobs,
  .pickup {
    grid-template-columns: minmax(0, 1fr);
  }
  .board .other {
    display: none;
  }
  .map {
    min-height: 8em;
  }
  .terms {
    grid-template-columns: 1fr;
    gap: 0.1em;
  }
  .terms dd {
    margin-bottom: 0.5em;
  }
  .clock {
    font-size: 4em;
  }
  .near .clock,
  .here .clock {
    font-size: 6em;
  }
}
@media (prefers-reduced-motion: reduce) {
  .say,
  .near .clock,
  .here .clock,
  .far .car-dot,
  .reg-steps .doing::before {
    animation: none;
  }
  .car-dot {
    transition: none;
  }
}
</style>
