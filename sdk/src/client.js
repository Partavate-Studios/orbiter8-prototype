// The game client: connects to a wallet, keeps a plain copy of the game state up to date as blocks
// arrive, and offers every player action. Framework-free: the stores mirror what it reports
// (stores/game-bindings.js), and the screens draw from them. The state and actions keep the shapes
// the screens were built on (player, system, events), plus the pilot's own (sessions, planets, battle).
//
// Moves send published pending scans along (D21) and go through the session key while one is live
// (D41), so neither needs its own wallet approval.
import { parseEther } from 'ethers'
import { connectWallet, getSession } from './chain/wallet'
import { getNativeBalance, waitForTransaction } from './chain/rpc'
import { networkFor } from './chain/networks'
import { createBlockWatcher } from './sync'
import { pendingRegistration, rememberPending, forgetPending } from './pending'
import { createGame, STATE, REGION_RADIUS } from './contracts'
import { timeOf } from './drand'
import { distance } from './hex'
import { starTraits, genesisName } from './traits'
import { planet as derivePlanet, planetCount, looks, moonName, planetName } from './system-gen'
import { portNames, buyCost, sellProceeds, fee, baysCost, MODE, isSolStation } from './market'
import { SESSION_HOURS, loadKey, saveKey, forgetKey, newKey, keySigner, sweep } from './session-key'
import { shipCandidates } from './crowd'
import { createEventLog } from './event-log'
import { tradesSinceArrival } from './game/docking'
import { hasBelt, outsidePlanet, section as beltSection, dust, asteroidName, COMPOSITION_NAMES, SECTIONS } from './belt-gen'
import { cellOf, indexOf, bodyId, KIND } from './body-id'
import { readLeaderboard } from './leaderboard'

/** A trade line's price limit allows this much movement since the prices were read (B23). */
export const SLIPPAGE = 0.02
/** How far back events are kept: recent trades (docking), chat, registrations; and the siege feed. */
const LOOKBACK_BLOCKS = 20_000
const FEED_LOOKBACK_BLOCKS = 50_000
/**
 * And at most this many of each kind, the latest (sdk/event-log.js `most`): a busy galaxy fits tens of
 * thousands of trades in the window. A pilot whose last trade or arrival is older than these is placed
 * as if it weren't known (at the star, or a planet of theirs).
 */
const EVENTS_KEPT = 2000
/** How many ships a star system shows at most: the player's own and the most recently active (Koda, 2026-12-20). */
export const SHIPS_SHOWN = 20
/** How much more recent (in blocks) another pilot must be to take a shown ship's place among them. */
const SHOWN_HEAD_START_BLOCKS = 600
/** Where an unregistered player's view sits: Sol. */
const SOL = 0
/** Planets.sol's name parts. */
const NAME = { PLANET: 0, STATION: 1, MOON: 2 }
const BUILDING_NAMES = ['', 'Citadel', 'Colony', 'Station', 'Port', 'Yards', 'Armory', 'Autofactory']

/** What an unnamed star is called: "Star 1234", by its cell (a black hole: "Black Hole 1234"). */
export const unnamed = (cell, blackHole = false) => `${blackHole ? 'Black Hole' : 'Star'} ${cell}`

/** The system view draws stars 1–6 in size (Sol 4); star traits run 0.25–1. */
const starSize = (cell, size) => (cell === SOL ? 4 : Math.max(1, Math.min(6, Math.round(1 + ((size - 0.25) / 0.75) * 5))))

/** Events as the HUD and the chat menu read them (returnValues). */
const asEvent = (hash, block, returnValues) => ({ transactionHash: hash, blockNumber: block, returnValues })

/** Bays in use, as Pilots.sol counts them: cargo, people (100 a bay), fitted parts (D59) and damaged bays. */
/** Cargo bays in use: cargo, colonists, parts and damage (drones live in drone bays, D91). */
export function usedBays(ship) {
  const l = ship.loadout
  const parts = l.repairBots * 5 + l.armor * 10 + l.shields * 20
  return ship.cargo + Math.ceil(ship.colonists / 100) + parts + ship.baysLost
}

/** Bays at a yard, cargo or drone: each costs more the more bays of both kinds a ship has (Market.sol baysCost). */
export const baysQuoteFor = (tuning, bays, count) => baysCost(tuning.bayBase, tuning.bayStep, bays, count)
/** Every bay a ship has, cargo and drone (Pilots.MAX_BAYS caps it). */
export const totalBays = (ship) => ship.bays + (ship.droneBays ?? 0)
/** Drones a ship has room for: Pilots.dronesPerBay a drone bay. */
export const droneRoom = (ship, dronesPerBay = 1) => (ship.droneBays ?? 0) * dronesPerBay

/** The next range upgrade's price, or null at full range. */
export const rangeQuoteFor = (tuning, range) => (range >= 4 ? null : tuning.rangePrices[range - 1])

/** Parts at an armory: Sol's stations (planets' and asteroids') at twice their cost, a pilot's Armory at one and a half. */
export const partPriceFor = (rules, port, part, count) => {
  const unit = rules.parts[part].credits
  return isSolStation(port) ? unit * 2 * count : Math.floor((unit * 3 * count) / 2)
}

/**
 * What stands between a planet (sdk/contracts.js toPlanet) and a building: [] when it can start now.
 * @param {{ rules: object, economy: object, credits: number }} context
 */
export function missingFor({ rules, economy, credits }, planet, building) {
  const cost = rules.buildings[building]
  const missing = []
  if (planet.building) missing.push('another building under way')
  if (building <= 6 && building !== planet.level + 1) missing.push(`a ${BUILDING_NAMES[building - 1]} first`)
  if (building === 7 && (planet.level < 2 || planet.autofactory))
    missing.push(planet.autofactory ? 'already built' : 'a Colony first')
  const people = building === 2 ? Math.ceil((planet.cap * cost.people) / 100) : cost.people
  if (planet.population < people) missing.push(`${people.toLocaleString()} people`)
  for (const [good, amount] of cost.goods) {
    if ((planet.stock[good] ?? 0) < amount) missing.push(`${amount} ${economy.goods[good].name.toLowerCase()} in storage`)
  }
  if (credits < cost.credits) missing.push(`${cost.credits.toLocaleString()} credits`)
  return missing
}

