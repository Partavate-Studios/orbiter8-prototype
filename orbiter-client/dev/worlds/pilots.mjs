// The simulated pilots (dev/worlds/README.md): plain scripts playing real moves on the local chain, each
// with a role (roster.mjs). Two ways to run them:
// - growing a world (grow.mjs): many at once, quickly, while the chain's clock is warped ahead;
// - alongside a person (`WORLD=lived PILOTS=30 npm run local`, or this file run directly against a
//   started world): at a person's pace, in real time. They pick up where the world left them (their
//   planets, sieges), from the chain.
//
//   node dev/worlds/pilots.mjs     LOCAL_FILE=-8560 (the chain's deployment suffix)  COUNT=30  PACE_MS=15000
import { Contract, Interface, JsonRpcProvider } from 'ethers'
import { readFileSync, appendFileSync } from 'node:fs'
import { distance, disc, position } from '../../../sdk/src/hex.js'
import { buyCost, sellProceeds, fee, baysCost, MODE } from '../../../sdk/src/market.js'
import { timeOf } from '../../../sdk/src/drand.js'
import { fetchRound, flushDrandCache } from './drand-node.mjs'
import { CHAT, starName, seeded } from './roster.mjs'

const STAR = 2
const HOLE = 3
const EARTH = 2 // Sol's Earth: a yard and an armory
const MAX = 10n ** 15n
const GOODS = 8
const MINING_DRONE = 9
const PLANET_LINE = [1, 2, 3, 4, 5, 6]
const ASTEROID_LINE = [1, 2, 4, 6]
const BUILDING_NAMES = { 1: 'Citadel', 2: 'Colony', 3: 'Station', 4: 'Port', 5: 'Yards', 6: 'Armory', 7: 'Autofactory' }
const ASTEROID_NAMES = { 1: 'Platform', 2: 'Mine', 4: 'Port', 6: 'Armory' }
const GOOD_NAMES = ['water ice', 'metals', 'rare elements', 'helium-3', 'organics', 'silicon', 'equipment', 'electronics']
const ZERO = '0x0000000000000000000000000000000000000000'
const ABI_DIR = new URL('../../../sdk/src/abi/', import.meta.url)
const abi = (name) => JSON.parse(readFileSync(new URL(`${name}.json`, ABI_DIR), 'utf8'))
const NAMES = ['Galaxy', 'Pilots', 'Market', 'Credits', 'Planets', 'Claims', 'Battle', 'Armory', 'Drones', 'Repairs', 'Factory']
const INTERFACES = NAMES.map((n) => new Interface(abi(n)))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const isAsteroid = (id) => Math.floor(id / 256) % 256 === 1
const cellOf = (id) => Math.floor(id / 65536)

/** Why a move was refused, in a few words: the contract's error name, or ethers' message. */
function reason(error) {
  if (error?.revert?.name) return error.revert.name
  const data = error?.data ?? error?.info?.error?.data ?? error?.error?.data
  if (typeof data === 'string' && data.length >= 10) {
    for (const i of INTERFACES) {
      try {
        const parsed = i.parseError(data)
        if (parsed) return parsed.name
      } catch {
        // not this contract's
      }
    }
  }
  return String(error?.shortMessage ?? error?.message ?? error).slice(0, 80)
}

/**
 * A signer asking for well over the node's estimate: a move estimated before the clock warps settles
 * more time when it's mined (a planet's growth, a siege's rounds), so the client's 30% runs short here.
 */
function roomyGas(signer) {
  // (an unlocked account's JsonRpcSigner asks the provider for its estimate, not itself: so it's set here)
  const send = signer.sendTransaction.bind(signer)
  signer.sendTransaction = async (tx) => {
    if (tx.gasLimit == null) {
      const estimate = await signer.provider.estimateGas({ ...tx, from: signer.address })
      tx = { ...tx, gasLimit: (estimate * 16n) / 10n + 150_000n }
    }
    return send(tx)
  }
  return signer
}

function contracts(addresses, runner) {
  return Object.fromEntries(NAMES.map((n) => [n.toLowerCase(), new Contract(addresses[n.toLowerCase()], abi(n), runner)]))
}

/**
 * Runs `roster` until `world.stopping` is set. Options:
 * - deployment: { contracts }; provider: an ethers provider on the chain (its unlocked accounts sign);
 * - fast: true while growing (short pauses), false at a person's pace (PACE_MS);
 * - now(): the chain's time in seconds;
 * - log(line): where anomalies (failed moves) go.
 * Returns the world object: its `stats` count moves and failures as they happen.
 */
