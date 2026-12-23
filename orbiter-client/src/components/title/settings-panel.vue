<template>
  <!-- The title's Settings: the game's own panel (hud/panels/settings-panel.vue), so the title and the
       game say the same things in the same controls (2026-12-22, one design language; it was a panel of
       round pills of its own). The game's sheet gives a panel its colors and its ground; here the title
       does, as for Ranks (title-ranks.vue). -->
  <section class="title-settings" aria-label="Settings">
    <settings-panel on-title :narrow="narrow" @close="$emit('close')" />
  </section>
</template>

<script>
import SettingsPanel from '../hud/panels/settings-panel.vue'
import { menuTheme } from '@/libs/card-theme'

export default {
  name: 'TitleSettings',
  components: { SettingsPanel },
  props: {
    narrow: { type: Boolean, default: false }
  },
  emits: ['close'],
  computed: {
    theme() {
      return menuTheme('settings')
    }
  }
}
</script>

<style scoped>
.title-settings {
  --accent: v-bind('theme.accent');
  --base: v-bind('theme.base');
  --inside: var(--o8-inside);
  border-radius: 0.8em;
  background: var(--o8-inside);
  font-size: 14px;
}
.title-settings :deep(.k-panel) {
  width: auto;
}
</style>
