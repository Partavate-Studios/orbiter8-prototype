# What the chain gives us

Everything the newsroom knows comes from Orbiter 8's contracts on Polkadot Hub. This document lists what
they emit, how things are identified, how to read it, and what it costs at scale. Event names and
arguments are from `contracts/src/` as of 2026-11-29; the ABIs in `sdk/src/abi/` are the source of truth
when they differ.

## Reading it

- **The RPC.** Hub's Ethereum JSON-RPC (`eth-rpc`). For the testnet it's in `sdk/src/chain/networks.js`,
  with the contract addresses and `startBlock`, the block just before the deployment. Use `eth_getLogs`
  through ethers 6, as the SDK's `contracts.js` does.
- **Chunk size.** The testnet's RPC answers 100,000 blocks of logs per call (`logChunkBlocks` in
  `networks.js`, measured 2026-11-24: about 210,000 blocks in about 0.4 s). `queryChunked` in
  `sdk/src/event-log.js` reads in chunks and falls back to smaller ones when a node refuses.
- **One query per contract**, all events at once (no topic filter), then decode with the contract's ABI.
  Unknown topics are logged and skipped, not fatal: an upgraded contract may add events.
- **Upgrades.** The contracts are upgradeable proxies (OpenZeppelin), so an address keeps its history
  across an upgrade, but its events may change. Keep the ABI each block range was indexed with, and
  refresh the ABIs (`npm run abi` in `orbiter-client/`) as the client does.
- **Final blocks only** (`architecture.md`, "Indexer").
- **Timestamps.** Logs carry a block number, not a time. Read each block's timestamp once and cache it.

### Who did it: never `tx.from`

Moves are often sent by a **session key** (D41: `SessionStarted(pilot, key, expiry)`) or through the
Polkadot App's signer, so the transaction's sender may not be the pilot. The contracts resolve the actor
(`actorOf`) and put the **pilot's address in the event**. Always attribute from event arguments.

## Identities

| Thing | Identity | Notes |
|---|---|---|
| Pilot | Account address (lowercase) | One ship each. A call sign (unique, case-insensitive), changeable: `CallsignChanged`. |
| Ship | NFT `shipId` in `Ships` (ERC-721) | Named by its pilot; renamable (`ShipRenamed`). Its picture is `ShipArt.sol`, mirrored by `sdk/src/ship-art.js`. |
| Corporation | `uint8` | A pilot's corporation, changeable (`CorporationChanged`). Names and colors are in the client. |
| Star | Hex cell index, counted outward from Sol (`sdk/src/hex.js`) | "Star 1234" until named; named once by whoever qualifies (`Galaxy.Renamed`); `keeperOf(cell)` owns it. |
| Planet, asteroid section | `uint256` body ID encoding its cell (`BodyId.sol`, `sdk/src/body-id.js`) | A star's planets are derived from the seed (`sdk/src/system-gen.js`), never stored. |
| Moon, station | A body ID plus a part (`Claims.NAME_STATION` = 1, `NAME_MOON` + orbit 0–7) | Named by the planet's owner: `Claims.Named(id, part, name)`. |
| Deed | NFT in `Deeds` (ERC-721) | A planet's title. |
| Port | A body ID (a planet with a port) | `PortOpened(port, class, owner, opensAt, yardAt)`. |
| Good, part, building | Small integers | Names from `GoodAdded`, `PartAdded`, and the client's tables. |

**Sol is special.** Its nine worlds and stations belong to Minerva (`docs/backstory.md`): never claimable,
never besieged. Body IDs in cell 0 are Sol's (the contracts still call them "Federation" bodies, a
name the backstory has dropped: no Federation exists).

## The events, contract by contract