export async function runPilots({ deployment, provider, roster, fast = false, now, log = () => {}, paceMs = 15000 }) {
  const read = contracts(deployment.contracts, provider)
  const [economy, rules] = await Promise.all([loadEconomy(read), loadRules(read)])
  const world = {
    read,
    addresses: deployment.contracts,
    provider,
    economy,
    rules,
    fast,
    now,
    log,
    paceMs,
    stopping: false,
    paused: null, // a promise while the chain is stopped for a moment (world.mjs)
    inflight: 0,
    cells: new Map(), // cell → what the pilots know of it (region reads)
    owned: new Map(), // body → owner (lowercase)
    homes: new Set(), // stars a builder has taken as home
    solPorts: (await read.market.portIds(0)).map(Number),
    stats: { moves: {}, fails: {}, started: Date.now() },
    rand: seeded(Date.now() & 0xffffff)
  }
  await loadOwners(world)
  await readRegion(world, 0, 8)
  const pilots = []
  for (const entry of roster) pilots.push(new Pilot(world, entry, await provider.getSigner(entry.address ?? entry.account)))
  world.pilots = pilots
  world.done = Promise.all(pilots.map((p, i) => sleep(i * (fast ? 150 : 1500)).then(() => p.run()).catch((error) => log(JSON.stringify({ pilot: p.entry.callsign, stopped: reason(error) })))))
  return world
}

async function loadEconomy(read) {
  const [goods, tuning] = await Promise.all([read.market.goods(), read.market.tuning()])
  return {
    goods: goods.map((g) => ({ base: Number(g.base), spread: Number(g.spread) })),
    feeBps: Number(tuning.feeBps),
    bayBase: Number(tuning.bayBase),
    bayStep: Number(tuning.bayStep),
    rangePrices: tuning.rangePrices.map(Number)
  }
}

async function loadRules(read) {
  const ids = [1, 2, 3, 4, 5, 6, 7, 9, 10, 12, 14]
  const costs = await Promise.all(ids.map((b) => read.planets.costOf(b)))
  const [tuning, claims, dronesPerBay] = await Promise.all([read.planets.tuning(), read.claims.tuning(), read.pilots.dronesPerBay()])
  return {
    costs: Object.fromEntries(
      ids.map((b, i) => [
        b,
        {
          credits: Number(costs[i].credits),
          people: Number(costs[i].people),
          goods: costs[i].amounts.map((a, j) => [Number(costs[i].goods[j]), Number(a)]).filter(([, a]) => a > 0)
        }
      ])
    ),
    colonistPrice: Number(tuning.colonistPrice),
    colonyShare: Number(tuning.colonyShare),
    claimFee: Number(claims.claimFee),
    starNameFee: Number(claims.starNameFee),
    dronesPerBay: Number(dronesPerBay)
  }
}

/** Who owns what, from the claims' events (claims and seizures). */
async function loadOwners(world) {
  const claims = world.read.claims
  const [claimed, moved] = await Promise.all([claims.queryFilter(claims.filters.Claimed()), claims.queryFilter(claims.filters.Transferred())])
  for (const l of [...claimed, ...moved].sort((a, b) => a.blockNumber - b.blockNumber || a.index - b.index)) {
    const id = Number(l.args[0])
    world.owned.set(id, (l.fragment.name === 'Claimed' ? l.args[1] : l.args[2]).toLowerCase())
  }
  for (const [id] of world.owned) world.homes.add(cellOf(id))
}

/** Reads the galaxy around `center` into what the pilots know; returns the cells. */
async function readRegion(world, center, radius = 5) {
  const cells = (await world.read.galaxy.region(center, radius)).map((c) => ({
    cell: Number(c.cell),
    state: Number(c.state),
    visited: c.visited,
    scanned: c.scanned,
    scanRound: Number(c.scanRound),
    partner: Number(c.partner),
    discoverer: c.discoverer.toLowerCase(),
    named: c.named
  }))
  for (const c of cells) world.cells.set(c.cell, c)
  return cells
}

const charted = (c) => c && (c.state === STAR || c.state === HOLE)

class Pilot {
  constructor(world, entry, signer) {
    this.world = world
    this.entry = entry
    this.signer = roomyGas(signer)
    this.c = contracts(world.addresses, this.signer)
    this.role = entry.role
    this.rand = seeded((entry.account * 7919) ^ (Date.now() & 0xffff))
    this.lastChat = 0
    this.holdings = []
    this.home = null
    // an explorer's own direction outward, so explorers spread around the galaxy
    this.bearing = this.rand() * Math.PI * 2
  }

  get me() {
    return this.address
  }

  // ── plumbing ────────────────────────────────────────────────────────────────────────────────

  /** Sends a move and waits for it; counts it, or the failure and why. Returns the receipt or null. */
  async send(label, fn) {
    const stats = this.world.stats
    // the grower stops the chain now and then to shed its traces (world.mjs): wait for it
    while (this.world.paused) await this.world.paused
    this.world.inflight++
    try {
      const receipt = await (await fn()).wait()
      stats.moves[label] = (stats.moves[label] ?? 0) + 1
      return receipt
    } catch (error) {
      const why = reason(error)
      const key = `${label}: ${why}`
      stats.fails[key] = (stats.fails[key] ?? 0) + 1
      this.world.log(JSON.stringify({ t: new Date().toISOString(), chain: this.world.now(), pilot: this.entry.callsign, role: this.role, move: label, why }))
      return null
    } finally {
      this.world.inflight--
    }
  }

