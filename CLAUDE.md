# Orbiter 8

Koda's on-chain space trading game: explore a hex galaxy, trade, claim and build up planets, fit
weapons, lay sieges. Solidity contracts in `contracts/` (Foundry), the game's SDK in `sdk/`
(chain access, state, actions and rules, shared by every client; `sdk/README.md`), and a Vue 3 client in
`orbiter-client/` (Pinia, Vite, ethers 6, Vitest, SVG graphics). `client-rnd/fresh/` holds an experimental clean-room client.

**Direction (2026-11-08): Polkadot Hub only, launched as a Polkadot App mini-app** alongside the App's
own launch. Read [`docs/polkadot-direction.md`](docs/polkadot-direction.md). Work on branch `polkadot`;
the EVM version is kept on `evm-archive` (don't develop there).

**New to this repo? Read `docs/handoff.md` first, all of it.** It lists the docs to read, in order,
before touching anything; it says how to work without Koda (log decisions in `docs/review.md` instead of
asking him); and it gives where things stand, how to run and see the game, and what to focus on.

## Commands

- Node 24: `source ~/.nvm/nvm.sh && nvm use 24`. Foundry is in `~/.foundry/bin`.
- Play locally, from `orbiter-client/`: `npm run local`. It starts a fresh chain, deploys, and serves
  the game at http://localhost:8080 with a built-in dev wallet (no MetaMask). Add `?account=2`,
  `?account=3`… for other pilots. Every start is a full reset. `?wallet=browser` uses a real wallet
  extension instead of the dev wallet, to try the connect flow.
- **Play Polkadot Hub TestNet from the same dev client:** "Switch" in the title's Network panel, or
  `?network=testnet` (`?network=local` back). The dev wallet makes a key per pilot and the dev server
  tops it up with PAS from the spike key in `~/.config/orbiter8/` (`docs/polkadot-direction.md`).
- **A lived-in world** (`orbiter-client/dev/worlds/README.md`): `npm run world -- grow lived` grows a galaxy with
  100 simulated pilots (call signs ending `.sim`) and saves it; `WORLD=lived npm run local` plays it, from the saved
  copy every time (`PILOTS=30` adds pilots playing along); `npm run world -- save <name>` keeps the running chain.
- **If Koda or another session may already be running it, use other ports:**
  `CHAIN_PORT=8546 UI_PORT=8092 npm run local`. Stop only your own processes, by PID: a broad
  `pkill -f "dev/local.js"` stops theirs too.
- Client checks: `npm test`, `npm run lint` (both cover `sdk/` too), `npx vite build --outDir <scratch dir>`. (`npm run
  build` bumps the version; don't use it for checks.)
- Contracts, from `contracts/`: `forge test`, `forge build --sizes` (each must stay under 24,576
  bytes). After changing a contract's interface: `npm run abi` in `orbiter-client/`.

## Koda's standing rules

- **One project, current contracts only.** Demo 3, Demo 4… are releases, not separate games. The
  client works only with the current contracts. Don't stamp "Demo 4" (or `v4`) on names, labels or code.
- **Every feature of an earlier release survives**, working on the current contracts. A missing one
  is a bug, never a design call.
- **Keep the card and menu art.** The selection card looks like an NFT playing card; menus are big and
  menu-driven ("the buttons are the game"); ports show three-letter trade codes. Change behavior and
  placement, not the art. Before restyling an existing screen, Koda approves a mockup (working on
  your own: save the mockup under `docs/mockups/` and log it).
- **Accent colors** (`orbiter-client/src/libs/palette.js`, reasoning in `docs/color-guide.md`): yellow means you and what's good for you;
  pink means it needs your attention (waiting on the wallet, failures, sieges). Never pink on a
  profitable or positive button. Buttons stay in the game's purples and lavenders.
- **Phones matter.** Check every UI change at phone size too (`VW=390 VH=844` in the harness).
- **Play-test like a player:** one long session on one page, many moves, waiting for timers (scans
  take about 30 s). Checking each feature after a fresh page load has hidden real bugs.
- **Tests only where they earn their keep:** game math, chain conversions, critical flows, and the
  HUD's render smoke tests. Don't chase coverage.
- **Commit, never push.** Koda pushes. Commit messages explain what and why. Never commit keys,
  mnemonics, RPC keys or `.env` files.
- Don't drop a feature, replace a library, change networks, or make visible changes beyond "faster
  and sharper" without Koda. The network is chosen: Polkadot Hub. Test deploys to Paseo and the
  Products devnet are fine for the spike, with throwaway keys that are never committed; no mainnet
  deploys. When working on your own, don't stop to ask: log these in `docs/review.md` for him (see
  `docs/handoff.md`).

## Where things are documented

- `docs/polkadot-direction.md`: the Polkadot direction (D62–D66), branches, unknowns and the spike.
- `docs/polkadot-app-golden-path.md`: how to build, test and publish a Polkadot App Product, step by step,
  with the gotchas, from Polkadice's experience and the docs (2026-12-23). Read it before the App work.
- `docs/demo4-plan.md`: decisions D1–D66, milestones with checkboxes, and calls B1–B56 (guesses made
  while building, for Koda's review).
- `docs/ui-guide.md` and `docs/color-guide.md`: how screens are built and colored, and why; read them before
  building or changing UI. Open design questions are tracked there.
- `docs/style-guide.md`: the lit glass look: principles, the frame, controls, the card, motion. Koda approved
  the look for everything on 2026-12-20; the HUD has it (`orbiter-client/src/components/hud/glass.css`), laid out
  as mockup A of `docs/mockups/in-world-ui/` (which replaces the guide's layout section). The title is the observation
  deck (`docs/mockups/title-deck/`, since 2026-12-21), its view outside in 3D (`orbiter-client/src/three/title-view.js`).
  `docs/mockups/hud-direction-review.md` reviews every direction tried and lists what still waits on Koda.
- `docs/demo4-tuning.md` (economy and battle numbers), `docs/cost-estimates.md` (gas and money per
  move, and per release), `docs/design.md`, `docs/backstory.md` (the story; Koda's: change it only when he asks).
- `docs/review.md`: every call made while working without Koda; its end lists what still waits on him.
- `docs/ui-plan.md`: the UI plan from Koda's 2026-11-21 direction, with its build log.
- `docs/expansion-plan.md` (belts, drones, bays; built) and `docs/industry-plan.md` (autofactories,
  drones that build, cargo ships; design only, open questions). `docs/planet-development.md`: Koda's
  notes on building out a planet on its map (domes, power, colonists or robots, mining; design only).
- `newsroom/`: the news and information portal (design only, 2026-11-29): a system on Koda's machines that
  watches the contracts and publishes news as static files, read by a portal in Minerva's console. Start with its README.
- `docs/archive/`: finished briefs and historical documents, kept for the record.
- `UPGRADE_NOTES.md`: the client's modernization history (older; some of it describes the old contracts).
- `orbiter-client/dev/harness/README.md`: the screenshot and play harness.
- `orbiter-client/dev/reel/README.md`: the promotional reel (2026-12-20): one continuous take built from
  the game's own assets, rendered to video for a demo release. How to render it again, and Koda's calls on it.
- `docs/mockups/planet-maps/`: a hex map on every planet, grown from a seed, with buildings placed on it
  (a demo page and its write-up, 2026-12-17; an idea to come back to).
- `docs/tech-trees/`: the tech trees. The Markdown files are the source of truth; the pictures are
  redrawn from them. Invented art is saved as SVG in `orbiter-client/src/assets/art/`, for the
  pictures and the game.