"News value" is a first guess at what each event is good for: **story** (can start one), **stat**
(feeds counters, baselines and leaderboards), **state** (keeps the world state current), **admin**
(the game's setup; reported only as "the rules changed", if at all).

### Pilots (`contracts/src/pilots/Pilots.sol`)

| Event | Meaning | News value |
|---|---|---|
| `Registered(pilot, shipId, callsign, shipName)` | A new pilot joins | story (milestones: the 100th pilot), stat |
| `ShipAccepted(pilot, shipId, corporation, shipName)` | A pilot takes their ship from a corporation | state, stat by corporation |
| `CallsignChanged(pilot, callsign)` | Call sign set or changed | state (aliases for search) |
| `CorporationChanged(pilot, corporation)` | Changed corporation | story (a defection, if it's notable), state |
| `ShipRenamed(pilot, shipId, name)` | Ship renamed | state |
| `Jumped(pilot, from, to, discovered)` | A jump; `discovered` if a first visit | stat (distance, activity) |
| `Traversed(pilot, blackHole, exit, discovered)` | Through a black hole | story (first crossing of a pair), stat |
| `CargoChanged`, `ColonistsChanged` | Holds changed | state |
| `BaysAdded`, `DroneBaysAdded`, `RangeChanged`, `LoadoutChanged` | Ship upgraded | state, stat |
| `DamageChanged(pilot, rangeLost, baysLost)` | Damage taken or repaired | state (with sieges) |
| `SessionStarted`, `SessionEnded` | Session keys | none: never publish |
| `Broadcast(pilot, message)` | **Chat**, at most 280 bytes. Only an event: nothing is stored. | quoted only, never by a model (`stories-and-reports.md`) |
| `CorporationsSet`, `StarterKitSet`, `DronesPerBaySet` | Setup | admin |

### Galaxy (`contracts/src/galaxy/Galaxy.sol`)

| Event | Meaning | News value |
|---|---|---|
| `Discovered(cell, explorer, scanRound)` | A star found by a scan | **story** (firsts, records, a frontier pushed outward), stat |
| `Arrived(cell, pilot, from)` | A ship arrives at a star (`cell` indexed) | stat; "who's here" for each star |
| `ScanResolved(cell, neighborStates)` | A scan's result | state |
| `BlackHolePaired(a, b)` | Two black holes linked | story (a new route), state |
| `Renamed(cell, name)` | A star named (once) | **story**, state |

### Claims (`contracts/src/planets/Claims.sol`)

| Event | Meaning | News value |
|---|---|---|
| `Claimed(planet, owner)` | A planet claimed | **story** (firsts, a whole system taken), stat |
| `Transferred(planet, from, to)` | Handed or sold to another pilot | story, state |
| `Named(id, part, name)` | Planet, station or moon named | story, state |
| `TuningSet` | Setup | admin |

### Planets (`contracts/src/planets/Planets.sol`)

| Event | Meaning | News value |
|---|---|---|
| `Recruited(pilot, colonists, credits)` | Colonists recruited at Earth | stat |
| `PeopleMoved(planet, pilot, people, population)` | Colonists landed or taken off | stat (population records) |
| `StockMoved(planet, good, units, stock)` | Goods stored or taken | stat |
| `BuildingStarted(planet, building, readyAt)` | Construction begun | story (first of its kind), stat |
| `PlanetSeized(planet, from, to, level)` | Taken in a siege | **story** |
| `CostSet`, `TuningSet` | Setup | admin |

### Battle (`contracts/src/battle/Battle.sol`)

| Event | Meaning | News value |
|---|---|---|
| `SiegeStarted(planet, attacker, owner)` | A siege begins | **story**, an ongoing one |
| `DefenderJoined(planet, pilot)` | Someone comes to defend | story update |
| `WornDown(planet, at)` | The defenses worn down | story update |
| `ClaimFiled(planet, attacker, completesAt)` | The attacker files a claim | story update (a countdown) |
| `ClaimFailed(planet, attacker)` | The claim fails | story update |
| `SiegeEnded(planet, attacker, captured, attackerRetreated)` | The end | story end |
| `DefensesChanged(planet, defenses)` | A planet's defenses changed | state |
| `TuningSet` | Setup | admin |

### Market (`contracts/src/market/Market.sol`)

| Event | Meaning | News value |
|---|---|---|
| `Traded(pilot, port, good, units, credits)` | A trade (units signed: buy or sell) | stat (volume, prices, the busiest ports), story (records) |
| `PortOpened(port, class, owner, opensAt, yardAt)` | A new port | story, state |
| `BaysBought`, `DroneBaysBought`, `RangeBought` | Upgrades bought at a port | stat |
| `GoodAdded`, `MixSet`, `TuningSet`, `TreasurySet` | Setup | admin |

### Factory, Armory, Repairs, Drones

| Event | Meaning | News value |
|---|---|---|
| `Factory.Ordered(planet, part, count, readyAt)` | Parts ordered from an autofactory | stat |
| `Factory.PartsMoved(planet, part, count, stored)` | Parts loaded or unloaded | state |
| `Factory.PartAdded`, `PartSet` | Setup | admin |
| `Armory.PartsBought(pilot, port, part, count, credits)` | Weapons or parts bought | stat (an arms race in a system) |
| `Armory.Repaired(pilot, port, until)` | Repaired at a yard | state |
| `Repairs.ConditionChanged(pilot, condition)` | Battle damage and repair state | state |
| `Repairs.DronesAssigned(pilot, repairing, mining)` | Drones set to work | state |
| `Drones.MiningStarted(pilot, section, slot, rate)`, `MiningStopped(pilot, section, units)` | Mining in a belt | stat (ore mined) |
| `Drones.PoolChanged(body, pilot, total, defense)` | A body's drone pool | state |
| `RatesSet`, `DroneRateSet` | Setup | admin |

### Tokens (`contracts/src/tokens/`)

| Event | Meaning | News value |
|---|---|---|
| `Credits.Transfer(from, to, value)` (ERC-20) | Credits minted, burned or moved | state: **every balance**, without reading balances; stat (wealth) |
| `Credits.DebtChanged(account, debt)` | Debt rose or was paid down | state, stat |
| `Credits.Cheated(to, amount)` | The admin's test-deployment cheat | **flag**: mark the pilot's numbers as boosted on test deployments; never on mainnet (removed before launch) |
| `Ships.Transfer`, `Deeds.Transfer` (ERC-721) | Ships and deeds minted or traded | state, story (a sold ship or deed) |

## Events aren't everything

Some of what reports need is never emitted, or is cheaper to read than to rebuild:

- **Derived data:** star traits (`sdk/src/traits.js`), planets (`system-gen.js`), belts (`belt-gen.js`),
  prices (`market.js`). Compute with the SDK.
- **Contract state at a block:** a siege's current numbers, a planet's buildings, a ship's condition.
  Read with `eth_call` at the block the story is about, through the SDK's `contracts.js`.
- **The seed and tuning:** read once per deployment and on each `TuningSet`.

Keep any reads at a fixed block, so a rebuild gives the same answer.

## Scale

Two cases to design for, both at once:

- **A quiet galaxy.** At launch, a handful of pilots, a few dozen events a day. Baselines mean nothing
  yet; firsts and records carry the news (`stories-and-reports.md`).
- **A crowded one.** Koda's example: 20,000 pilots. A rough guess per active pilot per day: 20 jumps,
  30 trades, a few dozen other events. At 5,000 active a day, that's a few hundred thousand events a
  day, about a gigabyte of rows a year in SQLite. Fine on Nomad. The indexer's reads scale with
  events, not pilots; the publisher's files are capped (`feed-format.md`), so the feed never grows with
  the player count.