  async pause(scale = 1) {
    const ms = this.world.fast ? 300 + this.rand() * 1200 : this.world.paceMs * (0.5 + this.rand())
    await sleep(ms * scale)
  }

  async state() {
    const [p, balance, debt, cargo, free] = await Promise.all([
      this.world.read.pilots.pilotOf(this.me),
      this.world.read.credits.balanceOf(this.me),
      this.world.read.credits.debtOf(this.me),
      // (both refuse a pilot with no ship yet)
      this.world.read.pilots.cargoOf(this.me, GOODS).catch(() => new Array(GOODS).fill(0n)),
      this.world.read.pilots.freeBays(this.me).catch(() => 0n)
    ])
    const ship = p.ship
    const range = Number(ship.range)
    const lost = Number(ship.rangeLost)
    this.s = {
      registered: p.registered,
      shipId: Number(p.shipId),
      corporation: Number(p.corporation),
      cell: Number(ship.cell),
      range: range > lost + 1 ? range - lost : 1,
      fullRange: range,
      bays: Number(ship.bays) + Number(ship.droneBays),
      cargoBays: Number(ship.bays),
      droneBays: Number(ship.droneBays),
      colonists: Number(ship.colonists),
      loadout: ship.loadout,
      miningDrones: Number(ship.loadout.miningDrones),
      credits: Number(balance) - Number(debt),
      cargo: cargo.map(Number),
      free: Number(free)
    }
    return this.s
  }

  /** Galaxy chat, now and then: talkers often, the rest rarely, never more than once a while. */
  async chat(kind, vars = {}, chance = null) {
    const talker = this.entry.chat === 'talker'
    const p = chance ?? (talker ? 0.6 : 0.08)
    const gap = this.world.fast ? (talker ? 40_000 : 150_000) : talker ? 240_000 : 900_000
    if (this.rand() > p || Date.now() - this.lastChat < gap) return
    const lines = CHAT[kind]
    let text = lines[Math.floor(this.rand() * lines.length)]
    for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, v)
    if (/\{/.test(text)) return
    this.lastChat = Date.now()
    await this.send('broadcast', () => this.c.pilots.broadcast(text))
  }

  async starLabel(cell) {
    if (cell === 0) return 'Sol'
    const name = await this.world.read.galaxy.nameOf(cell).catch(() => '')
    return name || `star ${cell}`
  }

  // ── getting around ──────────────────────────────────────────────────────────────────────────

  /** Pending scans near `cells` whose rounds are out, up to three: sent along with every jump, as the client does. */
  async proofs(cells) {
    const published = Date.now() / 1000 - 2
    const pending = cells.filter((c) => c.visited && !c.scanned && timeOf(c.scanRound) <= published).sort((a, b) => a.scanRound - b.scanRound)
    const out = []
    for (const c of pending) {
      if (out.length >= 3) break
      const signature = await fetchRound(c.scanRound).catch(() => null)
      if (signature) out.push({ cell: c.cell, signature })
    }
    return out
  }

  async jump(to) {
    const cells = await readRegion(this.world, this.s.cell, 4)
    const proofs = await this.proofs(cells)
    const ok = await this.send('jump', () => this.c.pilots.jump(to, proofs))
    if (ok) this.s.cell = to
    return ok
  }

  async traverse() {
    const cells = await readRegion(this.world, this.s.cell, 4)
    const proofs = await this.proofs(cells)
    const ok = await this.send('traverse', () => this.c.pilots.traverse(proofs))
    if (ok) await this.state()
    return ok
  }

  /** The first hop of the shortest known route from here to `target` (black holes included), or null. */
  route(target) {
    const { cells } = this.world
    const start = this.s.cell
    const range = this.s.range
    const prev = new Map([[start, null]])
    const queue = [start]
    while (queue.length && prev.size < 6000) {
      const at = queue.shift()
      if (at === target) break
      const next = disc(at, range).filter((n) => n !== at && charted(cells.get(n)))
      const c = cells.get(at)
      if (c?.state === HOLE && c.partner) next.push(-c.partner - 1) // a traverse
      for (const n of next) {
        const cell = n < 0 ? -n - 1 : n
        if (prev.has(cell)) continue
        prev.set(cell, { from: at, traverse: n < 0 })
        queue.push(cell)
      }
    }
    if (!prev.has(target)) return null
    let at = target
    while (prev.get(at) && prev.get(at).from !== start) at = prev.get(at).from
    return { to: at, traverse: prev.get(at)?.traverse ?? false }
  }

