<template>
  <!-- How planets grow (docs/demo4-plan.md, D60; redone 2026-12-21 on Koda's word: "wildly outdated…
       should be turned into some kind of interactive view of the data"). Four maps of gems, each a
       thing with its picture: a body's line (planets, the Autofactory beside it, asteroids), the
       classes, the Autofactory's parts and a siege's layers. Choose a gem for all it costs, needs and
       gives. The numbers are the chain's own (sdk/contracts.js planetRules); the words and the few
       tables the SDK lacks are in libs/grow-guide.js. The heading, tabs and close stay put; only the
       map and the page beside it scroll. -->
  <div ref="root" class="backdrop" @click.self="$emit('close')" @keydown="onKey">
    <article class="guide g-fr g-pop" role="dialog" aria-modal="true" aria-labelledby="tt-title">
      <i class="g-edge" aria-hidden="true" />
      <i class="g-jewel" aria-hidden="true" />
      <header class="top">
        <div class="titles">
          <span class="g-cap">Minerva’s guide</span>
          <h2 id="tt-title" class="g-lit">How planets grow</h2>
        </div>
        <nav class="tabs" role="tablist" aria-label="Guides" @keydown="onTabKey">
          <button
            v-for="t in TABS"
            :id="'tt-tab-' + t.id"
            :key="t.id"
            :ref="(el) => (tabEls[t.id] = el)"
            type="button"
            role="tab"
            class="tab g-pill"
            :class="{ on: tab === t.id }"
            :aria-selected="tab === t.id ? 'true' : 'false'"
            :tabindex="tab === t.id ? 0 : -1"
            @click="setTab(t.id)"
          >
            <span class="tab-art"><tree-art v-bind="t.picture" /></span>
            {{ t.name }}
          </button>
        </nav>
      </header>
      <!-- the way out: a tab hung from the bottom edge, as on every menu (Koda, 2026-12-21: no X) -->
      <button class="close" type="button" aria-label="Close" title="Close (Esc)" @click="$emit('close')">
        <svg viewBox="-15 -10 30 20" aria-hidden="true"><path d="M-8 -3L0 5L8 -3" /></svg>
      </button>

      <div v-if="rules && economy" class="body" role="tabpanel" :aria-labelledby="'tt-tab-' + tab">
        <section class="map-side">
          <p class="intro">{{ intro }}</p>
          <node-map
            ref="map"
            :key="tab"
            :nodes="map.nodes"
            :edges="map.edges"
            :headings="map.headings"
            :cols="map.cols"
            :phone-cols="map.phoneCols"
            :selected="selected[tab]"
            @select="select"
          />
          <div v-if="tab === 'siege'" class="siege-plan">
            <div class="rings"><tree-art :layer="selected.siege" /></div>
            <ul class="notes">
              <li v-for="n in SIEGE_NOTES" :key="n">{{ n }}</li>
            </ul>
          </div>
        </section>

        <section v-if="detail" :key="tab + selected[tab]" class="detail g-fr" aria-live="polite" :style="{ '--tint': detail.color || '#b9a0ff' }">
          <div class="hero">
            <div class="picture g-well"><tree-art v-bind="detail.picture" /></div>
            <div class="heads">
              <span class="g-cap">{{ detail.kicker }}</span>
              <h3>{{ detail.title }}</h3>
              <p class="lead">{{ detail.lead }}</p>
            </div>
          </div>

          <dl class="facts">
            <template v-for="f in detail.facts" :key="f.label">
              <dt class="g-cap">{{ f.label }}</dt>
              <dd>
                <span v-for="(item, i) in f.items" :key="i" class="chip" :class="item.tone">
                  <img v-if="item.icon" :src="item.icon" alt="" />
                  {{ item.text }}
                </span>
              </dd>
            </template>
          </dl>

          <div v-if="detail.gives" class="gives g-well">
            <span class="g-cap">{{ detail.givesLabel || 'Gives' }}</span>
            <p>{{ detail.gives }}</p>
          </div>

          <div v-if="detail.next?.length" class="next">
            <span class="g-cap">Then</span>
            <button v-for="n in detail.next" :key="n.id" type="button" class="step g-step" @click="select(n.id, true)">
              <span class="step-art"><tree-art v-bind="n.picture" /></span>
              {{ n.label }} <span aria-hidden="true">›</span>
            </button>
          </div>
        </section>
      </div>
      <p v-else class="body loading">Reading the rules from the chain…</p>
    </article>
  </div>
</template>

<script>
import { usePlayerStore } from '@/stores/player'
import { populationCap } from '@orbiter8/sdk/system-gen'
import { planetTypeName } from '@orbiter8/sdk/game/planet-types'
import { SHIP_PARTS } from '@orbiter8/sdk/parts'
import { PLANET_COLORS } from '@/libs/palette'
import {
  GOOD_ART,
  GROW_NODES,
  GROW_EDGES,
  CLASS_MIX,
  ASTEROID_KINDS,
  ASTEROID_PEOPLE,
  ASTEROID_SIZES,
  PART_TIERS,
  PART_INFO,
  FIT_NAMES,
  DEFENSE_LAYERS,
  SIEGE_NOTES
} from '@/libs/grow-guide'
import autofactoryArt from '@/assets/art/autofactory.svg'
import colonyArt from '@/assets/art/colony.svg'
import siegeArt from '@/assets/art/siege.svg'
import NodeMap from './tech-tree/node-map.vue'
import TreeArt from './tech-tree/tree-art.vue'

const TABS = [
  { id: 'grow', name: 'Build up', picture: { art: colonyArt } },
  { id: 'classes', name: 'Classes', picture: { planet: 0 } },
  { id: 'factory', name: 'Autofactory', picture: { art: autofactoryArt } },
  { id: 'siege', name: 'Sieges', picture: { art: siegeArt } }
]
const INTROS = {
  grow: 'Claim a planet or an asteroid, bring people, then build up its line one step at a time, from your ship at its star. Credits are paid when a building starts; goods come from the body’s storage.',
  classes: 'A planet’s class decides what it makes, what its port buys and how many people it holds. Asteroids sell what they’re made of.',
  factory: 'After a Colony, an Autofactory turns the planet’s goods into parts, five orders at a time. Finished parts wait on its Factory page: install them on the planet, or fit them to your ship.',
  siege: 'Where a siege’s hits land on a planet, from the outside in. Everything you fit from the Autofactory goes into one of these layers.'
}
const LAYER_COLORS = Object.fromEntries(DEFENSE_LAYERS.map((l) => [l.id, l.color]))

export default {
  name: 'TechTree',
  components: { NodeMap, TreeArt },
  emits: ['close'],
  data() {
    return {
      galaxy: usePlayerStore(),
      tab: 'grow',
      selected: { grow: 'citadel', classes: 'c0', factory: 'p3', siege: 'platforms' },
      tabEls: {},
      TABS,
      SIEGE_NOTES
    }
  },
  computed: {
    rules() {
      return this.galaxy.rules
    },
    economy() {
      return this.galaxy.economy
    },
    intro() {
      return INTROS[this.tab]
    },
    map() {
      return this[this.tab + 'Map']
    },
    growMap() {
      return {
        cols: 8,
        phoneCols: 3,
        edges: GROW_EDGES,
        headings: [
          { text: 'Beside the line', col: 1, lane: 1, span: 3, pcol: 1, plane: 3, pspan: 1 },
          { text: 'On an asteroid', col: 1, lane: 3, span: 2, pcol: 3, plane: 1 },
          { text: 'On a planet', col: 3, lane: 1, span: 1, pcol: 2, plane: 0, hidden: true }
        ].filter((h) => !h.hidden),
        nodes: GROW_NODES.map((n) => ({
          id: n.id,
          label: n.name,
          sub: this.growSub(n),
          picture: { art: n.art },
          col: n.col,
          lane: n.lane + 1,
          pcol: n.lane + 1,
          plane: n.col
        }))
      }
    },
    classesMap() {
      const planets = Array.from({ length: 10 }, (_, cls) => ({
        id: 'c' + cls,
        label: planetTypeName(cls),
        sub: `${populationCap(cls, 1).toLocaleString()} a size`,
        picture: { planet: cls },
        color: PLANET_COLORS[cls].mid,
        col: (cls % 5) + 1,
        lane: Math.floor(cls / 5) + 1,
        pcol: (cls % 4) + 1,
        plane: Math.floor(cls / 4) + 1
      }))
      const rocks = ASTEROID_KINDS.map((a, i) => ({
        id: 'c' + a.cls,
        label: a.name.replace(' asteroid', ''),
        sub: 'asteroid',
        picture: { art: a.art },
        col: i + 2,
        lane: 3,
        pcol: i + 2,
        plane: 4
      }))
      return {
        cols: 5,
        phoneCols: 4,
        edges: [],
        headings: [{ text: 'Asteroids', col: 1, lane: 3, pcol: 1, plane: 4 }],
        nodes: [...planets, ...rocks]
      }
    },
    factoryMap() {
      const nodes = []
      const headings = []
      PART_TIERS.forEach((tier, t) => {
        // (on a phone, each tier's caption spans the row above its parts)
        headings.push({ text: tier.name, col: 1, lane: t + 1, pcol: 1, plane: t * 2 + 1, span: 1, pspan: 5 })
        tier.parts.forEach((id, i) => {
          const part = this.rules.parts[id]
          if (!part) return
          nodes.push({
            id: 'p' + id,
            label: part.name,
            sub: `${part.credits.toLocaleString()}¢ · ${this.duration(part.time)}`,
            picture: this.partPicture(id),
            col: i + 2,
            lane: t + 1,
            pcol: i + 1,
            plane: t * 2 + 2
          })
        })
      })
      return { cols: 6, phoneCols: 5, edges: [], headings, nodes }
    },
    siegeMap() {
      const nodes = DEFENSE_LAYERS.map((l, i) => ({
        id: l.id,
        label: l.name,
        sub: i === 0 ? 'hit first' : i === DEFENSE_LAYERS.length - 1 ? 'hit last' : '',
        picture: l.art ? { art: l.art } : { layer: l.id },
        color: l.color,
        col: i + 1,
        lane: 1,
        pcol: (i % 3) + 1,
        plane: Math.floor(i / 3) + 1
      }))
      const edges = DEFENSE_LAYERS.slice(1).map((l, i) => [DEFENSE_LAYERS[i].id, l.id])
      return { cols: 6, phoneCols: 3, edges, headings: [], nodes }
    },
    detail() {
      const id = this.selected[this.tab]
      if (this.tab === 'grow') return this.growDetail(id)
      if (this.tab === 'classes') return this.classDetail(Number(id.slice(1)))
      if (this.tab === 'factory') return this.partDetail(Number(id.slice(1)))
      return this.layerDetail(id)
    }
  },
  mounted() {
    this.$nextTick(() => this.$refs.map?.focus(undefined, false))
    // With the focus outside the guide (it's over everything), the game's keys wait too: Esc closes
    // it, and an arrow brings the focus back to the map.
    this.escape = (event) => {
      if (this.$refs.root?.contains(event.target)) return
      event.stopImmediatePropagation()
      if (event.key === 'Escape') this.$emit('close')
      else if (event.key.startsWith('Arrow')) {
        event.preventDefault()
        this.$refs.map?.focus()
      }
    }
    window.addEventListener('keydown', this.escape, true)
  },
  beforeUnmount() {
    window.removeEventListener('keydown', this.escape, true)
  },
  methods: {
    // ── input ────────────────────────────────────────────────────────────────────────────────────
    /** Keys inside the guide stay inside it (the game's own keys, Tab and letters among them, wait). */
    onKey(event) {
      event.stopPropagation()
      if (event.key === 'Escape') {
        event.preventDefault()
        this.$emit('close')
      }
    },
    onTabKey(event) {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
      if (!step) return
      event.preventDefault()
      event.stopPropagation()
      const i = TABS.findIndex((t) => t.id === this.tab)
      const next = TABS[(i + step + TABS.length) % TABS.length].id
      this.setTab(next)
      this.$nextTick(() => this.tabEls[next]?.focus())
    },
    setTab(id) {
      this.tab = id
    },
    select(id, focus = false) {
      this.selected = { ...this.selected, [this.tab]: id }
      if (focus) this.$nextTick(() => this.$refs.map?.focus(id))
    },

    // ── words ────────────────────────────────────────────────────────────────────────────────────
    duration(seconds) {
      if (seconds >= 3600) return `${+(seconds / 3600).toFixed(1)} h`
      return `${Math.round(seconds / 60)} min`
    },
    goodName(good) {
      return this.economy.goods[good]?.name.toLowerCase() ?? `good ${good}`
    },
    goodChips(goods) {
      return goods.map(([g, a]) => ({ icon: GOOD_ART[g], text: a == null ? this.goodName(g) : `${a} ${this.goodName(g)}` }))
    },
    costOf(node) {
      if (node.building) return this.rules.buildings[node.building]
      if (node.asteroid) return this.rules.asteroidBuildings?.[node.asteroid]
      return null
    },
    growSub(node) {
      if (node.kind === 'claim') return `${this.rules.claimFee.toLocaleString()}¢`
      if (node.kind === 'people') return `${this.rules.colonistPrice}¢ each`
      const cost = this.costOf(node)
      return cost ? `${cost.credits.toLocaleString()}¢ · ${this.duration(cost.time)}` : ''
    },
    partPicture(id) {
      const info = PART_INFO[id]
      return info?.ship ? { ship: info.ship } : { art: info?.art }
    },

    // ── the page beside the map ──────────────────────────────────────────────────────────────────
    growDetail(id) {
      const node = GROW_NODES.find((n) => n.id === id)
      if (!node) return null
      const r = this.rules
      const facts = []
      const next = GROW_EDGES.filter(([a]) => a === id).map(([, b]) => {
        const n = GROW_NODES.find((g) => g.id === b)
        return { id: b, label: n.name, picture: { art: n.art } }
      })
      let kicker = 'Your first move'
            if (node.kind === 'claim') {
        facts.push({ label: 'Costs', items: [{ text: `${r.claimFee.toLocaleString()}¢` }] })
        facts.push({
          label: 'Needs',
          items: [{ text: 'Your ship at its star' }, { text: 'Nobody’s claim on it yet' }]
        })
        facts.push({
          label: 'Found it?',
          items: [
            {
              text: `${r.discoveryFee ? r.discoveryFee.toLocaleString() + '¢' : 'Free'} for the star’s discoverer, in its first 10 minutes`,
              tone: 'good'
            }
          ]
        })
      } else if (node.kind === 'people') {
        kicker = 'Before the first building'
        facts.push({ label: 'Costs', items: [{ text: `${r.colonistPrice}¢ a person, at Earth` }] })
        facts.push({ label: 'Carry', items: [{ text: '100 people to a cargo hold' }] })
        facts.push({
          label: 'Land',
          items: [
            { text: `${r.buildings[1].people} on a planet, for its Citadel` },
            { text: `${r.asteroidBuildings?.[1]?.people ?? 20} on an asteroid, for its Platform` }
          ]
        })
      } else {
        const cost = this.costOf(node)
        const step = node.building === 7 ? null : node.building ?? node.asteroid
        kicker = node.building === 7 ? 'Beside the line, after the Colony' : node.asteroid ? `Asteroid line · step ${step}` : `Planet line · step ${step} of 6`
        if (cost) {
          facts.push({ label: 'Costs', items: [{ text: `${cost.credits.toLocaleString()}¢` }, ...this.goodChips(cost.goods)] })
          facts.push({ label: 'Takes', items: [{ text: this.duration(cost.time) }] })
          const needs = []
          if (node.building === 1 || node.asteroid === 1) needs.push({ text: `${cost.people} people landed` })
          else if (node.building === 2) needs.push({ text: `The planet ${cost.people}% full` })
          else if (node.building === 7) needs.push({ text: 'A Colony' })
          else {
            const before = GROW_EDGES.find(([, b]) => b === id)?.[0]
            needs.push({ text: `The ${GROW_NODES.find((n) => n.id === before)?.name.replace('Asteroid ', '')}` })
          }
          if (needs.length) facts.push({ label: 'Needs', items: needs })
        }
        if (node.building === 1) {
          facts.push({
            label: 'After',
            items: [
              { text: `Growth closes ⅔ of the gap to the cap every ${this.duration(r.growthTime)}` },
              { text: `Full: ${r.producePerHour} of each good an hour` },
              { text: `Stores up to ${r.storageCap.toLocaleString()} of each` }
            ]
          })
        }
      }
      return {
        kicker,
        title: node.name,
        picture: { art: node.art },
        lead: node.what,
        facts,
        gives: node.gives,
        next
      }
    },
    classDetail(cls) {
      const r = this.rules
      const mix = CLASS_MIX[cls]
      const facts = []
      let title
      let picture
      let lead
      let color
      if (cls >= 10) {
        const kind = ASTEROID_KINDS.find((a) => a.cls === cls)
        title = kind.name
        picture = { art: kind.art }
        lead = mix.note
        facts.push({ label: 'People', items: [{ text: `${ASTEROID_PEOPLE} a size, once its Platform stands` }, { text: `Sizes ${ASTEROID_SIZES[0]}–${ASTEROID_SIZES[1]}` }] })
        facts.push({ label: 'Mines, sells', items: this.goodChips(mix.sells.map((g) => [g])) })
      } else {
        title = planetTypeName(cls)
        picture = { planet: cls }
        lead = mix.note
        color = PLANET_COLORS[cls].card
        const lo = populationCap(cls, cls === 6 ? 16 : 1)
        const hi = populationCap(cls, cls === 6 ? 63 : 16)
        facts.push({ label: 'People', items: [{ text: `${populationCap(cls, 1).toLocaleString()} a unit of size` }, { text: `${lo.toLocaleString()}–${hi.toLocaleString()} in all` }] })
        facts.push({ label: 'Makes, sells', items: this.goodChips(mix.sells.map((g) => [g])) })
      }
      facts.push({ label: 'Port buys', items: this.goodChips(mix.buys.map((g) => [g])) })
      return {
        kicker: cls >= 10 ? 'Asteroid' : 'Planet class',
        title,
        picture,
        lead,
        color,
        facts,
        givesLabel: 'Output',
        gives:
          cls >= 10
            ? 'Once its Mine stands, its mining drones dig what it’s made of into its store: more drones, more ore.'
            : `With a Citadel, it makes what it sells, faster with more people: ${r.producePerHour} of each an hour at a full population, up to ${r.storageCap.toLocaleString()} of each in storage.`
      }
    },
    partDetail(id) {
      const part = this.rules.parts[id]
      const info = PART_INFO[id]
      if (!part || !info) return null
      const tier = PART_TIERS.find((t) => t.parts.includes(id))
      const fits = info.fits.filter((f) => f !== 'ship' || !part.planetOnly)
      const room = SHIP_PARTS.find((p) => p.id === id)
      const facts = [
        { label: 'Costs', items: [{ text: `${part.credits.toLocaleString()}¢` }, ...this.goodChips(part.goods)] },
        { label: 'Takes', items: [{ text: this.duration(part.time) }] },
        { label: 'Needs', items: [{ text: 'An Autofactory' }] },
        { label: 'Fits', items: fits.map((f) => ({ text: FIT_NAMES[f] })) }
      ]
      if (room && fits.includes('ship')) facts.push({ label: 'Room', items: [{ text: room.space }] })
      return {
        kicker: `Tier ${tier?.name ?? ''}`,
        title: part.name,
        picture: this.partPicture(id),
        lead: info.does,
        facts,
        gives: null
      }
    },
    layerDetail(id) {
      const i = DEFENSE_LAYERS.findIndex((l) => l.id === id)
      const layer = DEFENSE_LAYERS[i]
      if (!layer) return null
      const next = DEFENSE_LAYERS[i + 1]
      return {
        kicker: `Layer ${i + 1} of ${DEFENSE_LAYERS.length}`,
        title: layer.name,
        picture: { layer: id },
        lead: layer.rules,
        color: LAYER_COLORS[id],
        facts: [],
        gives: null,
        next: next ? [{ id: next.id, label: next.name, picture: next.art ? { art: next.art } : { layer: next.id } }] : []
      }
    }
  }
}
</script>

<style scoped>
.backdrop {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: grid;
  place-items: center;
  background: radial-gradient(ellipse at 50% 45%, #1a103dcc, #05010df0 75%);
}
.guide {
  --c: #b9a0ff;
  --r: 22px;
  --k: 30px;
  display: flex;
  flex-direction: column;
  width: min(96vw, 1180px);
  height: min(92vh, 760px);
  color: #e9e3fb;
  font-size: 14px;
  text-align: left;
}
.g-edge,
.guide > .g-jewel {
  pointer-events: none;
}

/* ── the fixed top: title, tabs, close ─────────────────────────────────────────────────────── */
.top {
  position: relative;
  z-index: 2;
  flex: none;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 16px 18px 12px 24px;
  border-bottom: 1px solid #b9a0ff2e;
}
.titles {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
h2 {
  margin: 0;
  color: #ffffff;
  font-size: 22px;
  font-weight: 600;
  white-space: nowrap;
}
.tabs {
  flex: 1;
  display: flex;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}
.tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  padding: 0 14px 0 6px;
  border-radius: 18px;
  font: inherit;
  font-size: 13.5px;
  color: #cfc6ea;
  cursor: pointer;
  opacity: 0.82;
}
.tab-art {
  width: 26px;
  height: 26px;
}
.tab.on {
  opacity: 1;
  color: #ffffff;
  border-color: #e2d8ff;
  background: linear-gradient(180deg, #5b44b0, #2e2163);
  box-shadow:
    0 0 16px #8b5cf6aa,
    inset 0 1px 0 #ffffff55;
}
.tab:focus-visible,
.close:focus-visible,
.step:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
}
.close {
  position: absolute;
  top: calc(100% - 1px);
  left: 50%;
  z-index: 3;
  width: 136px;
  height: 28px;
  padding: 0;
  translate: -50% 0;
  border: 1.5px solid #cdbfffcc;
  border-top: 0;
  border-radius: 0 0 16px 16px;
  background: linear-gradient(180deg, #171038, #2a2060);
  box-shadow: 0 6px 14px #b9a0ff55;
  cursor: pointer;
}
.close:hover {
  background: linear-gradient(180deg, #2a2060, #4a3a9a);
}
.close svg {
  display: block;
  width: 30px;
  height: 20px;
  margin: 0 auto;
  fill: none;
  stroke: #ffffff;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* ── the body: the map and the page beside it, each scrolling on its own ───────────────────── */
.body {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 380px;
  gap: 18px;
  padding: 14px 18px 18px 22px;
}
.loading {
  display: grid;
  place-items: center;
  color: #bdb5d4;
}
.map-side {
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
}
.intro {
  max-width: 62em;
  margin: 2px 4px 8px;
  color: #bdb5d4;
  font-size: 13.5px;
  line-height: 1.45;
}
.siege-plan {
  display: flex;
  align-items: center;
  gap: 24px;
  margin: 4px 8px 0;
}
.rings {
  flex: none;
  width: min(300px, 40%);
  aspect-ratio: 1;
}
.notes {
  margin: 4px 4px 0;
  padding-left: 18px;
  color: #bdb5d4;
  font-size: 13px;
  line-height: 1.5;
}

.detail {
  --r: 16px;
  --k: 18px;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 18px 18px 20px;
  animation: arrive 0.22s ease-out both;
}
@keyframes arrive {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}
.hero {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 14px;
  align-items: flex-start;
}
.picture {
  flex: none;
  width: 120px;
  height: 120px;
  padding: 10px;
  box-sizing: border-box;
  background:
    radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--tint) 26%, transparent), transparent 70%),
    linear-gradient(180deg, #100b22, #0b0819);
}
.heads {
  min-width: 0;
}
h3 {
  margin: 2px 0 6px;
  color: #ffffff;
  font-size: 21px;
  font-weight: 600;
  line-height: 1.15;
}
.lead {
  margin: 0;
  color: #d9d1f0;
  font-size: 13.5px;
  line-height: 1.45;
}
.facts {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 9px 12px;
  margin: 16px 0 0;
}
.facts dt {
  padding-top: 6px;
  color: #a898dd;
}
.facts dd {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin: 0;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 26px;
  padding: 2px 10px;
  box-sizing: border-box;
  border: 1px solid #3f3566;
  border-radius: 13px;
  background: linear-gradient(180deg, #1d1538, #120c26);
  color: #f1eefa;
  font-size: 12.5px;
  line-height: 1.25;
}
.chip img {
  width: 18px;
  height: 18px;
  margin-left: -5px;
}
/* (good for you: yellow) */
.chip.good {
  border-color: #ccff0088;
  color: #ebff99;
}
.gives {
  position: relative;
  z-index: 1;
  margin-top: 16px;
  padding: 10px 12px;
}
.gives p {
  margin: 4px 0 0;
  color: #ece6fb;
  font-size: 13.5px;
  line-height: 1.45;
}
.next {
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  margin-top: 14px;
}
.step {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px 0 4px;
  border-radius: 16px;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.step-art {
  width: 24px;
  height: 24px;
}

/* ── a phone: the tabs under the title, the map above the page, each with its own scroll ──── */
@media (max-width: 640px) {
  .guide {
    width: 100vw;
    height: 100%;
    --r: 0px;
    font-size: 13px;
  }
  .top {
    flex-wrap: wrap;
    gap: 8px 10px;
    padding: 12px 12px 10px 16px;
  }
  .titles {
    flex: 1;
  }
  h2 {
    font-size: 19px;
  }
  .tabs {
    order: 3;
    flex: 1 0 100%;
    flex-wrap: nowrap;
    justify-content: space-between;
    gap: 4px;
  }
  .tab {
    flex: 1;
    justify-content: center;
    gap: 3px;
    height: 34px;
    padding: 0 6px 0 3px;
    font-size: 11.5px;
  }
  .tab-art {
    width: 20px;
    height: 20px;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 8px 10px 10px;
  }
  .map-side {
    flex: 0 1 auto;
    max-height: 44%;
  }
  .intro {
    font-size: 12.5px;
  }
  .rings {
    display: none;
  }
  .detail {
    flex: 1 1 0;
    padding: 14px 14px 16px;
  }
  .picture {
    width: 88px;
    height: 88px;
  }
  h3 {
    font-size: 18px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .detail {
    animation: none;
  }
}
</style>
