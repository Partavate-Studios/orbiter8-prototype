<template>
  <!-- A map of gems on a grid, joined by lit lines: each gem a thing with its picture. Click one, or
       move between them with the arrow keys (to the nearest gem that way); the lines that lead to the
       chosen one light up. On a phone the grid can take its own places (pcol, plane). -->
  <div ref="grid" class="node-map" :style="gridStyle" @keydown="onKey">
    <svg class="lines" :width="size.w" :height="size.h" aria-hidden="true">
      <path v-for="l in lines" :key="l.key" :d="l.d" :class="{ lit: l.lit }" />
    </svg>
    <div
      v-for="h in headings"
      :key="'h' + h.text"
      class="heading g-cap"
      :style="{ '--col': h.col, '--lane': h.lane, '--pcol': h.pcol ?? h.col, '--plane': h.plane ?? h.lane, '--span': h.span ?? 1, '--pspan': h.pspan ?? h.span ?? 1 }"
    >
      {{ h.text }}
    </div>
    <button
      v-for="n in nodes"
      :key="n.id"
      :ref="(el) => (buttons[n.id] = el)"
      type="button"
      class="node"
      :class="{ on: n.id === selected, mine: n.mine }"
      :style="{ '--col': n.col, '--lane': n.lane, '--pcol': n.pcol ?? n.col, '--plane': n.plane ?? n.lane }"
      :aria-pressed="n.id === selected ? 'true' : 'false'"
      :tabindex="n.id === selected ? 0 : -1"
      @click="$emit('select', n.id)"
    >
      <span class="gem g-med" :class="{ 'g-halo': n.id === selected }" :style="n.color ? { '--c': n.color } : null">
        <tree-art v-bind="n.picture" />
        <span v-if="n.badge" class="g-count">{{ n.badge }}</span>
      </span>
      <span class="name">{{ n.label }}</span>
      <span v-if="n.sub" class="sub">{{ n.sub }}</span>
    </button>
  </div>
</template>

<script>
import TreeArt from './tree-art.vue'

export default {
  name: 'NodeMap',
  components: { TreeArt },
  props: {
    nodes: { type: Array, required: true },
    edges: { type: Array, default: () => [] },
    /** Captions on the grid: { text, col, lane, pcol?, plane?, span? }. */
    headings: { type: Array, default: () => [] },
    selected: { type: String, default: null },
    /** The grid's columns, wide and on a phone. */
    cols: { type: Number, required: true },
    phoneCols: { type: Number, default: null }
  },
  emits: ['select'],
  data() {
    return { buttons: {}, centers: {}, size: { w: 0, h: 0 } }
  },
  computed: {
    gridStyle() {
      return { '--cols': this.cols, '--pcols': this.phoneCols ?? this.cols }
    },
    /** The lines between gems: straight, or one bend; lit when they lead to the chosen gem. */
    lines() {
      const lit = this.leadingTo(this.selected)
      return this.edges
        .map(([a, b]) => {
          const p = this.centers[a]
          const q = this.centers[b]
          if (!p || !q) return null
          let d
          if (Math.abs(p.y - q.y) < 2) d = `M${p.x} ${p.y}L${q.x} ${q.y}`
          else if (q.y > p.y) {
            // down: from under the source's words, so a line never crosses them
            const mid = (p.bottom + q.top) / 2
            d = p.x === q.x ? `M${p.x} ${p.bottom}L${q.x} ${q.y}` : `M${p.x} ${p.bottom}L${p.x} ${mid}L${q.x} ${mid}L${q.x} ${q.y}`
          } else {
            const mid = (q.bottom + p.top) / 2
            d = Math.abs(p.x - q.x) < 2 ? `M${p.x} ${p.y}L${q.x} ${q.bottom}` : `M${p.x} ${p.y}L${p.x} ${mid}L${q.x} ${mid}L${q.x} ${q.bottom}`
          }
          return { key: a + '>' + b, d, lit: lit.has(a + '>' + b) }
        })
        .filter(Boolean)
    }
  },
  watch: {
    nodes() {
      this.$nextTick(this.measure)
    }
  },
  mounted() {
    this.observer = new ResizeObserver(() => this.measure())
    this.observer.observe(this.$refs.grid)
    this.measure()
  },
  beforeUnmount() {
    this.observer?.disconnect()
  },
  methods: {
    /** Each gem's center, in the grid's own space. */
    measure() {
      const grid = this.$refs.grid
      if (!grid) return
      // (offsets, not screen boxes: they ignore the guide's arrival and the chosen gem's scale)
      const offset = (el) => {
        let x = 0
        let y = 0
        for (let e = el; e && e !== grid; e = e.offsetParent) [x, y] = [x + e.offsetLeft, y + e.offsetTop]
        return { x, y }
      }
      const centers = {}
      for (const n of this.nodes) {
        const gem = this.buttons[n.id]?.querySelector('.gem')
        if (!gem) continue
        const o = offset(gem)
        const b = offset(this.buttons[n.id])
        centers[n.id] = {
          x: o.x + gem.offsetWidth / 2,
          y: o.y + gem.offsetHeight / 2,
          top: o.y,
          bottom: b.y + this.buttons[n.id].offsetHeight + 2
        }
      }
      this.centers = centers
      this.size = { w: grid.scrollWidth, h: grid.scrollHeight }
    },
    /** The edges on the way to a gem, back to where the map starts. */
    leadingTo(id) {
      const out = new Set()
      const seen = new Set()
      const walk = (to) => {
        if (seen.has(to)) return
        seen.add(to)
        for (const [a, b] of this.edges) {
          if (b !== to) continue
          out.add(a + '>' + b)
          walk(a)
        }
      }
      walk(id)
      return out
    },
    /** The arrow keys: the nearest gem that way (by the gems' places on screen, wide or phone). */
    onKey(event) {
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
      if (!dir) {
        if (event.key === 'Home' || event.key === 'End') {
          event.preventDefault()
          this.choose(this.nodes[event.key === 'Home' ? 0 : this.nodes.length - 1].id)
        }
        return
      }
      event.preventDefault()
      const from = this.centers[this.selected]
      if (!from) return this.choose(this.nodes[0].id)
      let best = null
      let bestScore = Infinity
      for (const n of this.nodes) {
        const c = this.centers[n.id]
        if (!c || n.id === this.selected) continue
        const dx = c.x - from.x
        const dy = c.y - from.y
        const along = dx * dir[0] + dy * dir[1]
        if (along <= 4) continue
        const across = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0])
        const score = along + across * 2.5
        if (score < bestScore) [best, bestScore] = [n.id, score]
      }
      if (best) this.choose(best)
    },
    choose(id) {
      this.$emit('select', id)
      this.$nextTick(() => this.focus(id))
    },
    focus(id = this.selected, scroll = true) {
      const el = this.buttons[id]
      el?.focus({ preventScroll: true })
      if (scroll) el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }
}
</script>