  /** Flies toward `target`, a hop at a time, for at most `hops` moves. True once there. */
  async travel(target, hops = 30) {
    for (let i = 0; i < hops && !this.world.stopping; i++) {
      if (this.s.cell === target) return true
      await readRegion(this.world, this.s.cell, 6)
      const hop = this.route(target)
      if (hop?.traverse) {
        if (!(await this.traverse())) return false
      } else if (hop) {
        if (!(await this.jump(hop.to))) return false
      } else {
        // no known route: the charted star in range nearest the target, if it's nearer than here
        const here = distance(this.s.cell, target)
        const options = disc(this.s.cell, this.s.range)
          .filter((n) => n !== this.s.cell && charted(this.world.cells.get(n)))
          .sort((a, b) => distance(a, target) - distance(b, target))
        const best = options[0]
        if (best === undefined || distance(best, target) >= here) return false
        if (!(await this.jump(best))) return false
      }
      await this.pause(0.5)
    }
    return this.s.cell === target
  }

  // ── the run ─────────────────────────────────────────────────────────────────────────────────

  async run() {
    this.address = (await this.signer.getAddress()).toLowerCase()
    await this.state()
    if (!this.s.registered) {
      if (!(await this.send('register', () => this.c.pilots.register(this.entry.callsign)))) return
    }
    if (!this.s.shipId) {
      if (!(await this.send('accept job', () => this.c.pilots.acceptJob(this.entry.corporation, this.entry.ship)))) return
    }
    this.holdings = [...this.world.owned].filter(([, o]) => o === this.me).map(([id]) => id)
    if (this.holdings.length) this.home = cellOf(this.holdings[0])
    const step = { explorer: this.explore, builder: this.build, miner: this.build, trader: this.trade, raider: this.raid }[this.role]
    while (!this.world.stopping) {
      try {
        while (this.world.paused) await this.world.paused
        await this.state()
        await step.call(this)
      } catch (error) {
        const key = `${this.role} step: ${reason(error)}`
        this.world.stats.fails[key] = (this.world.stats.fails[key] ?? 0) + 1
        this.world.log(JSON.stringify({ t: new Date().toISOString(), pilot: this.entry.callsign, role: this.role, error: reason(error) }))
        await sleep(this.world.fast ? 2000 : 20000)
      }
      await this.pause()
    }
  }

  // ── at Sol's yard ───────────────────────────────────────────────────────────────────────────

  async buyBays(target) {
    const want = Math.min(250, target) - this.s.bays
    if (want <= 0 || this.s.cell !== 0) return
    const { bayBase, bayStep } = this.world.economy
    let n = want
    while (n > 0 && baysCost(bayBase, bayStep, this.s.bays, n) > this.s.credits * 0.5) n--
    if (n >= 5) await this.send('buy bays', () => this.c.market.buyBays(EARTH, n, MAX))
    await this.state()
  }

  /** Buys `units` of `good` at Sol's ports that sell it, as far as stock, bays and credits go. */
  async buyAtSol(good, units) {
    const capacity = Number(await this.world.read.market.capacity())
    const ids = this.world.solPorts
    const views = []
    for (let i = 0; i < ids.length; i += 5) views.push(...(await this.world.read.market.portViews(ids.slice(i, i + 5))))
    let left = units
    for (const v of views.sort(() => this.rand() - 0.5)) {
      const q = v.quotes[good]
      if (Number(q.mode) !== MODE.SELLS) continue
      // what credits allow, at a margin over the next unit's price (each unit costs a little more)
      const affordable = Math.floor(this.s.credits / (Number(q.price) * 1.5 + 1))
      const n = Math.min(left, capacity - Number(q.shortfall), this.s.free, affordable)
      if (n <= 0) continue
      if (await this.send('trade (buy for building)', () => this.c.market.trade(Number(v.port), [[good, n, MAX]]))) {
        left -= n
        this.s.free -= n
        this.s.credits -= n * Number(q.price) * 1.2
      }
      if (left <= 0) break
    }
    return units - left
  }

  // ── explorers ───────────────────────────────────────────────────────────────────────────────

