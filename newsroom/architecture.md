# Architecture

How the newsroom is put together, where each part runs, and how it fails. The parts follow the Archon
session's sketch (briefing, section 7), with two changes Koda chose on 2026-11-29: everything is produced
on his machines, and it's published as static files rather than served.

## The shape

```
Polkadot Hub ──► indexer ──► events ──► world state ──► story desk ──► writer ──► voice ──► publisher ──► static host ──► portal
 (eth-rpc)       (Node,      (SQLite,    (derived        (code:          (model,     (Piper,   (JSON, audio,  (anyone's      (Minerva's
                  the SDK)    raw logs)   tables)         what's news)    words       optional)  images; one    CDN)           console, in
                                                                          only)                  atomic switch)                the client)
```

Each stage reads only what the one before it wrote, and each can be rerun on its own. The stages up to
the world state can be rebuilt from the chain alone; the stories and reports are kept, because their
wording is history (the "memory" in `lessons-applied.md`).

## Where it runs

On Koda's Archon machines (briefing, section 1), with nothing public:

| Part | Machine | Why |
|---|---|---|
| Indexer, world state, story desk, publisher | **Nomad**, as one more Docker Compose service | Nomad runs the services. The newsroom is a small process with a SQLite file. |
| Writing | **Vger**, through Archon's model gateway (the "analyst") | One gateway already routes tasks to models. The newsroom adds task names (`o8.story.write`, `o8.story.mood`) at the lowest priority. Sending them to a hosted model instead is a routing change. |
| Voice | Nomad's voice studio, or the Piper setup Koda uses for Minerva's lines | Her in-game voice is Piper's **prudence** voice (`orbiter-client/speech/README.md`). A news bulletin must sound like the same Minerva. |
| Static host | Not at home | See "Publishing". |

**Keep it its own project.** It is "probably detached from WorldWatch" (Koda), and it should be: its own
repository or this folder, its own database, its own service. It shares Archon's gateway and voice service
as a client of them, the way any Archon app does. Casts never mix (`lessons-applied.md`, "Characters").

**Language: JavaScript (Node), on the game's SDK.** Not PHP, though WorldWatch is Laravel. Much of the
game's data is derived, not stored: a star's planets come from the universe's seed (`sdk/src/system-gen.js`),
a body ID encodes its star (`sdk/src/body-id.js`), prices come from `sdk/src/market.js`, ship pictures
from `sdk/src/ship-art.js`. Reimplementing those in another language would drift. The SDK also holds the
ABIs (`sdk/src/abi/`), the network list with each deployment's start block (`sdk/src/chain/networks.js`)
and the chunked log reader (`sdk/src/event-log.js`). Most SDK modules already run in Node (the play bots and the economy simulator use them).

## The stages

### 1. Indexer

Follows every game contract from the deployment's `startBlock`, decoding every log into a row:
`(block, logIndex, txHash, contract, event, args as JSON, block time)`. Details in `chain-data.md`.

- **Only final blocks.** Polkadot Hub finalizes blocks (GRANDPA). Index up to the finalized head and
  there's nothing to roll back. Check that Hub's `eth-rpc` answers the `finalized` block tag; if it
  doesn't, stay a safe number of blocks behind and store each block's hash, so a mismatch is caught
  and the indexer rewinds to before it.
- **Restartable.** It stores the last block indexed and continues from there. Rows are keyed by
  `(block, logIndex)`, so reading a range twice changes nothing.
- **Rebuildable.** Deleting the database and starting again reproduces it exactly.
- **One deployment per database.** A redeploy of the contracts is a new world (new addresses, a new
  start block). The newsroom keeps each deployment's data apart and publishes each to its own path
  (`feed-format.md`), so a client on an old deployment never sees the new one's news.

### 2. World state

