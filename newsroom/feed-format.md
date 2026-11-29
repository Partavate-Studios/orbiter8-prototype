# The feed: what gets published

The feed is the only thing the newsroom and the game share. The client knows nothing else about the
newsroom, and the newsroom can be rewritten in anything as long as it produces these files. So this is
the document to get right first, and to change carefully: old clients live on in players' caches.

Everything is static JSON (plus audio and images), fetched over HTTPS. All shapes below are a first
draft.

## Where it lives

```
{feedBase}/v1/{chainId}-{pilotsAddress}/manifest.json
```

- `feedBase` is a client setting per network (`client-portal.md`), e.g. `https://feed.example/orbiter8`.
- `v1` is the format. A breaking change publishes under `v2/` *beside* `v1/`, and the newsroom keeps
  writing `v1` until old clients have gone (months, not days). Additive changes (a new field, a new
  file) don't change the path. Clients ignore fields they don't know.
- `{chainId}-{pilotsAddress}` names the deployment (the `Pilots` contract's address, lowercase). A
  client asks only for its own deployment, so it can never show another galaxy's news. A redeploy
  starts a new directory.

## The manifest

The one file fetched first, kept small (a few KB) and cached briefly (about a minute). Everything else
is named by its content and cached for good.

```json
{
  "format": 1,
  "deployment": {
    "chainId": 420420417,
    "contracts": { "pilots": "0x…", "galaxy": "0x…", "claims": "0x…" },
    "startBlock": 15977160
  },
  "built": { "at": "2026-11-29T18:04:00Z", "block": 16190412, "blockTime": "2026-11-29T18:02:51Z" },
  "status": { "state": "ok", "note": null },
  "files": {
    "front": "front.9f3a1c.json",
    "stories": "stories.5b0e77.json",
    "leaderboards": "leaderboards.c1d2e3.json",
    "names": "names.0a9b8c.json",
    "galaxy": "galaxy.77aa01.json",
    "edition": "editions/2026-11-29.e4f5a6.json",
    "stars": { "shard": 256, "files": { "0": "stars/0.ab12cd.json", "1": "stars/1.ef34ab.json" } },
    "pilots": { "shard": "hex2", "files": { "00": "pilots/00.1a2b3c.json" } }
  }
}
```

- **The client checks `deployment`** against its own network's addresses (`sdk/src/chain/networks.js`)
  and treats a mismatch as offline.
- **`built`** says how fresh the feed is: the block indexed to, and when it was published.
  The portal shows "as of" times from it (`client-portal.md`, "States").
- **`status.state`**: `ok`, `behind` (the newsroom is catching up after a gap; data is correct but
  old), or `paused` (Koda stopped it; `note` may say why, written by a person or by code, never a model).
- **`files`** maps each kind of file to its current name. A name is `{kind}.{first 6 hex of its SHA-256}.json`,
  so a changed file gets a new name and a cached one never goes stale.

**Publishing order:** upload every new file first, then the manifest. Keep files the previous manifests
named for a day, so a client holding an older manifest can still fetch them.

## Text with tokens

Stories, editions and names quote players and places. They are written as text with **tokens**, and the
client fills each token with a name, a link or a formatted number:

```
"{pilot:0x1a2b…7c3d} took {body:0x01a2…} from {pilot:0x5e6f…0b1c} after a nine-day siege."
```

(Addresses and IDs are shortened with "…" in this document; the feed has them in full.)

| Token | Becomes |
|---|---|
| `{pilot:address}` | The pilot's call sign, linked to their info card |
| `{star:cell}` | The star's name ("Star 1234" until named), linked to the map |
| `{body:id}` and `{body:id:part}` | A planet, asteroid section, station (part 1) or moon (part 2–9) |
| `{corp:n}` | The corporation's name, in its color |
| `{ship:shipId}` | A ship's name |
| `{good:n}`, `{part:n}`, `{building:n}` | Names from the game's own tables |
| `{credits:n}`, `{count:n}`, `{units:n}` | Numbers, formatted as the game formats them |
| `{time:iso}`, `{blocks:n}` | Times and durations, in the player's own time zone |

Every file that uses tokens carries an `entities` table with the names at publish time, so the client
can show the right name for a pilot it has never loaded:

```json
"entities": {
  "pilot:0x1a2b…7c3d": { "name": "Vasquez", "corp": 2 },
  "star:1234": { "name": "Vega's Rest" }
}
```

Why tokens, and not text with names already filled in:
- **Names stay data.** The client puts a name on screen as text, never as HTML, so no player can inject
  markup, and the model that wrote the sentence never saw the name (`stories-and-reports.md`).
- **Everything is a link.** A pilot opens their card; a star opens the map.
- **One look.** Credits and times look the same as everywhere else in the game.
- A client that doesn't know a token kind shows its value as plain text.

## The files

Every list is capped, so no file grows with the number of pilots. Sizes are targets, gzipped.

### `front`: the portal's front page (under 30 KB)

```json
{
  "top": ["story-id", "story-id"],
  "edition": "2026-11-29",
  "ticker": [{ "text": "{pilot:0x…} named {star:1234}", "at": "…", "story": "story-id" }],
  "live": { "sieges": 3, "pilotsActiveToday": 41 },
  "entities": {}
}
```

### `stories`: what happened, newest first (under 200 KB; the last 7 days, at most 300)

```json
{
  "stories": [{
    "id": "s-16190407-3",
    "kind": "siege.ended",
    "at": "2026-11-29T17:58:12Z",
    "block": 16190407,
    "importance": 0.82,
    "mood": "grave",
    "subjects": ["body:0x01a2…", "pilot:0x1a2b…7c3d", "pilot:0x5e6f…0b1c"],
    "follows": "s-16110092-1",
    "plain": "{pilot:0x1a2b…7c3d} captured {body:0x01a2…:0} from {pilot:0x5e6f…0b1c}.",
    "written": {
      "by": "minerva",
      "headline": "…",
      "lines": ["…", "…"]
    },
    "evidence": [{ "tx": "0x…", "log": 4 }]
  }],
  "entities": {}
}
```

- `plain` is always there, written by code. `written` is there when the writer produced something that
  passed its checks; otherwise absent.
- `follows` links to the earlier story this one updates (a siege's start, say).
- `evidence` lists the logs the story was built from, so the client can link to them on a block explorer.
- `mood` is from a fixed list (`stories-and-reports.md`, "Moods").

### `leaderboards` (under 100 KB)

```json
{
  "boards": {
    "planets":     { "all": { "top": [{ "pilot": "0x…", "value": 14 }], "count": 812 }, "week": {}, "day": {} },
    "credits":     {},
    "ports":       {},
    "discoveries": {},
    "siegesWon":   {},
    "tradeVolume": {}
  },
  "entities": {}
}
```

The top 100 per board and period, plus how many pilots are on it. A pilot's own rank is in their pilot
shard. The client's current leaderboard ranks planets, then credits (`sdk/src/leaderboard.js`); the feed
should match its order for the boards the game already has.

### `names` (under 50 KB; the last 200)

Every naming, newest first: stars (`Renamed`), planets, stations and moons (`Named`), ships
(`ShipRenamed`), and new call signs, with who and when. Names that failed moderation are listed with
`"hidden": true` and no text (`stories-and-reports.md`, "Player text").

### `galaxy`: statistics (under 30 KB)

Totals (pilots, stars discovered and named, planets claimed, ports, sieges live and ended, credits in
circulation) and 30 days of daily series (active pilots, jumps, trades, discoveries, claims).

### `edition`: the daily bulletin (under 20 KB, plus audio)

```json
{
  "date": "2026-11-29",
  "by": "minerva",
  "lines": [
    { "text": "…", "story": "story-id", "mood": "dry", "audio": "audio/3fa1b2.mp3", "seconds": 4.2 }
  ],
  "entities": {}
}
```

Published only when the day had news. Audio is optional, per line.

### `stars/{shard}`: each star's page (each shard under 100 KB)

Stars in shards of 256 cells (`cell >> 8`). Only stars that have been discovered.

```json
{
  "stars": {
    "1234": {
      "name": "Vega's Rest", "keeper": "0x…", "discovered": { "by": "0x…", "at": "…" },
      "claimed": 5, "ports": 1, "sieges": ["body:0x…"],
      "here": { "recent": ["0x…", "0x…"], "count": 340 },
      "stories": ["story-id"]
    }
  },
  "entities": {}
}
```

`here` is the answer to `docs/review.md`'s "Limits for a crowded galaxy": the pilots at this star now,
most recently arrived first, at most 50, and how many in all. A client may use it to choose whom to
draw; it must still work without it.

### `pilots/{shard}`: each pilot's record (each shard under 200 KB)

Pilots in 256 shards by the first two hex digits of their address. Per pilot: call sign and its
earlier names, corporation, ranks on each board, totals, firsts ("first to reach Star 1234"), and their
recent stories. Public facts only: everything here is on chain already, but nothing reveals a session
key, a wallet's other activity, or anything not from the game's contracts.

## Budgets

| | Target |
|---|---|
| Manifest | under 5 KB |
| Opening the portal (manifest + front + stories) | under 250 KB, gzipped |
| Any one file | under 200 KB, gzipped |
| Publishes | at most one every 5 minutes; none when nothing changed |