  async explore() {
    const s = this.s
    // range first: farther jumps spread them faster
    if (s.fullRange < 3 && s.credits > this.world.economy.rangePrices[s.fullRange - 1] * 1.2) {
      if (s.cell === 0) return void (await this.send('buy range', () => this.c.market.buyRange(EARTH, MAX)))
      if (distance(0, s.cell) <= 3) return void (await this.travel(0, 6))
    }
    const cells = await readRegion(this.world, s.cell, 6)
    const here = this.world.cells.get(s.cell)
    if (here?.state === HOLE && this.rand() < 0.5) return void (await this.traverse())
    const options = disc(s.cell, s.range).filter((n) => n !== s.cell && charted(this.world.cells.get(n)))
    if (!options.length) {
      // every neighbor still uncharted: our scan decides them; send it once its round is out
      const proofs = await this.proofs(cells)
      if (proofs.length) await this.send('resolve scans', () => this.c.pilots.resolveScans(proofs))
      else await sleep(this.world.fast ? 1500 : 5000)
      return
    }
    const [bx, by] = [Math.cos(this.bearing), Math.sin(this.bearing)]
    const score = (n) => {
      const [x, y] = position(n)
      const c = this.world.cells.get(n)
      return (c.visited ? 0 : 60) + (x * bx + y * by) / 20 + this.rand() * 15
    }
    const to = options.sort((a, b) => score(b) - score(a))[0]
    const first = !this.world.cells.get(to).visited
    if (!(await this.jump(to))) return
    if (!first) return
    const label = `star ${to}`
    await this.chat('discover', { star: label }, 0.15)
    // a discoverer claims free in its first-claim window: now and then, a planet at a star it found
    if (this.rand() < 0.12 && (this.claims ?? 0) < 6) {
      const planets = await this.world.read.planets.system(to, 0)
      const free = planets.filter((p) => p.owner === ZERO)
      if (free.length) {
        const id = Number(free[Math.floor(this.rand() * free.length)].id)
        if (await this.send('claim (discoverer)', () => this.c.claims.claim(id))) {
          this.world.owned.set(id, this.me)
          this.claims = (this.claims ?? 0) + 1
        }
        if (this.rand() < 0.7 && (await this.world.read.claims.mayNameStar(to, this.me)).may && this.s.credits > this.world.rules.starNameFee) {
          await this.send('name star', () => this.c.claims.nameStar(to, starName(this.rand)))
        }
      }
    }
  }

  // ── builders and miners ─────────────────────────────────────────────────────────────────────

  /** A home star some way out with a free body to settle: a planet for builders, an asteroid for miners. */
  async chooseHome() {
    const miner = this.role === 'miner'
    const [lo, hi] = [2, 3 + Math.floor(this.rand() * 9)]
    const candidates = [...this.world.cells.values()]
      .filter((c) => c.state === STAR && c.cell !== 0 && !this.world.homes.has(c.cell))
      .map((c) => ({ c, d: distance(0, c.cell) }))
      .filter(({ d }) => d >= lo && d <= hi)
      .sort(() => this.rand() - 0.5)
      .slice(0, 8)
    for (const { c } of candidates) {
      const free = await this.freeBodies(c.cell, miner)
      if (free.length) {
        this.home = c.cell
        this.world.homes.add(c.cell)
        return true
      }
    }
    return false
  }

  /** Unclaimed bodies at a star: planets, or asteroids (the belt's sections that have one). */
  async freeBodies(cell, asteroids) {
    if (!asteroids) {
      const planets = await this.world.read.planets.system(cell, 0)
      return planets.filter((p) => p.owner === ZERO).map((p) => Number(p.id))
    }
    const ids = Array.from({ length: 8 }, (_, i) => cell * 65536 + 256 + i)
    const views = await Promise.all(ids.map((id) => this.world.read.planets.views([id], 0).then((v) => v[0], () => null)))
    return views.filter((v) => v && v.owner === ZERO).map((v) => Number(v.id))
  }

  /** The next building in a body's line and what it needs, or null when it's done (or busy). */
  nextFor(v) {
    const asteroid = isAsteroid(Number(v.id))
    const level = Number(v.level)
    if (Number(v.building) !== 0 && Number(v.readyAt) > this.world.now()) return null
    const line = asteroid ? ASTEROID_LINE : PLANET_LINE
    let b = line.find((x) => x > level)
    if (!b && !asteroid && !v.autofactory) b = 7
    if (!b) return null
    const cost = this.world.rules.costs[asteroid ? b + 8 : b]
    const people = b === 2 && !asteroid ? Math.ceil((Number(v.cap) * this.world.rules.colonyShare) / 100) : cost.people
    return { b, cost, people, name: (asteroid ? ASTEROID_NAMES : BUILDING_NAMES)[b] }
  }