<style scoped>
.node-map {
  position: relative;
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(84px, 1fr));
  grid-auto-rows: auto;
  gap: 30px 6px;
  align-items: start;
  padding: 14px 6px 18px;
}
.lines {
  position: absolute;
  left: 0;
  top: 0;
  pointer-events: none;
  overflow: visible;
}
.lines path {
  fill: none;
  stroke: #5a4c8c;
  stroke-width: 2;
  stroke-linejoin: round;
}
.lines path.lit {
  stroke: #cbb8ff;
  stroke-width: 2.5;
}
.heading {
  grid-column: var(--col) / span var(--span);
  grid-row: var(--lane);
  align-self: center;
  text-align: center;
  color: #9d8fd0;
}
.node {
  grid-column: var(--col);
  grid-row: var(--lane);
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  min-width: 0;
  padding: 2px;
  border: none;
  background: none;
  color: #bdb5d4;
  font: inherit;
  cursor: pointer;
  outline: none;
}
.gem {
  width: 74px;
  height: 74px;
  padding: 7px;
  --c: #8f7fd0;
  transition: transform 0.15s;
}
.node:hover .gem {
  transform: scale(1.06);
}
.node.on .gem {
  --c: #d9ccff;
  transform: scale(1.07);
}
.node:focus-visible .gem {
  outline: 2px solid #ffffff;
  outline-offset: 5px;
}
/* (the player's own: yellow means you) */
.node.mine .gem {
  --c: #ccff00;
}
.name {
  max-width: 100%;
  margin-top: 8px;
  color: #e9e3fb;
  font-size: 13.5px;
  line-height: 1.15;
  text-align: center;
}
.node.on .name {
  color: #ffffff;
  text-shadow: 0 0 10px #b9a0ffaa;
}
.sub {
  max-width: 100%;
  color: #a99fc9;
  font-size: 11px;
  line-height: 1.15;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
@media (max-width: 640px) {
  .node-map {
    grid-template-columns: repeat(var(--pcols), minmax(60px, 1fr));
    gap: 14px 2px;
  }
  .node,
  .heading {
    grid-column: var(--pcol);
    grid-row: var(--plane);
  }
  .heading {
    grid-column: var(--pcol) / span var(--pspan);
  }
  .gem {
    width: 54px;
    height: 54px;
    padding: 5px;
  }
  .name {
    font-size: 11.5px;
  }
  .sub {
    white-space: normal;
  }
}
@media (prefers-reduced-motion: reduce) {
  .gem {
    transition: none;
  }
}
</style>
