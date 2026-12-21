<template>
  <!-- A card's actions (docs/ui-guide.md section 11): the main one as a pill with its icon and word,
       the others as round wells with a one-word caption. A price, or why one can't be used now, sits
       under it. Keys 1–9 press them by slot (selection-panel.vue). -->
  <div class="action-row" :class="{ compact }">
    <button v-if="main" type="button" class="pill" :class="{ dim: !main.option.enabled }" :title="tip(main)" @click="$emit('run', main.option)">
      <span class="pill-well"><small-icon :name="main.icon" /></span>
      <span class="word">{{ main.word }}</span>
      <small v-if="main.note" class="note" :class="{ pink: main.needsYou }">{{ main.note }}</small>
    </button>
    <button v-for="button in wells" :key="button.option.command" type="button" class="well-button" :class="{ dim: !button.option.enabled }" :title="tip(button)" @click="$emit('run', button.option)">
      <span class="well"><small-icon :name="button.icon" /></span>
      <span class="caption">{{ button.word }}</span>
      <small v-if="button.note" class="note" :class="{ pink: button.needsYou }">{{ button.note }}</small>
    </button>
  </div>
</template>

<script>
import SmallIcon from './small-icon.vue'

export default {
  name: 'ActionRow',
  components: { SmallIcon },
  props: {
    /** cardButtons()'s main action, or null. */
    main: { type: Object, default: null },
    /** cardButtons()'s other actions. */
    wells: { type: Array, default: () => [] },
    /** A phone's sheet: the pill fills the row, the wells wrap under it. */
    compact: { type: Boolean, default: false }
  },
  emits: ['run'],
  methods: {
    /** The action's full name and its number key. */
    tip(button) {
      return button.key <= 9 && !this.compact ? `${button.option.text} (${button.key})` : button.option.text
    }
  }
}
</script>

<style scoped>
.action-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-height: 62px;
}
button {
  font: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
button:focus-visible {
  outline: 2.5px solid var(--o8-brand-300);
  outline-offset: 3px;
}
/* the main action: the brand purple, the strongest button on the card */
.pill {
  position: relative;
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 44px;
  min-width: 112px;
  box-sizing: border-box;
  padding: 0 16px 0 5px;
  /* lit (glass.css, the main pill) */
  border: 1.5px solid #e2d8ff;
  border-radius: 22px;
  background: linear-gradient(180deg, #b49bff, #7b4fe6 52%, #5631c4);
  box-shadow:
    0 0 16px #8b5cf6aa,
    0 0 0 1px #0a0718,
    inset 0 1px 0 #ffffffaa,
    inset 0 -8px 14px #3a1f9088;
  color: #ffffff;
  font-size: 15.5px;
  font-weight: bold;
  white-space: nowrap;
}
.pill:hover {
  background: linear-gradient(180deg, #c9b6ff, #8b5cf6 52%, #6a3fe0);
}
.pill-well {
  flex: none;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: #00000033;
}
.pill .note {
  position: absolute;
  left: 0;
  right: 0;
  top: 47px;
}
/* any other action: a round well, its word under it */
.well-button {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  width: 46px;
  padding: 0;
  border: 0;
  background: none;
  color: #efe7ff;
}
.well {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  box-sizing: border-box;
  /* a gem (glass.css) */
  border: 1.5px solid #d6c8ff;
  border-radius: 50%;
  background:
    radial-gradient(circle at 34% 26%, #ffffff66 0 7%, #ffffff00 34%),
    radial-gradient(circle at 50% 60%, #7d68c4, #140e2a 78%);
  box-shadow:
    0 0 10px #b9a0ff8c,
    inset 0 0 9px #b9a0ff73;
}
.well-button:hover .well {
  border-color: #ffffff;
}
.caption {
  font-size: 11px;
  line-height: 13px;
  white-space: nowrap;
}
.note {
  display: block;
  color: #c3b3da;
  font-size: 11px;
  font-weight: normal;
  line-height: 12px;
  text-align: center;
  white-space: nowrap;
}
.note.pink {
  color: var(--o8-pink-light, #ff6fb0);
}
/* can't be used now: dimmed, the note says why */
.dim .pill-well,
.dim .word,
.dim .well,
.dim .caption {
  opacity: 0.4;
}
.compact {
  flex-wrap: wrap;
  row-gap: 18px;
}
.compact .pill {
  flex: 1 0 100%;
  justify-content: flex-start;
}
</style>