  async build() {
    const s = this.s
    const miner = this.role === 'miner'
    if (!this.equipped) {
      // set up once at Sol: a big hold, and for some a gun or two to defend home with
      if (s.cell !== 0) return void (await this.travel(0, 20))
      await this.buyBays(miner ? 160 : 220)
      if (this.rand() < 0.4 && s.credits > 300_000) {
        await this.send('buy railgun', () => this.c.armory.buy(EARTH, 3, 1, MAX))
        await this.send('buy armor', () => this.c.armory.buy(EARTH, 5, 2, MAX))
      }
      this.equipped = true
      return
    }
    if (this.home === null && !(await this.chooseHome())) {
      // nowhere known yet: go look
      return void (await this.explore())
    }
    // under siege at home? fly home to add our guns, and say so
    const sieges = (await this.world.read.battle.siegesAt(this.home)).map(Number).filter((p) => this.holdings.includes(p))
    if (sieges.length) {
      await this.chat('besieged', { star: await this.starLabel(this.home) }, 0.7)
      if (this.s.loadout.railguns > 0n && s.cell !== this.home) return void (await this.travel(this.home, 6))
    }
    // a body to settle, if we have none, or everything we have is built or under way and we can afford more
    const views = this.holdings.length ? await this.world.read.planets.views(this.holdings, GOODS) : []
    const lost = views.filter((v) => v.owner.toLowerCase() !== this.me).map((v) => Number(v.id))
    if (lost.length) this.holdings = this.holdings.filter((id) => !lost.includes(id))
    const mine = views.filter((v) => v.owner.toLowerCase() === this.me)
    const plans = mine.map((v) => ({ v, next: this.nextFor(v) }))
    const open = plans.filter((p) => p.next)
    const maxHold = miner ? 4 : 3
    if (!mine.length || (!open.length && mine.length < maxHold && s.credits > 150_000)) {
      if (s.cell !== this.home) return void (await this.travel(this.home, 20))
      const free = await this.freeBodies(this.home, miner || (mine.length >= 2 && this.rand() < 0.5))
      if (!free.length) {
        this.home = null
        return
      }
      const id = free[0]
      if (await this.send(isAsteroid(id) ? 'claim asteroid' : 'claim planet', () => this.c.claims.claim(id))) {
        this.holdings.push(id)
        this.world.owned.set(id, this.me)
        // a settler names its home star when it may (and the star has none yet)
        const named = this.world.cells.get(this.home)?.named
        if (!named && this.rand() < 0.6 && (await this.world.read.claims.mayNameStar(this.home, this.me)).may && s.credits > this.world.rules.starNameFee * 2) {
          if (await this.send('name star', () => this.c.claims.nameStar(this.home, starName(this.rand)))) this.world.cells.get(this.home).named = true
        }
        await this.chat('claim', { star: await this.starLabel(this.home) })
      }
      return
    }
    // build whatever is ready to build (from anywhere)
    for (const { v, next } of open) {
      const stock = v.stock.map(Number)
      const ok = next.cost.goods.every(([g, a]) => stock[g] >= a) && Number(v.population) >= next.people && s.credits >= next.cost.credits
      if (ok && (await this.send(`build ${next.name}`, () => this.c.planets.build(Number(v.id), next.b)))) {
        await this.chat('build', { building: next.name, star: await this.starLabel(cellOf(Number(v.id))) }, 0.3)
        return
      }
    }
    // mining drones for a miner's asteroids with a Mine
    for (const v of mine) {
      if (!isAsteroid(Number(v.id)) || Number(v.level) < 2) continue
      const [total] = await this.world.read.drones.poolOf(Number(v.id))
      if (Number(total) >= 4) continue
      if (s.miningDrones > 0) {
        if (s.cell !== cellOf(Number(v.id))) return void (await this.travel(cellOf(Number(v.id)), 20))
        const n = Math.min(s.miningDrones, 4 - Number(total))
        await this.send('land mining drones', () => this.c.drones.land(Number(v.id), n))
        return
      }
      if (s.miningDrones === 0 && s.credits > 20_000) {
        if (s.cell !== 0) return void (await this.travel(0, 20))
        const room = s.droneBays * this.world.rules.dronesPerBay
        if (room < 4) await this.send('buy drone bays', () => this.c.market.buyDroneBays(EARTH, Math.ceil((4 - room) / this.world.rules.dronesPerBay), MAX))
        await this.send('buy mining drones', () => this.c.armory.buy(EARTH, MINING_DRONE, 4, MAX))
        return
      }
    }
    if (!open.length) {
      // all under way or done: trade a little while we wait
      if (this.rand() < 0.3) await this.chat('idle', {})
      return void (await this.tradeHere())
    }
    // what the next buildings need that isn't there yet, and what we carry of it: one star's bodies at a
    // time (a builder that moved home keeps its first planets), the least built first
    const workCell = cellOf(Number([...open].sort((a, b) => Number(a.v.level) - Number(b.v.level))[0].v.id))
    const work = open.filter(({ v }) => cellOf(Number(v.id)) === workCell)
    const need = new Array(GOODS).fill(0)
    let colonists = 0
    let credits = 0
    for (const { v, next } of work) {
      const stock = v.stock.map(Number)
      for (const [g, a] of next.cost.goods) need[g] += Math.max(0, a - stock[g])
      colonists += Math.max(0, next.people - Number(v.population))
      credits += next.cost.credits
    }
    const carrying = need.some((n, g) => n > 0 && s.cargo[g] > 0) || (colonists > 0 && s.colonists > 0)
    if (carrying) {
      if (s.cell !== workCell) return void (await this.travel(workCell, 20))
      for (const { v, next } of work) {
        const id = Number(v.id)
        const stock = v.stock.map(Number)
        for (const [g, a] of next.cost.goods) {
          const n = Math.min(Math.max(0, a - stock[g]), s.cargo[g])
          if (n > 0) {
            await this.send('deliver', () => this.c.planets.deliver(id, g, n))
            s.cargo[g] -= n
          }
        }
        const people = Math.min(Math.max(0, next.people - Number(v.population)), s.colonists)
        if (people > 0) {
          await this.send('land colonists', () => this.c.planets.land(id, people))
          s.colonists -= people
        }
      }
      return
    }
    if (s.credits < credits * 0.5 && s.credits < 30_000) return void (await this.tradeHere())
    // shopping at Sol
    if (s.cell !== 0) return void (await this.travel(0, 20))
    const people = Math.min(colonists, Math.floor(s.credits / 2 / this.world.rules.colonistPrice), (s.free - need.reduce((a, b) => a + b, 0) / 2) * 100)
    if (people >= 20) {
      if (await this.send('recruit colonists', () => this.c.planets.recruit(Math.floor(people)))) await this.state()
    }
    for (let g = 0; g < GOODS; g++) if (need[g] > 0 && this.s.free > 0) await this.buyAtSol(g, need[g])
  }

