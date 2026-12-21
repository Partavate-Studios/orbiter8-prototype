<template>
  <!-- Everything about the selection (Koda, 2026-12-21: the card "repurposed as a center popup menu that
       would be under an 'i' button... the key purpose is to display all of the detailed information
       about the object selected"). The card itself, whole, on the left; beside it the thing's name and
       what it is, its facts in rows, what its port trades, and its actions (the card's own: kept,
       smaller, since they're round its ring too). Closing it comes back to the selection; it goes away
       when the selection is let go (stores/ui.js selectNone, selectSprite). -->
  <div v-if="object" class="k-panel info-panel" :class="{ narrow }" :style="{ '--c': theme.accent }">
    <div class="card">
      <themed-card :object-id="objectId" />
    </div>
    <div class="about">
      <header>
        <small class="g-cap">{{ kind }}</small>
        <h2>{{ object.name }}</h2>
        <p v-if="where" class="where">{{ where }}</p>
      </header>

      <dl class="facts">
        <template v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd :class="{ 'k-you': row.yours, quiet: row.quiet }">
            <button v-if="row.go" type="button" class="k-link" @click="go(row.go)">{{ row.value }}</button>
            <template v-else>{{ row.value }}</template>
          </dd>
        </template>
      </dl>

      <!-- a port: every good it trades, what it does with it, at what price -->
      <section v-if="goods.length" class="goods">
        <h3>Trades <span class="k-meter">{{ goods.length }} goods</span></h3>
        <div v-for="g in goods" :key="g.id" class="good">
          <b :style="{ color: g.color }">{{ g.code }}</b>
          <span class="n">{{ g.name }}</span>
          <span :class="{ 'k-you': g.wanted }">{{ g.mode }}</span>
          <span class="num">{{ g.stock }}</span>
          <span class="num price">{{ g.price }}&cent;</span>
        </div>
      </section>

      <!-- what belongs to it -->
      <section v-if="family.length" class="family">
        <h3>{{ familyTitle }}</h3>
        <div class="chips">
          <button v-for="f in family" :key="f.key" type="button" class="chip g-step" :class="{ mine: f.mine }" @click="go(f.key)">{{ f.name }}<small v-if="f.note">{{ f.note }}</small></button>
        </div>
      </section>

      <footer v-if="buttons.main || buttons.wells.length" class="acts">
        <action-row :main="buttons.main" :wells="buttons.wells" @run="run" />
      </footer>
    </div>
  </div>
</template>

<script>
import { mapState } from 'pinia'
import { planetTypeName } from '@orbiter8/sdk/game/planet-types'
import { FEDERATION } from '@orbiter8/sdk/system'
import { useStarMapStore } from '@/stores/starmap'
import { useGameStateStore } from '@/stores/gamestate'
import { useUIStore } from '@/stores/ui'
import { CARD_THEMES, cardThemeKey } from '@/libs/card-theme'
import { STAR_CLASSES, goodColor } from '@/libs/palette'
import { goodCode } from '@/libs/goods'
import ThemedCard from '../themed-card.vue'
import ActionRow from '../action-row.vue'
import { actionsFor, cardButtons, runAction } from '../card-actions'
import { dockedAt } from '../ring-geometry'

const KINDS = { star: 'Star', planet: 'Planet', moon: 'Moon', station: 'Space station', ship: 'Starship', asteroid: 'Asteroid', section: 'Asteroid belt' }

export default {
  name: 'InfoPanel',
  components: { ThemedCard, ActionRow },
  props: {
    objectId: { type: String, default: null },
    narrow: { type: Boolean, default: false }
  },
  computed: {
    ...mapState(useStarMapStore, ['systemObjects', 'spriteIds', 'currentStarSystemName', 'currentStarSystemId']),
    ...mapState(useGameStateStore, ['avatar']),
    object() {
      return this.systemObjects[this.objectId] ?? null
    },
    theme() {
      return CARD_THEMES[cardThemeKey(this.object)]
    },
    kind() {
      const o = this.object
      if (o.type === 'star') return o.blackHole ? 'Black hole' : (STAR_CLASSES[o.spectral]?.name ?? 'Star')
      return KINDS[o.type] ?? o.type
    },
    /** "Orbits Earth · Sol, star system 0" */
    where() {
      const o = this.object
      const home = this.systemObjects[o.orbiting]
      const docked = o.dock?.station != null ? this.systemObjects[o.dock.station] : null
      const system = `${this.currentStarSystemName}, star system ${this.currentStarSystemId}`
      if (o.type === 'star') return 'Star system ' + this.currentStarSystemId
      if (docked) return `Docked at ${docked.name} · ${system}`
      return home ? `Orbits ${home.name} · ${system}` : system
    },
    owner() {
      const o = this.object
      if (o.isMine) return { label: 'Owner', value: 'You', yours: true }
      if (o.federation || o.ownerName === FEDERATION || o.keeper === 'federation') return { label: 'Owner', value: FEDERATION }
      if (!o.owner) return { label: 'Owner', value: 'Unclaimed', quiet: true }
      return { label: 'Owner', value: o.ownerName || 'A pilot' }
    },
    rows() {
      const o = this.object
      const objects = this.systemObjects
      const home = objects[o.orbiting]
      const rows = []
      const add = (label, value, more = {}) => value != null && value !== '' && rows.push({ label, value: String(value), ...more })
      const count = (n) => Number(n).toLocaleString('en-US')
      switch (o.type) {
        case 'star':
          add('Class', o.blackHole ? 'Black hole' : 'Class ' + o.spectral)
          add('Kept by', o.keeperName)
          add('Planets', (this.spriteIds.planets ?? []).length)
          break
        case 'planet':
        case 'asteroid': {
          rows.push(this.owner)
          if (o.type === 'planet') {
            add('World', planetTypeName(o.class) + (o.rings ? ', ringed' : ''))
            add('Orbit', `${Number(o.orbitalPosition) + 1} of ${(this.spriteIds.planets ?? []).length}`)
          } else add('Rock', o.compositionName)
          add('Size', o.size)
          if (o.info) {
            add('People', o.info.population || o.info.level ? `${count(o.info.population)} of ${count(o.info.cap)}` : 'Room for ' + count(o.info.cap))
            if (o.info.level) add('Colony level', o.info.level)
          }
          add('Port', o.stationName ?? 'None', o.stationKey ? { go: o.stationKey } : { quiet: true })
          if (o.type === 'planet') add('Moons', o.moons?.length ? o.moons.length : 'None', { quiet: !o.moons?.length })
          break
        }
        case 'moon':
          rows.push(this.owner)
          add('Moon of', home?.name, { go: home?.key })
          add('Size', o.size)
          break
        case 'station': {
          rows.push(this.owner)
          add('Port of', home?.name, { go: home?.key })
          add('Services', [o.yard && 'Shipyards', o.armory && 'Armory'].filter(Boolean).join(' · ') || 'Trade only')
          const docked = dockedAt(o.key, objects).length
          add('Docked', docked ? docked + (docked === 1 ? ' ship' : ' ships') : 'No ships', { quiet: !docked })
          break
        }
        case 'ship': {
          add('Pilot', o.isMine ? 'You' : o.ownerName, { yours: o.isMine })
          const station = o.dock?.station != null ? objects[o.dock.station] : null
          add('At', station?.name ?? home?.name, { go: station?.key ?? home?.key })
          if (o.isMine && this.avatar.ship) add('Holds', `${this.avatar.ship.usedHolds ?? 0} of ${this.avatar.ship.holds} used`)
          if (o.fitted) {
            add('Jump range', o.fitted.range + (o.fitted.range === 1 ? ' step' : ' steps'))
            const l = o.fitted.loadout ?? {}
            const arms = [l.railguns && l.railguns + ' railguns', l.missiles && l.missiles + ' missiles', l.pointDefense && l.pointDefense + ' point defense', l.armor && l.armor + ' armor', l.shields && l.shields + ' shields'].filter(Boolean)
            add('Fitted', arms.length ? arms.join(' · ') : 'Unarmed', { quiet: !arms.length })
          }
          break
        }
        case 'section':
          add('Dust', o.dustName)
          add('Orbits', home?.name)
          break
      }
      return rows
    },
    /** A port's goods (its own, or its planet's port's). */
    goods() {
      const o = this.object
      const station = o.type === 'station' ? o : null
      if (!station) return []
      const cargo = this.avatar.ship?.cargo ?? []
      return (station.goods ?? []).map((g) => ({
        id: g.id,
        code: goodCode(g.id, g.name),
        name: g.name,
        color: goodColor(g.id),
        mode: g.mode === 'buys' ? 'Buys' : 'Sells',
        // it buys what you carry: good for you (yellow)
        wanted: g.mode === 'buys' && Number(cargo[g.id] ?? 0) > 0,
        stock: Number(g.stock).toLocaleString('en-US'),
        price: Number(g.price).toLocaleString('en-US')
      }))
    },
    familyTitle() {
      return { star: 'Planets', planet: 'Moons', station: 'Docked here' }[this.object.type] ?? ''
    },
    family() {
      const o = this.object
      const objects = this.systemObjects
      const chip = (c, note = '') => ({ key: c.key, name: c.name, note, mine: Boolean(c.isMine) })
      if (o.type === 'star') return (this.spriteIds.planets ?? []).filter((k) => objects[k]).map((k) => chip(objects[k]))
      if (o.type === 'planet') return (o.moons ?? []).filter((m) => objects[m.moonId]).map((m) => chip(objects[m.moonId]))
      if (o.type === 'station') return dockedAt(o.key, objects).map((s) => chip(s, s.isMine ? 'yours' : s.ownerName))
      return []
    },
    buttons() {
      return cardButtons(this.object, actionsFor(this.object))
    }
  },
  methods: {
    /** To another thing: its own info. */
    go(key) {
      this.o8audio?.playEffect('click')
      const ui = useUIStore()
      ui.selectSprite(key)
      ui.openMenu('info')
    },
    run(option) {
      this.o8audio?.playEffect('click')
      useUIStore().closeMenu()
      runAction(option, this.object, { showMoons: () => {} })
    }
  }
}
</script>

<style scoped>
.info-panel {
  display: flex;
  gap: 22px;
  width: min(820px, calc(100vw - 60px));
  align-items: flex-start;
}
/* the card, whole: the playing card it has always been */
.card {
  flex: none;
  width: 268px;
  margin: -6px 0 -10px -10px;
}
.card :deep(svg) {
  display: block;
  width: 100%;
  height: auto;
}
.about {
  flex: 1;
  min-width: 0;
}
header {
  padding-bottom: 10px;
  border-bottom: 1px solid #ffffff1f;
}
h2 {
  margin: 2px 0 0;
  color: #ffffff;
  font-size: 30px;
  font-weight: 500;
  line-height: 1.1;
  text-shadow: 0 0 12px color-mix(in srgb, var(--c) 60%, transparent);
}
.where {
  margin: 4px 0 0;
  color: #bdb5d4;
  font-size: 13px;
}
.facts {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 7px 18px;
  margin: 14px 0 0;
  font-size: 14.5px;
}
dt {
  color: #9088aa;
}
dd {
  margin: 0;
  color: #ffffff;
  font-weight: 500;
}
dd.quiet {
  color: #a99fc6;
  font-weight: normal;
}
.good {
  display: grid;
  grid-template-columns: 42px 1fr 52px 70px 64px;
  align-items: center;
  gap: 8px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid #cdbfff24;
  border-radius: 9px;
  background: #0d092066;
  font-size: 13px;
}
.good + .good {
  margin-top: 3px;
}
.good b {
  font-size: 12.5px;
  letter-spacing: 0.8px;
}
.good .n {
  color: #e6dcf5;
}
.num {
  color: #bdb5d4;
  text-align: right;
}
.price {
  color: #ffffff;
  font-weight: 500;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chip {
  height: 30px;
  padding: 0 12px;
  border-radius: 15px;
  font-size: 13px;
}
.chip small {
  display: inline;
  margin-left: 6px;
  color: #9088aa;
  font-size: 11px;
}
.chip.mine {
  border-color: #ccff0088;
  color: var(--o8-yellow-light);
}
/* its actions: the card's own, smaller, giving way to what's written */
.acts {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid #ffffff1f;
  zoom: 0.86;
}
.narrow {
  flex-direction: column;
  align-items: stretch;
}
.narrow .card {
  align-self: center;
  width: 200px;
  margin: 0;
}
</style>
<style src="../kit.css"></style>