export function createGameClient() {
  const state = {
    chainId: 0,
    account: null,
    balance: '0',
    contracts: null,
    blockNumber: 0,
    player: null,
    events: null,
    system: null,
    systemProgress: 0,
    loading: { player: false, system: false },
    // the pilot's own
    universe: null,
    economy: null,
    rules: null,
    /** the raw pilot (sdk/contracts.js pilot()), null before loading, false if unregistered */
    pilot: null,
    credits: 0,
    cargo: [],
    /** planets the pilot owns, anywhere (their deeds) */
    deeds: 0,
    /** the stars where the pilot owns planets, and how many: cell → count (read when the deed count changes) */
    ownedAt: new Map(),
    /** the ids of the planets the pilot owns (read with ownedAt) */
    ownedPlanets: [],
    ports: [],
    planets: [],
    sieges: [],
    condition: null,
    defenses: {},
    factories: {},
    feed: [],
    /** the live session key: { key, expiry }, or null */
    session: null,
    /** the pilot's next scan: { cell, readyAt, status }, or null (scheduleScan) */
    scan: null,
    /** the galaxy map: cell number → cell, and star names by cell */
    cells: new Map(),
    names: {},
    loadedCenters: [],
    /** call signs by address (lowercase), for everyone met so far: discoverers, owners, attackers */
    callsigns: {}
  }
  const listeners = new Set()
  const notify = (change) => listeners.forEach((listener) => listener(change, state))
  const setLoading = (what, isLoading) => {
    state.loading[what] = isLoading
    notify('loading')
  }

  let network = null
  let game = null // the wallet's
  let keyGame = null // the session key's
  let keyWallet = null
  /** Rolling windows of events (sdk/event-log.js): read in chunks, then only what's new. */
  let logs = null
  let pilots = [] // every registered pilot's address
  let pilotsBlock = -1 // the block the registrations were read up to (the deployment's, less one, to start)
  let discovered = 0 // stars discovered so far, galaxy-wide (plus Sol: the count the title shows)
  let discoveredBlock = -1
  let leaderboard = null
  const callsignOf = new Map() // every pilot's call sign, from the events (game.callsignsSince)
  let callsignsBlock = -1

  /** Reads the registrations and discoveries since the last read, so each refresh reads only what's new. */
  async function countPilotsAndStars() {
    const [fresh, found] = await Promise.all([game.pilotsSince(pilotsBlock), game.discoveriesSince(discoveredBlock)])
    if (fresh.pilots.length) pilots = [...new Set([...pilots, ...fresh.pilots])]
    pilotsBlock = fresh.toBlock
    discovered += found.count
    discoveredBlock = found.toBlock
  }

  const MAX_TIME_BETWEEN_RELOADS_MS = 2 * 60 * 1000
  /**
   * Reloads for other pilots' moves come at most this often (ms). In a busy galaxy something changes
   * every block, and a reload every 2 s (the whole system, every ship's data) made Firefox warn that
   * the page was slowing it (Koda, 2026-12-23, 30 pilots playing). The player's own moves reload at once.
   */
  const MIN_TIME_BETWEEN_RELOADS_MS = 8000
  let lastReload = 0
  let reloadLater = null
  const reloadSoon = () => {
    const wait = lastReload + MIN_TIME_BETWEEN_RELOADS_MS - Date.now()
    if (wait <= 0) return client.refresh()
    reloadLater ??= setTimeout(() => {
      reloadLater = null
      client.refresh()
    }, wait)
  }
  /** The reload under way, and the one to run after it (client.refresh). */
  let refreshing = null
  let queuedRefresh = null
  const watcher = createBlockWatcher({
    watchedAddresses: () => (network ? Object.values(network.contracts) : []),
    onBlock: (blockNumber, gameChanged) => {
      state.blockNumber = blockNumber
      notify('block')
      if (gameChanged || Date.now() - lastReload > MAX_TIME_BETWEEN_RELOADS_MS) reloadSoon()
    }
  })

  const attempt = async (what, refresh) => {
    try {
      await refresh()
    } catch (error) {
      notify({ error, what })
    }
  }

  const sessionLive = () => Boolean(state.session && state.session.expiry * 1000 > Date.now() + 60_000)

  /** Reads the call signs of `addresses` not yet known, into state.callsigns. */
  async function learnCallsigns(addresses) {
    const unknown = [...new Set(addresses.filter((a) => a && !(a in state.callsigns)))]
    if (!unknown.length) return
    const found = await game.callsigns(unknown)
    for (const a of unknown) state.callsigns[a] = found[a] || ''
  }
  /** Who signs moves: the session key while it's live, otherwise the wallet. */
  const mover = () => (sessionLive() && keyGame ? keyGame : game)
  const proofs = () => game.proofsFor([...state.cells.values()])

  // ── scans: recorded as soon as drand publishes their round (D21) ─────────────────────────────

  /** The pilot's own discoveries still waiting for their scan. */
  const ownPending = () =>
    [...state.cells.values()].filter((c) => c.visited && !c.scanned && c.discoverer === state.account)
  let scanTimer = null
  /** The deed count ownedAt was read for. */
  let ownedFor = null
  /** Scans the pilot declined in the wallet: not asked again until something changes. */
  const declinedScans = new Set()
  /**
   * Plans the next scan: `state.scan` is { cell, readyAt (ms), status: 'waiting' | 'due' } for the one
   * at the ship's star (or the soonest), or null; when its round is out, subscribers hear 'scanDue'
   * and record it (stores/game-bindings.js), silently through a session key, else with one approval.
   */
  function scheduleScan() {
    clearTimeout(scanTimer)
    const pending = ownPending().filter((c) => !declinedScans.has(c.cell))
    if (!pending.length || !state.pilot) {
      if (state.scan) {
        state.scan = null
        notify('scan')
      }
      return
    }
    // Shown: the scan at the ship's star, else the soonest. Timed: the soonest of all, so a scan left
    // behind at another star is recorded when its round is out, not when the next one's is.
    const soonest = pending.sort((a, b) => a.scanRound - b.scanRound)[0]
    const shown = pending.find((c) => c.cell === state.pilot.ship.cell) ?? soonest
    state.scan = { cell: shown.cell, readyAt: timeOf(shown.scanRound) * 1000, status: 'waiting' }
    notify('scan')
    // A moment after the round is due, so the relays have it.
    scanTimer = setTimeout(scanDue, Math.max(0, timeOf(soonest.scanRound) * 1000 - Date.now()) + 1200)
  }
  async function scanDue() {
    if (!state.scan) return
    const ready = await game.proofsFor(ownPending())
    if (!ready.length) {
      scanTimer = setTimeout(scanDue, 3000) // not on the relays yet
      return
    }
    state.scan = { ...state.scan, status: 'due' }
    notify('scanDue')
  }
  const ship = () => state.pilot?.ship

  // ── an old call sign held in the browser (before 2026-11-19 both names registered in one move)
  const releaseCallsign = () => {
    try {
      localStorage.removeItem(`o8.callsign.${state.chainId}.${state.account}`)
    } catch {
      // nothing kept
    }
  }

  // ── reading ───────────────────────────────────────────────────────────────────────────────

  /** The player as the screens read it, from the pilot. */
  function playerShape() {
    const p = state.pilot
    const avatar = {
      registered: Boolean(p),
      name: p ? p.callsign : '',
      shipId: p ? p.shipId : 0,
      credits: state.credits,
      ship: { name: null, location: null, orbit: null, holds: null, cargo: [], usedHolds: 0, owner: null }
    }
    if (p) {
      avatar.ship = {
        name: p.ship.name,
        location: p.ship.cell,
        orbit: dockedAt(state.account, p.ship.cell),
        holds: p.ship.bays,
        cargo: [...state.cargo],
        usedHolds: usedBays(p.ship),
        range: Math.max(1, p.ship.range - p.ship.rangeLost),
        baseRange: p.ship.range,
        rangeLost: p.ship.rangeLost,
        baysLost: p.ship.baysLost,
        colonists: p.ship.colonists,
        loadout: p.ship.loadout,
        owner: state.account
      }
    }
    return { goods: state.economy.goods.map((g) => g.name), avatarCount: pilots.length, starSystemCount: starCount(), avatar }
  }
  const starCount = () => discovered + 1

  /**
   * The planet a pilot's ship is drawn at, at the star `cell` (the contracts keep no orbit, B18), or null
   * for the star itself. The planet of what the pilot last did there since arriving: a trade at its port,
   * or a move in a siege on it (laying one, wearing one down, joining a defense); failing those, a planet
   * of their own there, their home. Only a pilot who has just arrived and done nothing yet orbits the
   * star (Koda, 2026-12-23: ships gathered round the sun, since only trades placed them).
   */
  let trades = []
  /** The ships drawn at the star last loaded: they keep their places (loadSystem). */
  let shown = { cell: null, ids: new Set() }
  /** pilot (lowercase) → the block of their latest arrival anywhere, and the planets owned at the loaded star */
  let arrivedAt = new Map()
  let homes = new Map()
  const SIEGE_MOVES = new Set(['SiegeStarted', 'DefenderJoined', 'WornDown', 'ClaimFiled'])
  function dockedAt(address, cell) {
    const pilot = String(address).toLowerCase()
    let traded = null
    for (let i = trades.length - 1; i >= 0; i--) {
      if (String(trades[i].sender).toLowerCase() !== pilot) continue
      if (cellOf(trades[i].port) === cell) traded = trades[i]
      break
    }
    const since = arrivedAt.get(pilot) ?? -1
    let besieged = null
    for (let i = state.feed.length - 1; i >= 0; i--) {
      const e = state.feed[i]
      if (e.block < since) break
      if (e.who === pilot && SIEGE_MOVES.has(e.event) && cellOf(e.planet) === cell) {
        besieged = e
        break
      }
    }
    if (traded && (!besieged || traded.block >= besieged.block)) return traded.port
    if (besieged) return besieged.planet
    // (the player's own ship comes in at the star, and goes where they take it)
    if (pilot === String(state.account).toLowerCase()) return null
    // null, not 0: Mercury is planet 0
    return homes.get(pilot) ?? null
  }

  async function loadPilot() {
    state.pilot = (await game.pilot(state.account)) ?? false
    // Not registered, or registered with no ship yet (the job not accepted): nothing aboard to read
    if (!state.pilot || !state.pilot.shipId) {
      Object.assign(state, { credits: 0, cargo: [], condition: null, deeds: 0, session: null, ownedAt: new Map(), ownedPlanets: [] })
      ownedFor = null
      keyGame = keyWallet = null
      return
    }
    releaseCallsign()
    const goods = state.economy.goods.length
    const [credits, cargo, condition, deeds] = await Promise.all([
      game.balance(state.account),
      game.cargo(state.account, goods),
      game.condition(state.account),
      game.deedCount(state.account)
    ])
    Object.assign(state, { credits, cargo, condition, deeds })
    // Where they are: read again only when the count changes (a claim, a loss), not every refresh.
    if (deeds !== ownedFor) {
      ownedFor = deeds
      const ids = deeds ? await game.ownedPlanets(state.account).catch(() => []) : []
      const at = new Map()
      for (const id of ids) at.set(cellOf(id), (at.get(cellOf(id)) ?? 0) + 1)
      state.ownedAt = at
      state.ownedPlanets = ids.map(Number)
      notify('cells')
    }
    resumeSession()
  }

  /** A key saved before its session's transaction landed waits this long to be honoured on chain. */
  const PENDING_KEY_MS = 10 * 60 * 1000

  /**
   * Picks up a session key this browser started earlier, if it's still the pilot's live one. A key
   * whose session is over (expired, ended or replaced) is forgotten and its gas money swept back; one
   * saved moments ago, whose transaction may still be on its way, is left to land.
   */
  function resumeSession() {
    keyGame = keyWallet = null
    state.session = null
    const stored = state.pilot && loadKey(state.chainId, state.account)
    if (!stored) return
    const onChain = state.pilot.session
    const live = onChain && stored.address === onChain.key && onChain.expiry * 1000 > Date.now()
    if (!live) {
      if (stored.pending && Date.now() - stored.pending < PENDING_KEY_MS) return
      forgetKey(state.chainId, state.account)
      reclaim(stored)
      return
    }
    if (stored.pending) saveKey(state.chainId, state.account, { ...stored, pending: undefined })
    keyWallet = keySigner(stored.privateKey, network.rpc[0])
    keyGame = createGame(keyWallet, network.contracts, {
      startBlock: network.startBlock,
      logChunk: network.logChunkBlocks
    })
    state.session = { key: stored.address, expiry: onChain.expiry }
  }

  /** Reads the region around `center` unless a loaded region already covers it (or `force`). */
  async function loadAround(center, force = false) {
    const covered = state.loadedCenters.some((c) => distance(c, center) <= REGION_RADIUS / 2)
    if (covered && !force) return
    const cells = await game.region(center)
    const next = new Map(state.cells)
    for (const c of cells) next.set(c.cell, c)
    state.cells = next
    if (!covered) state.loadedCenters.push(center)
    // Names change (Claims.nameStar), so a forced read fetches the named stars' names again.
    await Promise.all([
      ...cells
        .filter((c) => c.named && (force || !(c.cell in state.names)))
        .map(async (c) => (state.names[c.cell] = await game.nameOf(c.cell))),
      // and the discoverers' call signs, for the map's card
      learnCallsigns(cells.map((c) => c.discoverer))
    ])
    notify('cells')
  }

  /** How a star looks (sdk/traits.js): its spectral class, color, size and place off the grid. */
  function traitsOf(cell) {
    const isStar = (c) => state.cells.get(c)?.state === STATE.STAR
    return starTraits(state.universe?.seed, cell, genesisName(cell, isStar))
  }

  /** A planet anywhere by its id, unnamed (sdk/system-gen.js planetName): for screens about other stars. */
  function derivedPlanetName(id) {
    const cell = cellOf(id)
    const seed = state.universe?.seed
    if (!seed) return 'a planet'
    const classes = Array.from({ length: planetCount(seed, cell) }, (_, body) => derivePlanet(seed, cell, body).class)
    return planetName(cell, indexOf(id), classes)
  }

  /** A star's name as given (genesis or a player, Claims.nameStar), else "Star 1234" by its cell. */
  function starName(cell) {
    return state.names[cell] || unnamed(cell, state.cells.get(cell)?.state === STATE.BLACK_HOLE)
  }

  /** The star the view shows: the ship's, or Sol before there is one. */
  const viewCell = () => (state.pilot ? state.pilot.ship.cell : SOL)

  /** The star system as the screens read it (sdk/system.js buildSystem), from derived planets, ports and pilots. */
  async function loadSystem(onProgress) {
    const cell = viewCell()
    const seed = state.universe.seed
    const goods = state.economy.goods.length
    // Re-read every time: visits and scans change the cells (a stale map never sends its scans).
    await loadAround(cell, true)
    onProgress(10)
    const star = state.cells.get(cell)
    // The block each pilot was last seen doing something (a trade, an arrival), for choosing whose ships show.
    const lastSeen = new Map()
    const seen = (address, block) => {
      const pilot = String(address).toLowerCase()
      if ((lastSeen.get(pilot) ?? -1) < block) lastSeen.set(pilot, block)
    }
    // The recent events: who traded and arrived where (and joined: new ships start at Sol).
    const recent = game.blockNumber().then(async (latest) => {
      const [all, arrivals, joined] = await Promise.all([logs.trades.update(latest), logs.arrivals.update(latest), logs.registrations.update(latest)])
      for (const event of all) seen(event.sender, event.block)
      for (const event of arrivals) seen(event.pilot, event.block)
      for (const event of joined) seen(event.pilot, event.block)
      return { all, arrivals }
    })
    const keeperRead = game.keeperOf(cell)
    const siegesRead = game.siegesAt(cell)
    // Whose ships to read (sdk/crowd.js): everyone in a quiet galaxy; in a crowded one, who the events place here.
    const shipsRead = Promise.all([recent, keeperRead, siegesRead]).then(async ([{ arrivals }, keeper, sieges]) => {
      const { read, more } = shipCandidates({ cell, pilots, arrivals, lastSeen, always: [state.account, keeper, ...sieges.map((s) => s.attacker)] })
      return { ships: await game.shipsAt(cell, read), more }
    })
    const [planets, ports, sieges, { ships: everyone, more: moreShips }, recentTrades, keeper, naming, capacity] = await Promise.all([
      star?.state === STATE.STAR ? game.system(cell, goods, planetCount(seed, cell)) : [],
      game.portsAt(cell),
      siegesRead,
      shipsRead,
      // A trade docks its pilot only if it came after the pilot's latest arrival (docking.js).
      recent.then(({ all, arrivals }) => tradesSinceArrival(all, arrivals)),
      keeperRead,
      state.pilot ? game.mayNameStar(cell, state.account) : { may: false, becomesOwner: false },
      // The capacity grows as pilots register; a stale one makes stocks (capacity - shortfall) go
      // negative, which flips buying and selling in the trade menu.
      game.marketCapacity()
    ])
    state.economy = { ...state.economy, capacity }
    trades = recentTrades
    arrivedAt = new Map()
    for (const a of (await recent).arrivals) arrivedAt.set(String(a.pilot).toLowerCase(), a.block)
    homes = new Map()
    for (const p of planets) if (p.owner && !homes.has(String(p.owner).toLowerCase())) homes.set(String(p.owner).toLowerCase(), p.id)
    // A busy star can hold any number of parked ships (Sol, in time, thousands). The system shows the
    // player's own and the SHIPS_SHOWN most recently active; the rest are there but not drawn.
    // Ships already shown here keep their place over ones a little more recently active, so they don't
    // warp out and in as pilots take turns being the latest (Koda: ships came and went round the sun).
    const shownBefore = shown.cell === cell ? shown.ids : new Set()
    const ranked = everyone
      .map((ship) => ({ ship, mine: ship.address === state.account, at: (lastSeen.get(ship.address) ?? -1) + (shownBefore.has(ship.shipId) ? SHOWN_HEAD_START_BLOCKS : 0) }))
      .sort((a, b) => b.mine - a.mine || b.at - a.at || b.ship.shipId - a.ship.shipId)
    const here = ranked.slice(0, SHIPS_SHOWN).map(({ ship }) => ship)
    shown = { cell, ids: new Set(here.map((ship) => ship.shipId)) }
    // the ships here that aren't drawn: read but past SHIPS_SHOWN, and those the events place here unread
    const shipsNotShown = ranked.length - here.length + moreShips
    onProgress(50)
    const names = await Promise.all(planets.map((p) => (p.owner ? game.namesOf(p.id) : null)))
    const mine = planets.filter((p) => p.owner === state.account)
    await Promise.all(
      mine.map(async (p) => {
        state.defenses[p.id] = await game.defenses(p.id)
        if (p.autofactory || p.building === 7) state.factories[p.id] = await game.factoryAt(p.id)
      })
    )
    // Other pilots' armories sell only what their Autofactory has finished (Armory.buy takes the
    // parts from the factory's store), so an armory's stock is read too.
    const armories = planets.filter((p) => p.owner && p.owner !== state.account && p.level >= 6 && p.autofactory)
    await Promise.all(armories.map(async (p) => (state.factories[p.id] = await game.factoryAt(p.id))))
    Object.assign(state, { planets, ports, sieges })
    onProgress(80)

    const avatarNames = Object.fromEntries(here.map((s) => [s.address, s.callsign]))
    const owners = [...new Set(planets.map((p) => p.owner).filter(Boolean))].filter((a) => !(a in avatarNames))
    if (star?.discoverer && !(star.discoverer in avatarNames)) owners.push(star.discoverer)
    if (keeper && keeper !== network.contracts.galaxy.toLowerCase() && !(keeper in avatarNames)) owners.push(keeper)
    Object.assign(avatarNames, await game.callsigns(owners))
    for (const [a, name] of Object.entries(avatarNames)) if (name) state.callsigns[a] = name

    const name = starName(cell)
    const data = {
      id: cell,
      starName: name,
      starSize: starSize(cell, traitsOf(cell).size),
      spectral: star?.state === STATE.BLACK_HOLE ? null : traitsOf(cell).spectral,
      birthTime: star?.discoveredAt ?? 0,
      discoveredBy: star?.discoverer ?? 0,
      neighborIds: [],
      neighbors: {},
      planetIds: planets.map((p) => p.id),
      planets: {},
      shipIds: here.map((s) => s.shipId),
      ships: {},
      shipsNotShown,
      avatarNames,
      recentTrades: trades.map((t) => ({ sender: t.sender, planetId: t.port })),
      // for the screens that show them
      cell: star ?? null,
      blackHole: star?.state === STATE.BLACK_HOLE,
      sieges,
      // its owner (null for none; "federation" for the Federation's) and whether the pilot may name it
      keeper: keeper === network.contracts.galaxy.toLowerCase() ? 'federation' : keeper,
      mayName: naming.may,
      namingOwns: naming.becomesOwner,
      named: Boolean(state.names[cell])
    }

    // Neighbors: every star and black hole the ship can reach from here (the galaxy map shows the rest).
    const reach = state.pilot ? Math.max(1, state.pilot.ship.range - state.pilot.ship.rangeLost) : 1
    const nearby = [...state.cells.values()]
      .filter((c) => (c.state === STATE.STAR || c.state === STATE.BLACK_HOLE) && c.cell !== cell)
      .filter((c) => distance(cell, c.cell) <= reach)
      .sort((a, b) => distance(cell, a.cell) - distance(cell, b.cell) || a.cell - b.cell)
    nearby.forEach((c, i) => {
      data.neighborIds.push(c.cell)
      data.neighbors[i] = {
        id: c.cell,
        exists: true,
        name: starName(c.cell),
        distance: distance(cell, c.cell),
        blackHole: c.state === STATE.BLACK_HOLE
      }
    })

    const portAt = new Map(ports.map((p) => [p.port, p]))
    const classes = planets.map((p) => p.class)
    planets.forEach((p, index) => {
      const look = looks(seed, cell, p.body)
      const given = names[index]
      const pname = given?.planet || planetName(cell, p.body, classes)
      const owner = p.owner ?? 0
      const port = portAt.get(p.id)
      const planet = {
        id: String(p.id),
        name: pname,
        star: cell,
        size: p.size,
        class: p.class,
        rings: look.rings,
        orbitSpeed: look.orbitSpeed,
        owner,
        hasMoons: [0, 1, 2, 3, 4, 5, 6, 7].map((j) => look.moons.some((m) => m.orbit === j)),
        hasStation: Boolean(port),
        // Sol's nine are the Federation's (D49): nobody claims them
        federation: cell === SOL,
        moons: {},
        station: {},
        // the planet as the contracts have it, with its siege and defenses
        info: { ...p, siege: sieges.find((s) => s.planet === p.id) ?? null, defenses: state.defenses[p.id] ?? null }
      }
      for (const m of look.moons) {
        planet.moons[m.orbit] = {
          id: String(m.orbit),
          name: given?.moons[m.orbit] || m.name || moonName(pname, m.orbit),
          planet: String(p.id),
          size: m.size,
          class: m.class,
          orbitSpeed: m.orbitSpeed,
          owner
        }
      }
      if (port) {
        planet.station = {
          id: String(p.id),
          name: given?.station || (cell === SOL ? portNames(p.id).station : `${pname} Station`),
          size: look.stationSize,
          orbitSpeed: 1,
          owner,
          yard: port.yard,
          armory: cell === SOL ? isSolStation(p.id) : p.level >= 6,
          autofactory: cell !== SOL && Boolean(p.autofactory),
          goods: stationGoods(port)
        }
      }
      data.planets[p.body] = planet
    })

    data.belt = star?.state === STATE.STAR && hasBelt(seed, cell) ? await loadBelt(cell, seed, goods, portAt, planets.length) : null
    const beltOwners = (data.belt?.sections ?? []).map((s) => s.owner).filter((a) => a && !(a in avatarNames))
    if (beltOwners.length) Object.assign(avatarNames, await game.callsigns([...new Set(beltOwners)]))

    for (const s of here) {
      data.ships[s.shipId] = {
        id: s.shipId,
        name: s.name,
        location: cell,
        orbit: dockedAt(s.address, cell),
        owner: s.address,
        fitted: s.fitted ?? null
      }
    }
    return data
  }

  /** A port's goods, for the trade menu (sdk/game/trade.js): what it sells or buys, how many, and the price curve. */
  /**
   * The star's belt (D67-D73): each of its eight sections, an asteroid as the contracts have it (its
   * owner, line, people, storage, port and drone pool) or empty space with its six mining slots.
   */
  async function loadBelt(cell, seed, goods, portAt, planetCount) {
    const withAsteroid = Array.from({ length: SECTIONS }, (_, i) => i).filter((i) => beltSection(seed, cell, i).asteroid)
    const [views, mine] = await Promise.all([game.belt(cell, goods, withAsteroid), state.pilot ? game.mining(state.account) : null])
    const viewOf = new Map(views.map((v) => [v.id, v]))
    const sections = await Promise.all(
      Array.from({ length: SECTIONS }, async (_, index) => {
        const id = bodyId(cell, KIND.ASTEROID, index)
        const s = beltSection(seed, cell, index)
        if (!s.asteroid) {
          const slots = await game.miningSlots(id).catch(() => [])
          const d = dust(seed, cell, index)
          return { index, id, asteroid: false, dust: d, dustName: COMPOSITION_NAMES[d], slots }
        }
        const view = viewOf.get(id) ?? null
        const owner = view?.owner ?? 0
        const [names, pool] = await Promise.all([
          owner ? game.namesOf(id) : null,
          owner ? game.dronePool(id) : { total: 0, defense: 0, room: 0 }
        ])
        const name = names?.planet || asteroidName(cell, index, s.composition)
        const port = portAt.get(id)
        return {
          index,
          id,
          asteroid: true,
          name,
          composition: s.composition,
          compositionName: COMPOSITION_NAMES[s.composition],
          size: s.size,
          owner,
          federation: cell === SOL,
          info: view ? { ...view, pool } : null,
          station: port
            ? {
                name: names?.station || (cell === SOL ? portNames(id).station : `${name} Station`),
                // Sol's are the Federation's, fully built (yard and armory; their level stays 0 on chain)
                yard: port.yard,
                armory: cell === SOL || view.level >= 6,
                goods: stationGoods(port)
              }
            : null
        }
      })
    )
    return { outsidePlanet: outsidePlanet(seed, cell, planetCount), planetCount, sections, mining: mine }
  }

  function stationGoods(port) {
    const { goods, capacity, tuning } = state.economy
    return port.quotes
      .map((q, id) => ({ q, id }))
      .filter(({ q }) => q.mode !== MODE.NONE)
      .map(({ q, id }) => ({
        id,
        name: goods[id].name,
        mode: q.mode === MODE.SELLS ? 'sells' : 'buys',
        // sells: units on offer; buys: units the port will take (never below none)
        stock: Math.max(0, capacity - q.shortfall),
        price: q.price,
        curve: { base: goods[id].base, spread: goods[id].spread, capacity, shortfall: q.shortfall, feeBps: tuning.feeBps }
      }))
  }

  async function loadEvents() {
    const latest = await game.blockNumber()
    const [registrations, broadcasts] = await Promise.all([
      logs.registrations.update(latest),
      logs.broadcasts.update(latest)
    ])
    return {
      avatarEvents: registrations.map((r) => asEvent(r.hash, r.block, { _owner: r.pilot, _name: r.callsign })),
      shipEvents: registrations.map((r) => asEvent(r.hash, r.block, { _owner: r.pilot, _name: r.shipName })),
      tradeEvents: trades.map((t) =>
        asEvent(t.hash, 0, { _sender: t.sender, _planetId: t.port, _good: t.good, _units: t.units })
      ),
      chatEvents: broadcasts.map((b) => asEvent(b.hash, b.block, { _sender: b.sender, _message: b.message }))
    }
  }

  // ── moving ──────────────────────────────────────────────────────────────────────────────────

  /** How long a landed move waits for the reload that shows it before reporting done anyway. */
  const MOVE_REFRESH_WAIT_MS = 15_000
  /** Sends a move (with proofs for published scans) from the session key or the wallet, then reloads. */
  async function move(send, options) {
    const published = await proofs()
    let receipt
    try {
      receipt = await send(published, mover(), options)
    } catch (error) {
      // The session ended on chain (another browser ended or replaced it, or it ran out): the wallet
      // sends the move instead, and the key's gas money comes home.
      if (error.revertName !== 'BadSession' || mover() === game) throw error
      dropSession()
      receipt = await send(published, game, options)
    }
    // The move has landed: wait a little for the reload that shows it, but not on a slow network.
    await Promise.race([client.refresh(), new Promise((resolve) => setTimeout(resolve, MOVE_REFRESH_WAIT_MS))])
    return receipt
  }

  /** Forgets the session key in use: the chain no longer honours it. Its gas money is swept back. */
  function dropSession() {
    const stored = loadKey(state.chainId, state.account)
    keyGame = keyWallet = null
    state.session = null
    forgetKey(state.chainId, state.account)
    if (stored) reclaim(stored)
    notify('pilot')
  }

  /** Sends a key's leftover gas money back to the wallet, in the background. */
  async function reclaim(stored) {
    try {
      await sweep(keySigner(stored.privateKey, network.rpc[0]), state.account)
    } catch (error) {
      console.warn('Returning gas money failed:', error)
    }
  }

  /** Credits for a trade line now: cost with fee for a purchase, proceeds after fee for a sale. */
  function lineValue(port, good, units) {
    const quote = port.quotes[good]
    const g = state.economy.goods[good]
    const { capacity } = state.economy
    const { feeBps } = state.economy.tuning
    if (units > 0) {
      const cost = buyCost(g.base, g.spread, capacity, quote.shortfall, units)
      return cost + fee(cost, feeBps)
    }
    const proceeds = sellProceeds(g.base, g.spread, capacity, quote.shortfall, -units)
    return proceeds - fee(proceeds, feeBps)
  }
  const portFor = (planetId) => {
    const port = state.ports.find((p) => p.port === Number(planetId))
    if (!port) throw new Error('There is no port there')
    return port
  }
  const baysQuote = (count) => baysQuoteFor(state.economy.tuning, totalBays(ship()), count)
  const rangeQuote = () => rangeQuoteFor(state.economy.tuning, ship().range)
  const partPrice = (port, part, count) => partPriceFor(state.rules, port, part, count)

  const actions = {
    /** Registers the call sign with Minerva: the first of joining's two moves (Koda, 2026-11-19). */
    async createAvatar(name, options) {
      if (await game.callsignOwner(name)) throw new Error('That call sign is taken.')
      const receipt = await game.register(name, options)
      releaseCallsign()
      await client.refresh()
      return receipt
    },
    /**
     * Accepts the pilot job: names the ship, which mints it, and joins a corporation (`options.corporation`,
     * 1-based; the first if not given). The second move; when it lands the pilot wakes in Earth's orbit.
     */
    async launchShip(name, options = {}) {
      const receipt = await game.acceptJob(options.corporation ?? 1, name, options)
      await client.refresh()
      return receipt
    },
    moveTo(cell, options) {
      return move((p, by, o) => by.jump(Number(cell), p, o), options)
    },
    sendChat(message, options) {
      return move((p, by, o) => by.broadcast(message, o), options)
    },
    /** Claims a planet, then names it (with a session key, neither asks the wallet). */
    async claimPlanet(planetId, name, options) {
      let receipt = null
      try {
        receipt = await move((p, by, o) => by.claim(Number(planetId), o), options)
      } catch (error) {
        // Already ours: an earlier claim landed but the screen hadn't caught up. Name it all the same.
        if (error.revertName !== 'AlreadyClaimed' || (await game.ownerOf(Number(planetId))) !== state.account) throw error
        await client.refresh()
      }
      // The planet is the pilot's either way: a name that doesn't take can be given from its card.
      if (name)
        await move((p, by) => by.renamePlanet(Number(planetId), NAME.PLANET, name)).catch((error) =>
          console.warn('Naming the planet failed:', error.shortMessage ?? error.message)
        )
      return receipt
    },
    /** Starts a building on the planet (the building line, D57). */
    buildStation(planetId, building, options) {
      return move((p, by, o) => by.build(Number(planetId), Number(building), o), options)
    },
    /** Trades at a planet's port: `lines` is [{ good, units }] (+ buy, - sell). Sales go first, to free bays. */
    trade(planetId, lines, options) {
      const port = portFor(planetId)
      const priced = [...lines]
        .filter((l) => l.units !== 0)
        .sort((a, b) => a.units - b.units)
        .map(({ good, units }) => {
          const value = lineValue(port, good, units)
          const limit = units > 0 ? Math.ceil(value * (1 + SLIPPAGE)) : Math.floor(value * (1 - SLIPPAGE))
          return { good, units, limit }
        })
      return move((p, by, o) => by.trade(port.port, priced, o), options)
    },
    buyHolds(planetId, amount, options) {
      return move((p, by, o) => by.buyBays(Number(planetId), amount, baysQuote(amount), o), options)
    },
    buyDroneBays(planetId, amount, options) {
      return move((p, by, o) => by.buyDroneBays(Number(planetId), amount, baysQuote(amount), o), options)
    },
    rename({ type, objectId, parentId, name }, options) {
      switch (type) {
        case 'star':
          return move((p, by, o) => by.nameStar(viewCell(), name, o), options)
        case 'planet':
          return move((p, by, o) => by.renamePlanet(Number(objectId), NAME.PLANET, name, o), options)
        case 'station':
          return move((p, by, o) => by.renamePlanet(Number(objectId), NAME.STATION, name, o), options)
        case 'moon':
          return move((p, by, o) => by.renamePlanet(Number(parentId), NAME.MOON + Number(objectId), name, o), options)
        case 'ship':
          return move((p, by, o) => by.renameShip(name, o), options)
      }
    },

    // ── and the rest ──
    buyRange(planetId, options) {
      return move((p, by, o) => by.buyRange(Number(planetId), rangeQuote(), o), options)
    },
    traverse(options) {
      return move((p, by, o) => by.traverse(p, o), options)
    },
    resolveScans(options) {
      return move(async (p, by, o) => (p.length ? by.resolveScans(p, o) : null), options)
    },
    changeCallsign(callsign, options) {
      return move((p, by, o) => by.changeCallsign(callsign, o), options)
    },
    recruit(count, options) {
      return move((p, by, o) => by.recruit(count, o), options)
    },
    land(planet, count, options) {
      return move((p, by, o) => by.land(Number(planet), count, o), options)
    },
    board(planet, count, options) {
      return move((p, by, o) => by.board(Number(planet), count, o), options)
    },
    deliver(planet, good, units, options) {
      return move((p, by, o) => by.deliver(Number(planet), good, units, o), options)
    },
    collect(planet, good, units, options) {
      return move((p, by, o) => by.collect(Number(planet), good, units, o), options)
    },
    order(planet, part, count, options) {
      return move((p, by, o) => by.order(Number(planet), part, count, o), options)
    },
    attack(planet, options) {
      return move((p, by, o) => by.attack(Number(planet), o), options)
    },
    joinDefense(planet, options) {
      return move((p, by, o) => by.joinDefense(Number(planet), o), options)
    },
    advanceSiege(planet, options) {
      return move((p, by, o) => by.advance(Number(planet), o), options)
    },
    fileClaim(planet, options) {
      return move((p, by, o) => by.fileClaim(Number(planet), o), options)
    },
    completeClaim(planet, options) {
      return move((p, by, o) => by.completeClaim(Number(planet), o), options)
    },
    withdraw(planet, options) {
      return move((p, by, o) => by.withdraw(Number(planet), o), options)
    },
    fitShip(planet, part, count, options) {
      return move((p, by, o) => by.fitShip(Number(planet), part, count, o), options)
    },
    unloadShip(planet, part, count, options) {
      return move((p, by, o) => by.unloadShip(Number(planet), part, count, o), options)
    },
    fitPlanet(planet, part, count, options) {
      return move((p, by, o) => by.fitPlanet(Number(planet), part, count, o), options)
    },
    fitMoons(planet, part, count, options) {
      return move((p, by, o) => by.fitMoons(Number(planet), part, count, o), options)
    },
    buyParts(port, part, count, options) {
      return move((p, by, o) => by.buyParts(Number(port), part, count, partPrice(port, part, count), o), options)
    },
    repair(port, options) {
      return move((p, by, o) => by.repair(Number(port), o), options)
    },
    startMining(section, slot, options) {
      return move((p, by, o) => by.startMining(Number(section), Number(slot), o), options)
    },
    stopMining(options) {
      return move((p, by, o) => by.stopMining(o), options)
    },
    landDrones(body, count, options) {
      return move((p, by, o) => by.landDrones(Number(body), count, o), options)
    },
    boardDrones(body, count, options) {
      return move((p, by, o) => by.boardDrones(Number(body), count, o), options)
    },
    setDefenseDrones(body, count, options) {
      return move((p, by, o) => by.setDefenseDrones(Number(body), count, o), options)
    },
    assignDrones(repairing, options) {
      return move((p, by, o) => by.assignDrones(Number(repairing), o), options)
    },
    /** One wallet approval: a new key may make moves for SESSION_HOURS, with gas money sent along. */
    async startSession(options) {
      const key = newKey()
      const expiry = Math.floor(Date.now() / 1000) + SESSION_HOURS * 3600
      // Saved before it's sent: a reload while the wallet or the chain still has it would otherwise
      // lose the key, and the gas money sent to it. resumeSession picks it up once it lands.
      const previous = loadKey(state.chainId, state.account)
      saveKey(state.chainId, state.account, { ...key, expiry, pending: Date.now() })
      let receipt
      try {
        receipt = await game.startSession(key.address, expiry, parseEther(network.sessionFunds ?? '0.2'), options)
      } catch (error) {
        // Declined or refused: nothing on chain knows this key.
        if (previous) saveKey(state.chainId, state.account, previous)
        else forgetKey(state.chainId, state.account)
        throw error
      }
      saveKey(state.chainId, state.account, { ...key, expiry })
      // The contract ended the previous session: its key's gas money comes home.
      if (previous && previous.address !== key.address) reclaim(previous)
      await client.refresh()
      return receipt
    },
    /** Ends the session from the key itself (no wallet popup) and sends its leftover gas money home. */
    async endSession(options) {
      let receipt
      const stored = loadKey(state.chainId, state.account)
      if (keyGame) {
        try {
          receipt = await keyGame.endSession(options)
        } catch (error) {
          // The key can't end it (its session is already over on chain, or it has no gas): the wallet can.
          console.warn('Ending the session from its key failed:', error.shortMessage ?? error.message)
          receipt = await game.endSession(options)
        }
      } else {
        receipt = await game.endSession(options)
      }
      forgetKey(state.chainId, state.account)
      keyGame = keyWallet = null
      if (stored) await reclaim(stored)
      await client.refresh()
      return receipt
    }
  }

  /** Both joining moves are remembered while in flight, so a reload can pick up the wait. */
  const remembered = (kind, send) => async (name, options = {}) => {
    const { chainId, account } = state
    try {
      return await send(name, {
        ...options,
        onSent: (hash) => {
          rememberPending(chainId, account, { kind, hash, name, sentAt: Date.now() })
          options.onSent?.(hash)
        }
      })
    } finally {
      forgetPending(chainId, account)
    }
  }
  actions.createAvatar = remembered('callsign', actions.createAvatar)
  actions.launchShip = remembered('ship', actions.launchShip)

  const client = {
    state,
    actions,

    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    async connect(wallet) {
      await connectWallet(wallet)
      await client.useSession()
    },

    /** Takes up the wallet session already open (sdk/chain/wallet.js). */
    async useSession() {
      const session = getSession()
      state.chainId = session.chainId
      state.account = session.account.toLowerCase()
      notify('connected')
      state.balance = await getNativeBalance()
      notify('connected')
    },

    /** Binds the contracts on the connected network. Resolves false if the game isn't deployed there. */
    async bindContracts() {
      network = networkFor(state.chainId)
      if (!network) return false
      const { signer, provider } = getSession()
      if ((await provider.getCode(network.contracts.pilots)) === '0x') return false
      game = createGame(signer, network.contracts, { startBlock: network.startBlock, logChunk: network.logChunkBlocks })
      state.contracts = { ...network.contracts }
      const startBlock = network.startBlock ?? 0
      pilotsBlock = discoveredBlock = callsignsBlock = startBlock - 1
      callsignOf.clear()
      logs = {
        trades: createEventLog({ read: game.trades, lookback: LOOKBACK_BLOCKS, startBlock, most: EVENTS_KEPT }),
        arrivals: createEventLog({ read: game.arrivals, lookback: LOOKBACK_BLOCKS, startBlock, most: EVENTS_KEPT }),
        broadcasts: createEventLog({ read: game.broadcasts, lookback: LOOKBACK_BLOCKS, startBlock, most: EVENTS_KEPT }),
        registrations: createEventLog({ read: game.registrations, lookback: LOOKBACK_BLOCKS, startBlock, most: EVENTS_KEPT }),
        feed: createEventLog({ read: game.siegeEvents, lookback: FEED_LOOKBACK_BLOCKS, startBlock, most: 2 * EVENTS_KEPT })
      }
      ;[state.universe, state.economy, state.rules] = await Promise.all([
        game.universe(),
        game.economy(),
        game.planetRules(),
        countPilotsAndStars()
      ])
      notify('contracts')
      return true
    },

    checkForNewBlock() {
      return watcher.check()
    },

    async getLeaderboard({ refresh = false } = {}) {
      const fresh = leaderboard && Date.now() - leaderboard.loadedAt < 60_000
      if (!fresh || refresh) {
        await countPilotsAndStars()
        const players = await readLeaderboard(game, pilots)
        leaderboard = { players, loadedAt: Date.now() }
      }
      return leaderboard
    },

    pendingRegistration() {
      return state.account ? pendingRegistration(state.chainId, state.account) : null
    },

    async resumeRegistration() {
      const pending = client.pendingRegistration()
      if (!pending) return
      try {
        await waitForTransaction(pending.hash)
      } finally {
        forgetPending(state.chainId, state.account)
        await client.refreshPlayer()
      }
    },

    /** The corporations a pilot may join: { names (id = index + 1), switchFee } (Pilots.corporations). */
    async corporations() {
      return game ? game.corporations() : { names: [], switchFee: 0 }
    },

    /** Every call sign in use, lowercased. */
    async listCallsigns() {
      if (!game) return null
      // (from the events, read only since last time: a call per pilot was 20,000 calls in a crowded galaxy)
      const fresh = await game.callsignsSince(callsignsBlock)
      for (const { pilot, callsign } of fresh.names) callsignOf.set(pilot, callsign)
      callsignsBlock = fresh.toBlock
      return new Set([...callsignOf.values()].map((c) => c.toLowerCase()))
    },

    async refreshBalance() {
      state.balance = await getNativeBalance()
      notify('balance')
    },

    /**
     * Reloads everything: one reload at a time. A request made during one runs once more after it,
     * so a move that lands mid-reload is read, and the caller gets the reload that includes it.
     */
    refresh() {
      if (refreshing) {
        if (!queuedRefresh) {
          queuedRefresh = refreshing.then(() => {
            queuedRefresh = null
            return client.refresh()
          })
        }
        return queuedRefresh
      }
      lastReload = Date.now()
      clearTimeout(reloadLater)
      reloadLater = null
      refreshing = Promise.all([client.refreshPlayer(), client.refreshEvents()])
        .then(() => client.refreshSystem())
        .finally(() => {
          refreshing = null
        })
      return refreshing
    },

    refreshPlayer() {
      setLoading('player', true)
      return attempt('player', async () => {
        await countPilotsAndStars()
        await loadPilot()
        state.player = playerShape()
        notify('player')
        notify('pilot')
      }).finally(() => setLoading('player', false))
    },

    refreshEvents() {
      return attempt('events', async () => {
        state.events = await loadEvents()
        notify('events')
        // newest first
        state.feed = await logs.feed
          .update(await game.blockNumber())
          .then((events) => [...events].reverse())
          .catch(() => state.feed)
        await learnCallsigns(state.feed.map((e) => e.who)).catch(() => {})
        notify('feed')
      })
    },

    refreshSystem() {
      if (state.loading.system) return Promise.resolve()
      setLoading('system', true)
      state.systemProgress = 1
      notify('systemProgress')
      return attempt('system', async () => {
        state.system = await loadSystem((percent) => {
          state.systemProgress = percent
          notify('systemProgress')
        })
        // The docked planet comes from the trades just read.
        if (state.player) state.player = playerShape()
        notify('player')
        notify('system')
        scheduleScan()
      }).finally(() => setLoading('system', false))
    },

    /** The pilot declined recording a scan: don't ask again for it until the next change. */
    scanDeclined(cell) {
      declinedScans.add(cell)
      scheduleScan()
    },

    // ── reads for the pilot's screens ─────────────────────────────────────────────────────────

    /** Reads the galaxy map's region around `center` (the map view calls this as the player pans). */
    loadAround,
    starName,
    traitsOf,
    derivedPlanetName,
    /** Any pilot as the chain has them (call sign, corporation, ship with its loadout), or null if they haven't registered. */
    async pilotOf(address) {
      return game ? game.pilot(address) : null
    },
    /** A pilot's call sign, if the client has met them, else null. */
    callsignOf(address) {
      return state.callsigns[address] || null
    },
    previewScan(cell) {
      const c = state.cells.get(cell)
      if (!c || !c.visited || c.scanned) return null
      return game.previewScan(cell, c.scanRound)
    },
    sessionLive,
    lineValue,
    baysQuote,
    rangeQuote,
    partPrice,
    usedBays,
    missingFor(planet, building) {
      return missingFor(state, planet, building)
    },
    /** How many planets circle a star, and each one's derived traits (for the map's previews). */
    planetsOf(cell) {
      const n = planetCount(state.universe.seed, cell)
      return Array.from({ length: n }, (_, body) => derivePlanet(state.universe.seed, cell, body))
    }
  }
  return client
}

export { STATE, BUILDING_NAMES }

/** The app's one game client. */
export const game = createGameClient()