  // ── traders ─────────────────────────────────────────────────────────────────────────────────

  async trade() {
    const s = this.s
    // a roaming trader works pilots' ports some of the time; the rest stay at Sol
    const roamer = this.entry.account % 3 === 0
    if (s.cell === 0 && s.bays < 120) await this.buyBays(s.bays + 20)
    const traded = await this.tradeHere()
    if (traded) return
    if (roamer && this.rand() < 0.5) {
      const portStars = [...new Set([...this.world.owned.keys()].map(cellOf))].filter((c) => c !== s.cell && distance(s.cell, c) <= 6)
      const to = s.cell !== 0 && this.rand() < 0.5 ? 0 : portStars[Math.floor(this.rand() * portStars.length)]
      if (to !== undefined && (await this.world.read.market.portIds(to)).length) await this.travel(to, 8)
    } else if (s.cell !== 0 && !roamer) {
      await this.travel(0, 10)
    }
  }

  /** One trade at this star's ports: sell what one buys, buy what sells better at another here. True if traded. */
  async tradeHere() {
    const s = this.s
    const ids = (await this.world.read.market.portIds(s.cell)).map(Number)
    if (ids.length < 1) return false
    const capacity = Number(await this.world.read.market.capacity())
    const views = []
    for (let i = 0; i < ids.length; i += 5) views.push(...(await this.world.read.market.portViews(ids.slice(i, i + 5))))
    const ports = views.map((p) => ({ port: Number(p.port), quotes: p.quotes.map((q) => ({ mode: Number(q.mode), shortfall: Number(q.shortfall) })) }))
    const { goods, feeBps } = this.world.economy
    const buyTotal = (port, g, n) => {
      const c = buyCost(goods[g].base, goods[g].spread, capacity, port.quotes[g].shortfall, n)
      return c + fee(c, feeBps)
    }
    const sellTotal = (port, g, n) => {
      const c = sellProceeds(goods[g].base, goods[g].spread, capacity, port.quotes[g].shortfall, n)
      return c - fee(c, feeBps)
    }
    let best = null
    for (const port of ports) {
      const lines = []
      let value = 0
      let credits = Math.min(s.credits, 200_000)
      let free = s.free
      port.quotes.forEach((q, g) => {
        const n = Math.min(s.cargo[g], capacity - q.shortfall)
        if (q.mode !== MODE.BUYS || n <= 0) return
        const v = sellTotal(port, g, n)
        lines.push([g, -n, 0])
        value += v
        credits += v
        free += n
      })
      let buy = null
      port.quotes.forEach((q, g) => {
        if (q.mode !== MODE.SELLS) return
        for (const other of ports) {
          if (other.quotes[g].mode !== MODE.BUYS) continue
          let n = Math.min(free, capacity - q.shortfall, capacity - other.quotes[g].shortfall, 120)
          while (n > 0 && (buyTotal(port, g, n) > credits || sellTotal(other, g, n) <= buyTotal(port, g, n))) n = Math.floor(n * 0.8)
          const profit = n ? sellTotal(other, g, n) - buyTotal(port, g, n) : 0
          if (profit > (buy?.profit ?? 0)) buy = { g, n, profit }
        }
      })
      if (buy) {
        lines.push([buy.g, buy.n, MAX])
        value += buy.profit
      }
      if (lines.length && value > (best?.value ?? 0)) best = { port: port.port, lines, value, good: buy?.g ?? lines[0][0] }
    }
    if (!best) return false
    const ok = await this.send('trade', () => this.c.market.trade(best.port, best.lines))
    if (ok && this.s.cell === 0) await this.chat('trade', { good: GOOD_NAMES[best.good] }, 0.1)
    return Boolean(ok)
  }

  // ── raiders ─────────────────────────────────────────────────────────────────────────────────

