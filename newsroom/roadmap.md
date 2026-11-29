# Roadmap

Phases, each useful on its own, in the order the Archon session suggested: prove the chain reading with
plain data first, with no model and no characters. Then the decisions made so far, and the questions that
wait on Koda.

## Phases

### 0. Find out (before building anything)

- [ ] **Can a mini-app fetch the feed inside the Polkadot App?** Polkadot Desktop blocks outside
  addresses unless the Product declares a remote permission and the player grants it
  (`client-portal.md`, "Inside the Polkadot App"). drand needs the same, so answer both together. Try
  the phone App too.
- [ ] **Does Hub's `eth-rpc` answer the `finalized` block tag?** Decides how the indexer handles
  reorganizations (`architecture.md`, "Indexer").
- [ ] **Choose the static host** (`architecture.md`, "Publishing"), and check that it allows
  cross-origin reads and sets the right cache headers.

### 1. The indexer and the world state

- [ ] A Node service on the SDK: follows every contract from `startBlock`, final blocks only, stores
  decoded logs in SQLite, restartable, rebuildable (`chain-data.md`).
- [ ] World state folded from the events: pilots, ships, positions, owners, names, sieges, balances,
  counters.
- [ ] **Check it against the game:** the indexer's leaderboard must equal the client's
  (`sdk/src/leaderboard.js` over the same block). Run against a local chain with scripted moves
  (`npm run local`, the play bots), then the testnet.

Useful already: a true picture of the galaxy for Koda, with no public part.

### 2. The plain feed and the portal

- [ ] Publish `manifest`, `leaderboards`, `names` and `galaxy` (`feed-format.md`).
- [ ] A mockup of the portal for Koda (`client-portal.md`), then the portal: the four states, the
  leaderboards, the names, the galaxy's numbers.
- [ ] `sdk/src/feed.js` with tests for every offline case.

Players get it: leaderboards by day, week and all time, and the newest names, without a model.

### 3. The story desk

- [ ] Story kinds with plain lines from templates (`stories-and-reports.md`); importance, budgets,
  merging, memory.
- [ ] `stories`, `front` and the ticker; star and pilot pages (the shards).
- [ ] Name moderation for anything shown on the front page.

Still no model: every story reads as its plain line.

### 4. Minerva writes

- [ ] The writer through Archon's gateway, with tokens, a schema and the checks.
- [ ] Moods on her face in the portal.
- [ ] A week of output read by Koda before it goes public.

### 5. The daily edition, and her voice

- [ ] The edition: what's new since the last, nothing when nothing happened.
- [ ] Voiced with Piper's prudence voice, line by line, once Koda decides about spoken names.

### 6. Beyond the news

- [ ] "Who's here" per star from the feed, so crowded stars don't make the client read every pilot.
  (The client still needs its own cap without the feed: `docs/review.md`, "Limits for a crowded galaxy".)
- [ ] Other resources too big for the bundle (`architecture.md`, "Beyond the news").

### Later, perhaps

- Other voices: corporate news, pirate radio (`stories-and-reports.md`, "The cast").
- Asking Minerva questions, with Archon's catalogue pattern. Needs a live server, which this design
  avoids, so it's a separate decision.

## Decided (Koda, 2026-11-29)

| # | Decision |
|---|---|
| N1 | Build it: a Web2 system watching the contracts and producing news and information, with characters from the game reporting. |
| N2 | The client stays a static app that doesn't depend on it. An option in Minerva's console opens the portal; if the feed can't be reached, the portal says news and information is offline right now. |
| N3 | Produced on Koda's machines and published as static files ("brilliant"). Nothing served from home. |
| N4 | The same system may carry other resources for the client that are too big for it, or too dependent on Web2 tech. |
| N5 | The documentation lives in this folder (`newsroom/`) until it's built. |

## For Koda to decide

1. **Where the code lives:** in this repository (beside `sdk/`, so it uses the SDK directly), or its own
   repository depending on this one's SDK. This folder assumes the first, for now.
2. **The static host** (`architecture.md`).
3. **The portal's name in the world.** "News and information" for now. Is it Minerva's own record, or
   something her network carries?
4. **Who reports:** Minerva alone, or rival voices later (`stories-and-reports.md`, "The cast").
5. **Spoken names** in voiced editions (`stories-and-reports.md`, "Voices").
6. **Filtered names in the game:** the portal hides names that fail moderation. Should the game itself
   do the same?
7. **Chat in the portal:** quoted as is (filtered), or left to the chat panel?
8. **Which leaderboards:** the six in `feed-format.md`, or others?
9. **Before mainnet:** the `Credits.cheat` admin function (it must go, and the feed marks boosted
   figures on test deployments until it does).
