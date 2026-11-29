# The newsroom: news and information for Orbiter 8

**Status: design only (2026-11-29). Nothing here is built.** This folder holds the plan for a system Koda
wants to build later. Read it all before building any of it, and keep it up to date in the same commit as
any change.

## The idea

A system on Koda's own machines watches Orbiter 8's contracts on chain and turns what happens into news:
leaderboards, newly named stars and planets, discoveries, sieges, records, and short reports written in
the voices of characters from the game's world. It publishes everything as **static files** (JSON,
images, audio) to an ordinary static host. In the game, an option in **Minerva's console** opens a news and
information portal that reads those files.

The client stays a static app that needs nothing but the chain (Koda, 2026-11-29). The portal is a bonus:

> The client would reach out to the web2 server to get the data for the interface. If that connection
> is down, the client would just tell the player that news and information is offline right now. That
> way the client still doesn't *depend* on web2 tech. But when it's working, it's a nice bonus.

Koda also sees it carrying **other resources that are too big for the client, or too dependent on Web2
tech**, published the same way (`architecture.md`, "Beyond the news").

It is modeled on **WorldWatch**, the newsroom Koda built in his Archon project for real-world news. That
project's session wrote `archon-briefing.md` for us: what Archon is, how WorldWatch works, and what they
learned. Every document here leans on it.

## Ground rules

These follow from Koda's decisions and from the Archon lessons. Each document explains its own.

1. **The game never depends on it.** The client fetches the feed only when the player opens the portal.
   If the feed can't be reached, or is out of date, or describes a different deployment, the portal says
   so and nothing else in the game changes.
2. **Made at home, published static.** The indexer, the story desk and the writing all run privately on
   Koda's machines. The public sees only files on a static host. There is no public server to secure,
   scale or keep up, and nothing is served from the house.
3. **The chain is the source of truth.** Everything published can be rebuilt from the chain alone, and
   every report links to the transactions it was written from.
4. **Code decides; the model writes.** Every fact, number, ranking and choice of what is news is made in
   code. A model only puts the chosen facts into words, and never sees a player's text.
5. **Silence is fine.** A quiet galaxy produces a quiet feed, not filler.
6. **The game's own characters, and the game's look.** The newsroom's voices come from the game's world
   (Koda's to choose). The portal follows the game's UI and color rules.

## The documents

Read them in this order.

| File | What it covers |
|---|---|
| `README.md` | This overview, and answers to the briefing's eight questions. |
| `archon-briefing.md` | The Archon session's briefing, word for word. |
| `lessons-applied.md` | Each of Archon's lessons, and what it means here. |
| `architecture.md` | The parts, where they run, how data flows, publishing, failure, operations. |
| `chain-data.md` | What the contracts emit, how players, stars and bodies are identified, and how to read it all. |
| `feed-format.md` | The published files: the manifest, versions, each file's shape, caching. |
| `client-portal.md` | The portal in Minerva's console: when it fetches, its states, what it shows. |
| `stories-and-reports.md` | The story desk (what counts as news) and the writing (characters, voices, safety). |
| `roadmap.md` | The phases, and the questions that wait on Koda. |

## Answers to the briefing's questions (section 7)

1. **Chain and contract environment.** Polkadot Hub. The contracts are Solidity, compiled for the
   EVM and run by Hub's `pallet-revive`. Hub serves an Ethereum JSON-RPC (`eth-rpc`), so an indexer reads
   events with plain `eth_getLogs`, through ethers 6 as the SDK already does. Only Polkadot Hub TestNet
   (chain ID 420420417) has a deployment; no mainnet yet. The game launches as a Polkadot App mini-app
   (`docs/polkadot-direction.md`).
2. **Events.** About 70 kinds across 13 contracts, listed in `chain-data.md`. Naming and chat are both
   events: `Galaxy.Renamed` (stars), `Claims.Named` (planets, stations, moons), `Pilots.ShipRenamed`,
   `Pilots.CallsignChanged`, and `Pilots.Broadcast` (chat, *only* an event: nothing is stored).
3. **Players, stars and bodies.** A pilot is an account address. Each pilot has one ship, an NFT
   (`shipId`) in `Ships`. Stars live in hex cells, numbered outward from Sol (`sdk/src/hex.js`). Planets,
   moons and asteroid sections have `uint256` body IDs that encode their cell (`BodyId.sol`,
   `sdk/src/body-id.js`). A star's planets are derived from the universe's seed, never stored
   (`sdk/src/system-gen.js`).
4. **What players compete over.** The leaderboard today ranks by planets (ties by credits) or credits
   (`sdk/src/leaderboard.js`), and shows ports. Also worth ranking: stars discovered and named, sieges won
   and planets taken, trade volume and profit, colonists moved, ore mined, distance flown.
5. **Setting and characters.** `docs/backstory.md` (Koda's; change it only when he asks). Minerva is
   the galaxy's neutral ledger, registry and court: "every claim, every name, every siege is filed with
   her, stamped, and kept on the record forever". She is the natural home for the portal. Who reports,
   and in what voice, is Koda's call (`stories-and-reports.md`, "The cast").
6. **How the client loads data, and where the panel goes.** The client reads the chain directly
   through the SDK (`sdk/`, `sdk/src/client.js`); there is no server. The portal opens from Minerva's
   console (`client-portal.md`). The HUD already has a siege feed, a leaderboard and a chat panel
   (`orbiter-client/src/components/hud/panels/`), all built from the client's own chain reads.
7. **Hosting.** The client is a static bundle on GitHub Pages and in the Polkadot App (D106, D108).
   Nothing runs beside it, and nothing needs to: the feed is static files too.
8. **Activity and history.** Low: test traffic only so far. History starts at the testnet deployment
   (block 15,977,160; about 210,000 blocks to date), and the whole of it reads in a couple of
   `eth_getLogs` calls. Plan for both extremes: a nearly silent galaxy at launch, and 20,000 pilots
   (`chain-data.md`, "Scale").

## Where else this touches the game

- `docs/review.md`, open to-dos: "Limits for a crowded galaxy". The feed can publish who is at each
  star and the leaderboard, so the client doesn't have to read every pilot.
- `docs/backstory.md`, near the end: an earlier suggestion of "a galaxy-wide news feed" of sieges.
- `docs/polkadot-direction.md`: the App, hosting and the open question of outside fetches from a
  mini-app (`client-portal.md`, "Inside the Polkadot App").