  async raid() {
    const s = this.s
    const battle = this.world.read.battle
    const now = this.world.now()
    const attacking = Number(await battle.attackingOf(this.me))
    if (attacking) {
      const planet = attacking - 1
      const siege = await battle.preview(planet)
      const label = await this.starLabel(cellOf(planet))
      if (Number(siege.claimAt) && now >= Number(siege.claimAt)) {
        if (await this.send('complete claim', () => this.c.battle.completeClaim(planet))) {
          const owner = (await this.world.read.claims.ownerOf(planet)).toLowerCase()
          this.world.owned.set(planet, owner)
          if (owner === this.me) await this.chat('seized', { star: label }, 0.8)
        }
      } else if (Number(siege.wornAt) && !Number(siege.claimAt)) {
        await this.send('file claim', () => this.c.battle.fileClaim(planet))
      } else if (this.rand() < 0.2) {
        await this.send('advance siege', () => this.c.battle.advance(planet))
      } else {
        await sleep(this.world.fast ? 2000 : 30000)
      }
      return
    }
    // armed? (a fresh raider, or one whose guns were shot away)
    const condition = await this.world.read.repairs.conditionOf(this.me)
    if (Number(condition.dockedUntil) > now) return void (await sleep(this.world.fast ? 2000 : 30000))
    const l = s.loadout
    const armed = Number(l.railguns) + Number(l.missiles) > 0
    const hurt = Number(condition.armorLost) > 0 || Number(condition.railgunsOff) + Number(condition.missilesOff) > 0 || condition.retreated
    if (!armed || hurt) {
      if (s.cell !== 0) return void (await this.travel(0, 20))
      if (hurt) return void (await this.send('repair', () => this.c.armory.repair(EARTH)))
      await this.buyBays(140)
      await this.send('buy railguns', () => this.c.armory.buy(EARTH, 3, 2, MAX))
      await this.send('buy missile rack', () => this.c.armory.buy(EARTH, 4, 1, MAX))
      await this.send('buy armor', () => this.c.armory.buy(EARTH, 5, 4, MAX))
      await this.send('buy shields', () => this.c.armory.buy(EARTH, 6, 2, MAX))
      await this.send('buy repair bots', () => this.c.armory.buy(EARTH, 1, 2, MAX))
      return
    }
    // a target: another pilot's settled body, not at Sol, nearest first with some chance
    if (!this.target || this.world.owned.get(this.target) === this.me) {
      const options = [...this.world.owned]
        .filter(([id, o]) => o !== this.me && cellOf(id) !== 0)
        .map(([id]) => id)
        .sort((a, b) => distance(s.cell, cellOf(a)) - distance(s.cell, cellOf(b)) + (this.rand() - 0.5) * 8)
      for (const id of options.slice(0, 6)) {
        const [v] = await this.world.read.planets.views([id], 0)
        const [siege] = await battle.siegeOf(id)
        if (Number(v.level) >= 1 && siege.attacker === ZERO) {
          this.target = id
          break
        }
      }
      if (!this.target) return void (await this.tradeHere())
    }
    const cell = cellOf(this.target)
    if (s.cell !== cell) {
      if (!(await this.travel(cell, 12))) this.target = null
      return
    }
    if (await this.send('lay siege', () => this.c.battle.attack(this.target))) await this.chat('siege', { star: await this.starLabel(cell) }, 0.5)
    else this.target = null
  }
}

// ── alongside a person: `node dev/worlds/pilots.mjs` ────────────────────────────────────────────

if (import.meta.url === `file://${process.argv[1]}`) {
  const suffix = process.env.LOCAL_FILE ?? ''
  const deployment = JSON.parse(readFileSync(new URL(`../local-deployment${suffix}.json`, import.meta.url), 'utf8'))
  if (!deployment.world) {
    console.error('This chain was not started from a saved world (WORLD=<name> npm run local): its pilots come from the world.')
    process.exit(1)
  }
  const { readWorld } = await import('./worlds.mjs')
  const all = readWorld(deployment.world).pilots
  const count = Math.min(all.length, Number(process.env.COUNT ?? 30))
  // every few, so the roles stay mixed
  const roster = Array.from({ length: count }, (_, i) => all[Math.floor((i * all.length) / count)])
  const provider = new JsonRpcProvider(deployment.rpc, undefined, { staticNetwork: true, pollingInterval: 1000 })
  const logFile = new URL(`./.live${suffix}.log`, import.meta.url).pathname
  const log = (line) => appendFileSync(logFile, line + '\n')
  log(JSON.stringify({ t: new Date().toISOString(), started: count, world: deployment.world }))
  const world = await runPilots({
    deployment,
    provider,
    roster,
    fast: false,
    paceMs: Number(process.env.PACE_MS ?? 15000),
    now: () => Math.floor(Date.now() / 1000),
    log
  })
  const stop = () => {
    world.stopping = true
    flushDrandCache()
    log(JSON.stringify({ t: new Date().toISOString(), stopped: true, moves: world.stats.moves, fails: world.stats.fails }))
    setTimeout(() => process.exit(0), 200)
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
  setInterval(() => log(JSON.stringify({ t: new Date().toISOString(), moves: world.stats.moves })), 300_000)
}
