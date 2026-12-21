<template>
  <!-- The leaderboard on the title's display (Koda, 2026-12-06: "something like a leaderboard should be
       accessible from the main menu"). It is the game's Ranks panel (hud/panels/ranks-panel.vue), in its
       gold, reading the board without a wallet (sdk/leaderboard.js loadLeaderboard), so it works before
       connecting. It shows the galaxy you're connected to; with no wallet on one of the game's
       networks, the first, and where there are several (the dev client has two) you choose. Rows are
       still here: a pilot's card belongs to the game. -->
  <section class="title-ranks" aria-label="Leaderboard">
    <ranks-panel :network="network" :narrow="narrow" />
    <p v-if="networks.length > 1" class="galaxies">
      <span>Galaxy</span>
      <button v-for="n in networks" :key="n.chainId" type="button" :class="{ on: n.chainId === network.chainId }" :aria-pressed="n.chainId === network.chainId ? 'true' : 'false'" @click="choose(n)">
        {{ n.shortName ?? n.name }}
      </button>
    </p>
    <p v-else class="galaxies"><span>{{ network.name }}</span></p>
  </section>
</template>

<script>
import { mapState } from 'pinia'
import { networks, networkFor } from '@orbiter8/sdk/chain/networks'
import { useChainStore } from '@/stores/chain'
import RanksPanel from '../hud/panels/ranks-panel.vue'

export default {
  name: 'TitleRanks',
  components: { RanksPanel },
  props: {
    narrow: { type: Boolean, default: false }
  },
  data() {
    return { networks, chosen: null }
  },
  computed: {
    ...mapState(useChainStore, ['chainId']),
    network() {
      return this.chosen ?? networkFor(this.chainId) ?? networks[0]
    }
  },
  methods: {
    choose(network) {
      this.o8audio?.playEffect('click')
      this.chosen = network
    }
  }
}
</script>

<style scoped>
/* The game's sheet gives the panel its color and its ground; here the title does: Ranks' gold
   (libs/palette.js HUD_TINT.leaderboard) on the title's panels' purple. */
.title-ranks {
  --accent: #ffc94d;
  --base: #8b5cf6;
  border: 1px solid #ffffff40;
  border-radius: 0.8em;
  background: #280b4bf2;
  font-size: 14px;
}
.title-ranks :deep(.k-panel) {
  width: auto;
}
/* on the title nothing opens from a row */
.title-ranks :deep(.k-row) {
  cursor: default;
}
/* pinned to the display's foot, so the choice of galaxy stays in view while the list scrolls */
.galaxies {
  position: sticky;
  bottom: 0;
  background: #280b4b;
  border-radius: 0 0 0.8em 0.8em;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 10px 22px 14px;
  border-top: 1px solid #ffffff1f;
  color: #bdb5d4;
  font-size: 12.5px;
}
.galaxies button {
  height: 32px;
  padding: 0 14px;
  border: 1.2px solid #8b5cf68c;
  border-radius: 16px;
  background: #ffffff0a;
  color: #e6dcf5;
  font: inherit;
  cursor: pointer;
}
.galaxies button:hover {
  border-color: #b9a0ff;
}
.galaxies button.on {
  border-color: var(--accent);
  background: #ffffff1c;
  color: #ffffff;
}
</style>