Tables derived from the events, by pure functions that fold events in order. Pilots, their call signs and
ships; where each ship is; who owns which planet; ports; names of stars and bodies, with who named them
and when; sieges; trades; balances (from `Credits`' ERC-20 `Transfer` events); and counters per pilot,
star, corporation and day. What can't be derived from events is read from the contracts at a known block
(`chain-data.md`, "Events aren't everything").

The leaderboards, the systems' "who's here" lists and the galaxy's statistics are all queries over these
tables.

### 3. Story desk

Code that decides what's news: firsts, records, overtakes, sieges, unusual activity. It writes **stories**,
each with its facts, its subject (a pilot, star, planet, corporation or the galaxy), a kind, a mood and
an importance. No model. `stories-and-reports.md`.

### 4. Writer

For each story worth words, one model call returns a headline and two to four lines, written with
placeholders instead of names and numbers. Code checks the reply and fills the placeholders. Stories
the writer can't handle keep their plain line from code. `stories-and-reports.md`, "Writing".

### 5. Voice (later)

A short daily bulletin, read in Minerva's voice: a file per line, so the client can show each line as
it's heard (as WorldWatch's Broadcast does: "the picture changes only when a line's audio ends"). Names
in voiced lines are the hard part (`stories-and-reports.md`, "Voices").

### 6. Publisher

Writes the files in `feed-format.md` into a new directory, uploads it, then replaces the manifest that
points at it. Every few minutes when something changed; nothing when nothing did.

## Publishing

The house serves nothing. The publisher pushes files to a static host, and the client fetches them from
there over HTTPS. What the host needs:

- **HTTPS, with cross-origin reads allowed** (`Access-Control-Allow-Origin: *`): the client runs on
  GitHub Pages, inside the Polkadot App and on localhost. The feed is public anyway.
- **Cache control** on the manifest (short, a minute) and long caching on everything else, which is safe
  because those files are named by their content (`feed-format.md`).
- **Cheap, scriptable uploads**, many times a day.

Candidates (choose when building; no decision yet):

| Host | For | Against |
|---|---|---|
| A separate GitHub Pages repo | Free; the game already lives on Pages; the publish is a `git push` | Pages caches every file for 10 minutes, the manifest included; a soft limit of 10 builds an hour; the repo's history grows with every publish (push with a squashed history) |
| An object store with a CDN (Cloudflare R2, S3 + CloudFront, Bunny) | Per-file cache headers; any number of uploads; cheap at this size | An account to keep, and a key for the publisher (in Archon's credential broker, never in a repo) |
| IPFS, through a pinning service | Fits a Web3 game; content-addressed by nature | Slower first loads; the manifest needs IPNS or a fixed gateway URL; another moving part |

The feed's base URL is a setting in the client, per network (`client-portal.md`).

**The key that uploads** is the one secret in the system. It lives in Archon's credential broker
("Connections", briefing section 5), which acts for the publisher; the publisher never holds the key. Never
commit it.

## Beyond the news

Koda: such a system "could provide other additional resources for the game client that might be too big or
too reliant on Web2 tech". The same publishing step can carry them, under the same rule: the game works
without them. Ideas, none decided:

- **Who's at each star**, most recent first, so a crowded star doesn't make the client read every pilot
  (`docs/review.md`, "Limits for a crowded galaxy").
- **The galaxy map's discovered stars**, names and owners in one file, instead of each client
  reading the whole history (the reads that made the testnet slow to open, 2026-11-24).
- **Pictures:** rendered ship and deed NFT art, star system portraits, a map of the known galaxy.
- **Music and voice** packs too big to ship in the bundle.
- **Player profiles:** a pilot's history, firsts and records, for their info card.
- **Archives:** past editions, the galaxy as it was a month ago.

Anything that changes how the game *plays* (rather than adding information) stays out: two players
must never see different rules because one could reach the feed.

## Failure

| Failure | What players see |
|---|---|
| Static host down, or unreachable from the App | "News and information is offline right now." Everything else works. |
| Home machines down or Hub unreachable | The last publish stays up, aging. The portal shows "as of" its time, and calls it offline past a limit (`client-portal.md`). |
| Model or gateway down | Stories still publish, with their plain lines from code. |
| Voice down | Bulletins publish without audio. |
| A bad publish | The manifest still points at the previous directory until the new one is complete. Roll back by pointing it back. |
| Contracts redeployed | The new deployment's feed starts empty and fills from its start block; the old one stops updating. |

## Operations

- **Logs and a status file.** The publisher writes `status.json` (`feed-format.md`) each run: the block
  indexed to, the time, what's behind. Archon's watchdog and face can watch it like any other service.
- **Deploying the newsroom.** Check for a publish in flight first (Archon's lesson); the publish is
  short, so wait for it.
- **Backups.** The events and world state rebuild from the chain. Back up the stories, reports and
  rate-limit counters: they can't be rebuilt.
- **Costs.** Hub reads are free through the public `eth-rpc`; model and voice run at home; static hosting
  at this size costs little or nothing.
