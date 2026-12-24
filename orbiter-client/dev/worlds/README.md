# Saved worlds: a lived-in local galaxy

A saved world is the local chain as it stood at one moment: every star charted, every claim, building,
siege and trade, with about a hundred simulated pilots who made them. Start the game from it as often
as you like; each start is the saved copy again, so whatever you change while playing is thrown away
unless you save it under a name.

## Commands (from `orbiter-client/`)

| Command | What it does |
| --- | --- |
| `npm run world -- grow lived` | Grows a world on its own chain and saves it as `lived`. Options: `--pilots 100`, `--hours 36` (game hours), `--speed 60` (game seconds per real second), `--force` to replace a saved one. It runs on `CHAIN_PORT` (default 8570), so it never touches a chain you're playing on. |
| `WORLD=lived npm run local` | Plays it: the chain starts from the saved copy, the dev server serves the game as usual (`?account=1`… for your pilots). Also `npm run local -- --world lived`. Plain `npm run local` is still a fresh reset. |
| `WORLD=lived PILOTS=30 npm run local` | The same, with 30 of its simulated pilots playing along at a person's pace (`PACE_MS`, default 15 s between moves). Their log: `dev/worlds/.live.log`. |
| `npm run world -- save mine` | Saves the running local chain (`CHAIN_PORT`, default 8545) as world `mine`. Refuses to replace a saved world without `--force`; a replaced world is kept as `<name>.previous` until the next save. |
| `npm run world -- list` | The saved worlds, what's in them, and whether the contracts changed since. |

A session, for example:

```sh
npm run world -- grow lived            # about 40 minutes for 100 pilots and 36 game hours
WORLD=lived npm run local              # play; claim, build, lay a siege…
# Ctrl+C. Everything you did is gone:
WORLD=lived npm run local              # the saved world again, as it was
npm run world -- save lived-2 --force  # (while running) keep what you did, as another world
```

Your own pilots are accounts 1–4, and they aren't in the saved world: you arrive as a new pilot. To see
the world through a simulated pilot's eyes, use its account: `?account=10` … `?account=109`
(`dev/worlds/lived/pilots.json` lists who is who).

## What's in a world's folder

`dev/worlds/<name>/` (kept out of git):

- `state.json.gz`: anvil's whole state (`anvil_dumpState`), without the call traces anvil keeps of
  every transaction (they're 98% of a dump, about 250 KB a move, and the game reads none of them;
  receipts and logs stay, so the client's event reads work).
- `deployment.json`: the contracts' addresses.
- `world.json`: when it was saved, its block and chain time, the git commit, the contracts' identity (each
  contract's runtime bytecode hash, `dev/chain.mjs`), what grew it, and its counts (pilots, stars,
  claims, buildings, sieges, seizures, chat, trades).
- `pilots.json`: the simulated pilots: account, address, call sign, ship, role, corporation.
- `grow.log`: every move the contracts refused while it grew, one JSON line each (anomalies to look at).

## The simulated pilots

`pilots.mjs` plays them, `roster.mjs` names them. They use anvil's test accounts 10 and up (anvil makes
130), so accounts 0–4 stay yours. Their call signs end in `.sim`: the contracts have no field for
"simulated", so the name says it, and `pilots.json` lists them.

Roles, out of 100: 22 explorers (outward along a bearing of their own, buying range, claiming and
naming some stars they find), 32 builders (a home star 2–11 jumps out, planets built up the line from
goods and colonists bought at Sol), 10 miners (asteroids: platform, mine, mining drones, port, armory),
24 traders (Sol's ports, some roaming to pilots' ports) and 12 raiders (weapons from Earth, sieges on
other pilots' planets, claims filed and completed, repairs at Earth). Five talk in galaxy chat a lot;
the rest now and then.

Growing a world, the admin (account 0) gives each pilot savings by role (it takes the Credits contract's
game role for that, and gives it back), standing in for weeks of trading. Nothing else is changed: the
tuning, prices and timers are the game's own.

## Time

Scans are decided by drand rounds, and a round can be proven only once it's published: the chain's
clock may never run ahead of the real one, or scans stall until the real clock catches up. So a world
grows *in the past*: its chain starts `--hours` before now, and a clock warps it forward `--speed`
times faster than real time (buildings, people, mining, market restocks and sieges all follow), never
closer than five minutes to now. The pilots' scans name rounds that are already out, so they resolve at
once. When the game hours are done the chain steps up to now and the world is saved.

A saved world picks up at the time it was saved. The client times things by the real clock, so
`WORLD=…` brings the chain up to now in one step: whatever was under way since the save (buildings,
growth, sieges) is finished then.

Every 1,500 moves or so the grower stops its chain and starts it again from its own dump without the
traces (`world.mjs`), or anvil's memory and the final dump would grow by gigabytes.

## When the contracts change

`WORLD=…` compares the world's contracts identity with today's build (`forge build` first). If they
differ it warns, names the contracts that changed, and starts anyway: the client works only with the
current contracts, so grow the world again (`npm run world -- grow lived --force`).

drand's relays are reached from Node through `drand-node.mjs`, which caches rounds in
`dev/worlds/.drand-cache.json` and falls back to DNS over HTTPS when the machine's DNS won't resolve them.
