<template>
  <!-- Minerva: your link to the network (Koda, 2026-11-21; docs/ui-plan.md 4.4). What a wallet shows
       and what the network is doing, which had been spread across the title screen, the ship's menu
       and a corner of the HUD: the network and its newest block, your address and what it holds, how
       you're signing (the session lives here now, not on your ship), and everything that's under way. -->
  <div class="k-panel minerva-panel" :class="{ narrow }">
    <!-- the heading and the tabs stay put while the page scrolls under them -->
    <div class="k-stick-top">
      <header class="k-head">
        <span class="k-title"><minerva-face :state="connectionLost ? 'offline' : 'idle'" :size="64" clip /><span><b>Minerva</b><small>Your link to the network</small></span></span>
      </header>

      <div class="k-tabs pages" role="tablist">
        <button type="button" role="tab" class="k-tab" :class="{ on: page === 'link' }" :aria-selected="page === 'link' ? 'true' : 'false'" @click="go('link')"><small-icon name="session" />Link</button>
        <button type="button" role="tab" class="k-tab" :class="{ on: page === 'waiting' }" :aria-selected="page === 'waiting' ? 'true' : 'false'" @click="go('waiting')"><small-icon name="scan" />Under way<b v-if="all.length" class="count">{{ all.length }}</b></button>
        <button type="button" role="tab" class="k-tab" :class="{ on: page === 'messages' }" :aria-selected="page === 'messages' ? 'true' : 'false'" @click="go('messages')"><small-icon name="message" />Messages<b v-if="unread" class="count">{{ unread }}</b></button>
      </div>
    </div>

    <template v-if="page === 'link'">
      <section>
        <h3><span>The network</span><span class="k-meter" :class="{ 'k-needs': connectionLost }">{{ connectionLost ? 'Lost contact; still trying' : 'In contact' }}</span></h3>
        <p class="fact"><span>{{ networkName || 'Unknown network' }}</span><b>Block {{ Number(blockId).toLocaleString('en-US') }}</b></p>
      </section>

      <section>
        <h3><span>Your account</span></h3>
        <p class="fact">
          <code>{{ shortAddress }}</code>
          <button type="button" class="k-quiet" @click="copy">{{ copied ? 'Copied' : 'Copy' }}</button>
        </p>
        <div class="tiles">
          <span class="tile"><small>{{ currency || 'Coin' }} · for gas</small><b :class="{ 'k-needs': lowGas }">{{ balanceText }}</b></span>
          <span class="tile"><small>Credits</small><b>{{ player.credits.toLocaleString('en-US') }}¢</b></span>
          <span class="k-socket tile"><small>PGAS</small>Not yet</span>
        </div>
      </section>

      <section>
        <h3><span>How you're signing</span><span class="k-meter">{{ session ? 'A session' : 'Each move, in your wallet' }}</span></h3>
        <template v-if="session">
          <p class="fact"><span>Game moves go through without asking.</span><b>{{ session }} left</b></p>
          <span class="bar"><i :style="{ width: sessionPart * 100 + '%' }" /></span>
          <p class="foot"><small>What's left of its gas money comes back when it ends.</small><button type="button" class="k-quiet" @click="end">End session</button></p>
        </template>
        <template v-else>
          <p class="fact"><span>Approve once; for the next 4 hours your moves go through a key kept in this browser, with no popups. It carries a little gas money, and what's left comes back.</span></p>
          <p class="foot"><span /><button type="button" class="k-main" :disabled="starting" @click="start"><small-icon name="session" />{{ starting ? 'Starting…' : 'Start session' }}</button></p>
        </template>
        <p class="k-socket later">AutoSigning: not yet (the Polkadot App doesn't offer it)</p>
      </section>
    </template>

    <!-- her messages (stores/messages.js): one open, read in full with her face, or the list of them -->
    <section v-else-if="page === 'messages' && letter" class="letter">
      <div class="said">
        <minerva-face state="talking" :size="narrow ? 96 : 132" pokeable />
        <div class="words">
          <h3><span>{{ letter.title }}</span><small class="when">{{ when(letter.at) }}</small></h3>
          <p>{{ letter.body }}</p>
        </div>
      </div>
      <p class="foot">
        <button v-if="items.length > 1" type="button" class="k-quiet" @click="toList">All messages</button><span v-else />
        <button ref="understood" type="button" class="k-main" @click="understood"><i class="g-sheen" aria-hidden="true" />Understood</button>
      </p>
    </section>
    <section v-else-if="page === 'messages'">
      <p v-if="!items.length" class="k-none">No messages from Minerva.</p>
      <button v-for="item in items" :key="item.id" type="button" class="k-row item" :class="{ unread: !item.read }" @click="read(item.id)">
        <span class="mark"><small-icon name="message" /></span>
        <span class="k-text"><b>{{ item.title }}</b><small>{{ item.body }}</small></span>
        <small class="left">{{ when(item.at) }}</small>
      </button>
    </section>

    <section v-else>
      <p v-if="!all.length" class="k-none">Nothing under way.</p>
      <button v-for="item in all" :key="item.id" type="button" class="k-row item" :class="item.kind" @click="press(item)">
        <span class="mark"><small-icon :name="item.icon" /></span>
        <span class="k-text"><b>{{ item.words }}</b><small>{{ item.where }}</small></span>
        <small class="left">{{ item.left }}</small>
      </button>
    </section>
  </div>
</template>

<script>
import { mapState } from 'pinia'
import { useChainStore } from '@/stores/chain'
import { useStarMapStore } from '@/stores/starmap'
import { useUIStore } from '@/stores/ui'
import { usePlayerStore } from '@/stores/player'
import { useTransactionsStore } from '@/stores/transactions'
import { useMessagesStore } from '@/stores/messages'
import { activities, sessionLeft } from '@/libs/activities'
import MinervaFace from '@/components/minerva/minerva-face.vue'
import SmallIcon from '../small-icon.vue'

/** A session's length, for its bar (sdk/session-key.js SESSION_HOURS). */
const SESSION_SECONDS = 4 * 3600

export default {
  name: 'MinervaPanel',
  components: { MinervaFace, SmallIcon },
  props: {
    objectId: { type: String, default: null },
    narrow: { type: Boolean, default: false }
  },
  data() {
    const ui = useUIStore()
    // (opened on a page by something else: her message icon, the arrival)
    const page = ui.minervaPage ?? 'link'
    ui.minervaPage = null
    return { player: usePlayerStore(), page, copied: false, starting: false, now: Date.now() }
  },
  computed: {
    ...mapState(useChainStore, ['account', 'balance', 'blockId', 'networkName', 'networkData', 'chainId', 'connectionLost']),
    ...mapState(useTransactionsStore, { transactions: 'items' }),
    ...mapState(useMessagesStore, ['items', 'unread', 'openId']),
    ...mapState(useUIStore, ['minervaPage']),
    letter() {
      return this.items.find((item) => item.id === this.openId) ?? null
    },
    ...mapState(useStarMapStore, ['systemObjects', 'myShipId']),
    currency() {
      return this.networkData[this.chainId]?.currency?.symbol ?? ''
    },
    balanceText() {
      return Number(this.balance).toFixed(4)
    },
    lowGas() {
      return Number(this.balance) < 0.001
    },
    shortAddress() {
      const a = String(this.account ?? '')
      return a.length > 14 ? a.slice(0, 8) + '…' + a.slice(-6) : a
    },
    session() {
      return sessionLeft(this.player)
    },
    sessionPart() {
      return this.session ? Math.max(0, Math.min(1, (this.player.session.expiry - this.player.now / 1000) / SESSION_SECONDS)) : 0
    },
    all() {
      return activities({ player: this.player, transactions: this.transactions, now: this.now, myShip: this.systemObjects[this.myShipId] })
    }
  },
  watch: {
    // asked for a page while open
    minervaPage(page) {
      if (!page) return
      this.page = page
      useUIStore().minervaPage = null
    },
    letter(letter) {
      if (letter) this.$nextTick(() => this.$refs.understood?.focus({ preventScroll: true }))
    }
  },
  mounted() {
    this.clock = setInterval(() => (this.now = Date.now()), 1000)
    if (this.letter) this.$nextTick(() => this.$refs.understood?.focus({ preventScroll: true }))
  },
  unmounted() {
    clearInterval(this.clock)
  },
  methods: {
    go(page) {
      this.o8audio?.playEffect('click')
      this.page = page
    },
    async start() {
      this.o8audio?.playEffect('click')
      this.starting = true
      await this.player.startSession()
      this.starting = false
    },
    end() {
      this.o8audio?.playEffect('click')
      this.player.endSession()
    },
    read(id) {
      this.o8audio?.playEffect('click')
      useMessagesStore().open(id)
    },
    toList() {
      this.o8audio?.playEffect('click')
      useMessagesStore().close()
    },
    understood() {
      this.o8audio?.playEffect('click')
      useMessagesStore().close()
      useUIStore().closeMenu()
    },
    /** "just now", "12 min ago", "3 h ago", or the date */
    when(at) {
      const minutes = Math.round((this.now - at) / 60000)
      if (minutes < 1) return 'just now'
      if (minutes < 60) return minutes + ' min ago'
      if (minutes < 24 * 60) return Math.round(minutes / 60) + ' h ago'
      return new Date(at).toLocaleDateString()
    },
    press(item) {
      this.o8audio?.playEffect('click')
      const ui = useUIStore()
      if (item.select && this.systemObjects[item.select]) {
        ui.closeMenu()
        ui.selectSprite(item.select)
      } else if (item.menu) ui.openMenu(item.menu)
    },
    async copy() {
      try {
        await navigator.clipboard.writeText(String(this.account))
        this.copied = true
        setTimeout(() => (this.copied = false), 1500)
      } catch {
        // no clipboard here: the address is on screen to read
      }
    }
  }
}
</script>

<style src="../kit.css"></style>
<style scoped>
.pages {
  margin-top: 14px;
}
/* a message, open: her face beside her words */
.letter .said {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}
.letter .said > :first-child {
  flex: none;
}
.letter .words p {
  margin: 6px 0 0;
  font-size: 16px;
  line-height: 1.55;
  color: var(--o8-text-1, #f1eefa);
}
.letter h3 {
  margin: 4px 0 0;
}
.when {
  font-weight: normal;
  font-size: 12px;
  color: var(--o8-text-3, #9088aa);
}
.letter .foot {
  margin-top: 16px;
}
.narrow .letter .said {
  flex-direction: column;
  align-items: center;
}
.item.unread .k-text b::after {
  content: '';
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-left: 7px;
  border-radius: 50%;
  background: #d4c2ff;
  vertical-align: middle;
}
.item .k-text small {
  display: -webkit-box;
  -webkit-line-clamp: 1;
  line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.count {
  margin-left: 2px;
  padding: 0 7px;
  border-radius: 9px;
  background: #ffffff22;
  font-size: 12px;
  font-weight: normal;
}
.fact {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin: 4px 0;
  color: #bdb5d4;
  font-size: 14px;
}
.fact b {
  flex: none;
  color: #ffffff;
}
code {
  color: #ffffff;
  font-family: 'Ubuntu Mono', monospace;
  font-size: 16px;
}
.tiles {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 8px;
}
.tile {
  padding: 8px 12px;
  border-radius: 10px;
  background: #ffffff10;
}
.tile.k-socket {
  background: none;
}
.tile b {
  display: block;
  color: #ffffff;
  font-size: 17px;
  font-weight: normal;
}
.bar {
  display: block;
  height: 8px;
  border-radius: 4px;
  background: #0f0a1e;
  overflow: hidden;
}
.bar i {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: #c3b3da;
}
.foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 10px 0 0;
}
.later {
  margin: 12px 0 0;
}
.item .mark {
  flex: none;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 2px solid #b9a0ff;
  border-radius: 50%;
  color: #d9ccf5;
}
.item .mark .small-icon {
  width: 17px;
  height: 17px;
}
.item.busy .mark {
  border-color: #ffffff;
  background: var(--o8-brand-500, #7b4fe6);
  color: #ffffff;
}
.item.needs .mark,
.item.failed .mark {
  border-color: var(--o8-pink-light);
  color: var(--o8-pink-light);
}
.left {
  flex: none;
  color: #c3b3da;
}
.item.needs .left,
.item.failed .left {
  color: var(--o8-pink-light);
}
</style>
