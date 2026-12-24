// The pilot's own state and actions: the session key, the economy, planets (people, buildings,
// storage), the ship's loadout and condition, sieges and the siege feed. Mirrors sdk/client.js
// (stores/game-bindings.js keeps it in step); every action shows its progress in the transaction tray.
import { defineStore } from 'pinia'
import { markRaw } from 'vue'
import { game, BUILDING_NAMES, baysQuoteFor, rangeQuoteFor, partPriceFor, missingFor, usedBays, totalBays } from '@orbiter8/sdk/client'
import { useTransactionsStore } from '@/stores/transactions'
import { cellOf } from '@orbiter8/sdk/body-id'
import { gameAudio } from '@/libs/08audio'

const track = (words, send) => useTransactionsStore().track(words, send)

export const usePlayerStore = defineStore('Player', {
  state: () => ({
    /** the player's address, lowercase */
    account: null,
    economy: null,
    rules: null,
    /** the raw pilot (sdk/contracts.js pilot()), null before loading, false if unregistered */
    pilot: null,
    credits: 0,
    cargo: [],
    /** the pilot owns a planet somewhere */
    ownsPlanets: false,
    ownedPlanets: [],
    ports: [],
    /** the planets at the ship's star (sdk/contracts.js toPlanet) */
    planets: [],
    sieges: [],
    condition: null,
    defenses: {},
    factories: {},
    feed: [],
    session: null,
    /** the pilot's next scan: { cell, readyAt, status: 'waiting' | 'due' }, or null */
    scan: null,
    /** the ship mining an empty belt section (D93): { section, slot, since, rate, room, mined }, or null */
    mining: null,
    /** bumped when the galaxy map's cells change */
    cellsVersion: 0,
    /** Pilots.sol SHIP_NAME_FEE (B16) */
    shipNameFee: 500,
    /** clock for timers (session expiry, buildings, sieges), ticked by the screens */
    now: Date.now()
  }),
  getters: {
    sessionLive: (state) => Boolean(state.session && state.session.expiry * 1000 > state.now + 60_000),
    ship: (state) => (state.pilot ? state.pilot.ship : null),
    freeBays: (state) => (state.pilot ? Math.max(0, state.pilot.ship.bays - usedBays(state.pilot.ship)) : 0),
    /** What the ship can fire now (its loadout less what's out of action). */
    armed: (state) => {
      if (!state.pilot) return false
      const l = state.pilot.ship.loadout
      const off = state.condition?.off ?? [0, 0, 0, 0, 0]
      return l.railguns - off[1] + l.missiles - off[2] + l.drones - off[3] > 0
    },
    /** Stars with a siege running, from the feed: for the map. */
    besiegedCells: (state) => {
      const live = new Set()
      for (const e of [...state.feed].reverse()) {
        if (e.event === 'SiegeStarted') live.add(e.planet)
        if (e.event === 'SiegeEnded') live.delete(e.planet)
      }
      return new Set([...live].map((p) => cellOf(p)))
    },
    /**
     * Stars where a planet of the player's own is under siege: for what needs them (the feed covers the
     * whole galaxy; Koda, 2026-12-23: "it says one of my planets is under siege but I don't have any").
     */
    myBesiegedCells: (state) => {
      const mine = new Set(state.ownedPlanets)
      const live = new Set()
      for (const e of [...state.feed].reverse()) {
        if (!mine.has(e.planet)) continue
        if (e.event === 'SiegeStarted') live.add(e.planet)
        if (e.event === 'SiegeEnded') live.delete(e.planet)
      }
      return new Set([...live].map((p) => cellOf(p)))
    },
    planetById: (state) => (id) => state.planets.find((p) => p.id === Number(id)) ?? null,
    siegeAt: (state) => (id) => state.sieges.find((s) => s.planet === Number(id)) ?? null
  },
  actions: {
    /** Copies the client's state (stores/game-bindings.js calls this on every change). */
    sync() {
      const s = game.state
      // A siege that has just begun on a planet of yours in this system: Minerva says so. Sieges already
      // running when the system loads aren't announced, and one elsewhere isn't known here.
      const sameSystem = this.planets[0]?.id === s.planets[0]?.id
      const known = new Set(this.sieges.map((siege) => siege.planet))
      const owned = new Set(s.planets.filter((p) => p.owner === s.account).map((p) => p.id))
      if (sameSystem && s.sieges.some((siege) => !known.has(siege.planet) && owned.has(siege.planet))) gameAudio().speak('siegeAlert')
      Object.assign(this, {
        account: s.account,
        economy: s.economy,
        rules: s.rules,
        pilot: s.pilot,
        credits: s.credits,
        cargo: s.cargo,
        ownsPlanets: s.deeds > 0,
        ownedPlanets: s.ownedPlanets ?? [],
        ports: s.ports,
        planets: s.planets,
        sieges: s.sieges,
        condition: s.condition,
        defenses: { ...s.defenses },
        factories: { ...s.factories },
        feed: markRaw(s.feed),
        session: s.session,
        scan: s.scan,
        mining: s.system?.belt?.mining ?? null
      })
    },
    tick() {
      this.now = Date.now()
    },

    // ── prices and rules (sdk/client.js), from this store's own copy of the state ─────────────
    baysQuote(count) {
      return baysQuoteFor(this.economy.tuning, totalBays(this.pilot.ship), count)
    },
    rangeQuote() {
      return rangeQuoteFor(this.economy.tuning, this.pilot.ship.range)
    },
    partPrice(port, part, count) {
      return partPriceFor(this.rules, port, part, count)
    },
    missingFor(planet, building) {
      return missingFor(this, planet, building)
    },

    // ── moves, each shown in the transaction tray ───────────────────────────────────────────────
    startSession() {
      return track(
        { doing: 'Starting a session', done: 'Session started: no wallet popups for 4 hours', failed: "Couldn't start a session" },
        (o) => game.actions.startSession(o)
      )
    },
    endSession() {
      return track({ doing: 'Ending the session', done: 'Session ended', failed: "Couldn't end the session" }, (o) =>
        game.actions.endSession(o)
      )
    },
    buyBays(planetId, count) {
      const bays = count === 1 ? '1 bay' : `${count} bays`
      return track({ doing: `Fitting ${bays}`, done: `${bays} fitted`, failed: "Couldn't fit the bays" }, (o) =>
        game.actions.buyHolds(planetId, count, o)
      )
    },
    /** Drone bays (D91): every drone lives in one. */
    async buyDroneBays(planetId, count) {
      const bays = count === 1 ? '1 drone bay' : `${count} drone bays`
      const added = await track({ doing: `Buying ${bays}`, done: `${bays} added`, failed: "Couldn't buy the drone bays" }, (o) =>
        game.actions.buyDroneBays(planetId, count, o)
      )
      if (added) gameAudio().speak('upgraded')
      return added
    },
    buyRange(planetId) {
      return track({ doing: 'Upgrading the engines', done: 'Range upgraded', failed: "Couldn't upgrade the engines" }, (o) =>
        game.actions.buyRange(planetId, o)
      )
    },
    traverse() {
      return track({ doing: 'Entering the black hole', done: 'Through the black hole', failed: "Couldn't go through" }, (o) =>
        game.actions.traverse(o)
      )
    },
    resolveScans() {
      return track({ doing: 'Recording the long-range scan', done: 'Scan recorded: new stars charted', failed: "Couldn't record the scan" }, (o) =>
        game.actions.resolveScans(o)
      )
    },
    changeCallsign(callsign) {
      return track(
        { doing: `Changing your call sign to ${callsign}`, done: `You're ${callsign} now`, failed: "Couldn't change your call sign" },
        (o) => game.actions.changeCallsign(callsign, o)
      )
    },
    recruit(count) {
      return track({ doing: `Recruiting ${count} colonists`, done: `${count} colonists aboard`, failed: "Couldn't recruit" }, (o) =>
        game.actions.recruit(count, o)
      )
    },
    land(planet, count, name) {
      return track({ doing: `Landing ${count} colonists`, done: `${count} colonists on ${name}`, failed: "Couldn't land them" }, (o) =>
        game.actions.land(planet, count, o)
      )
    },
    board(planet, count) {
      return track({ doing: `Boarding ${count} colonists`, done: `${count} colonists aboard`, failed: "Couldn't board them" }, (o) =>
        game.actions.board(planet, count, o)
      )
    },
    deliver(planet, good, units, name) {
      return track({ doing: `Delivering ${units} ${name}`, done: `${units} ${name} delivered`, failed: "Couldn't deliver" }, (o) =>
        game.actions.deliver(planet, good, units, o)
      )
    },
    collect(planet, good, units, name) {
      return track({ doing: `Collecting ${units} ${name}`, done: `${units} ${name} aboard`, failed: "Couldn't collect" }, (o) =>
        game.actions.collect(planet, good, units, o)
      )
    },
    build(planet, building, name) {
      const what = BUILDING_NAMES[building]
      return track(
        { doing: `Starting a ${what} on ${name}`, done: `${what} under way on ${name}`, failed: `Couldn't start the ${what}` },
        (o) => game.actions.buildStation(planet, building, o)
      )
    },
    order(planet, part, count) {
      const name = this.rules.parts[part].name
      return track({ doing: `Ordering ${count} × ${name}`, done: `${count} × ${name} ordered`, failed: "Couldn't place the order" }, (o) =>
        game.actions.order(planet, part, count, o)
      )
    },
    attack(planet, name) {
      return track({ doing: `Laying siege to ${name}`, done: `Siege of ${name} begun`, failed: "Couldn't attack" }, (o) =>
        game.actions.attack(planet, o)
      )
    },
    joinDefense(planet, name) {
      return track({ doing: `Joining ${name}'s defense`, done: `Defending ${name}`, failed: "Couldn't join the defense" }, (o) =>
        game.actions.joinDefense(planet, o)
      )
    },
    advanceSiege(planet) {
      return track({ doing: 'Recording the rounds', done: 'Rounds recorded', failed: "Couldn't record the rounds" }, (o) =>
        game.actions.advanceSiege(planet, o)
      )
    },
    fileClaim(planet, name) {
      return track({ doing: `Filing a claim on ${name}`, done: 'Claim filed with Minerva', failed: "Couldn't file the claim", voice: 'claimRegistered' }, (o) =>
        game.actions.fileClaim(planet, o)
      )
    },
    completeClaim(planet, name) {
      return track({ doing: `Completing the claim on ${name}`, done: `${name} is yours`, failed: "Couldn't complete the claim", voice: 'claimRegistered' }, (o) =>
        game.actions.completeClaim(planet, o)
      )
    },
    withdraw(planet) {
      return track({ doing: 'Withdrawing', done: 'Withdrawn from the siege', failed: "Couldn't withdraw" }, (o) =>
        game.actions.withdraw(planet, o)
      )
    },
    fitShip(planet, part, count) {
      const name = this.rules.parts[part].name
      return track({ doing: `Fitting ${count} × ${name}`, done: `${count} × ${name} fitted`, failed: "Couldn't fit it" }, (o) =>
        game.actions.fitShip(planet, part, count, o)
      )
    },
    unloadShip(planet, part, count) {
      const name = this.rules.parts[part].name
      return track({ doing: `Unloading ${count} × ${name}`, done: `${count} × ${name} unloaded`, failed: "Couldn't unload it" }, (o) =>
        game.actions.unloadShip(planet, part, count, o)
      )
    },
    fitPlanet(planet, part, count) {
      const name = this.rules.parts[part].name
      return track({ doing: `Installing ${count} × ${name}`, done: `${count} × ${name} installed`, failed: "Couldn't install it" }, (o) =>
        game.actions.fitPlanet(planet, part, count, o)
      )
    },
    fitMoons(planet, part, count) {
      const name = this.rules.parts[part].name
      return track({ doing: `Mounting ${count} × ${name} on the moons`, done: `${count} × ${name} on the moons`, failed: "Couldn't mount it" }, (o) =>
        game.actions.fitMoons(planet, part, count, o)
      )
    },
    buyParts(port, part, count) {
      const name = this.rules.parts[part].name
      return track({ doing: `Buying ${count} × ${name}`, done: `${count} × ${name} fitted`, failed: "Couldn't buy it" }, (o) =>
        game.actions.buyParts(port, part, count, o)
      )
    },
    repair(port) {
      return track({ doing: 'Booking repairs', done: 'Repaired: in the yard for a while', failed: "Couldn't repair" }, (o) =>
        game.actions.repair(port, o)
      )
    },
    /** Parks the ship at a free slot of an empty belt section and sets its drones mining (D93). */
    startMining(section, slot) {
      return track({ doing: 'Starting to mine', done: 'Mining: the holds fill as the drones work', failed: "Couldn't start mining" }, (o) =>
        game.actions.startMining(section, slot, o)
      )
    },
    stopMining() {
      return track({ doing: 'Stopping the drones', done: 'Mining done: the ore is aboard', failed: "Couldn't stop mining" }, (o) =>
        game.actions.stopMining(o)
      )
    },
    /** An asteroid's drone pool (D90): land mining drones, take them back aboard, set how many defend. */
    landDrones(body, count) {
      return track({ doing: `Landing ${count} drones`, done: `${count} drones landed`, failed: "Couldn't land the drones" }, (o) =>
        game.actions.landDrones(body, count, o)
      )
    },
    boardDrones(body, count) {
      return track({ doing: `Taking ${count} drones aboard`, done: `${count} drones aboard`, failed: "Couldn't take the drones aboard" }, (o) =>
        game.actions.boardDrones(body, count, o)
      )
    },
    setDefenseDrones(body, count) {
      return track({ doing: 'Setting the drones', done: `${count} drones defending`, failed: "Couldn't set the drones" }, (o) =>
        game.actions.setDefenseDrones(body, count, o)
      )
    },
    /** The built-in drones (D92): how many repair the ship; the rest mine. */
    assignDrones(repairing) {
      return track(
        { doing: 'Setting the drones to work', done: `${repairing} repairing, ${4 - repairing} mining`, failed: "Couldn't set the drones" },
        (o) => game.actions.assignDrones(repairing, o)
      )
    }
  }
})
