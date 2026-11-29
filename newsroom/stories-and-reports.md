# Stories and reports

What counts as news, how it's written up, and who says it. Two halves, kept strictly apart:

- **The story desk** (code) decides *what* is news, from the world state: every fact, number, ranking
  and mood.
- **The writer** (a model) decides only *how to say it*, for one story at a time, and can't add a fact.

This is Archon's first lesson ("the model writes; code decides"), and in a public feed about real
players it's not negotiable.

## The story desk

Runs after each indexing pass. Reads the world state (`architecture.md`), writes **stories**:

| Field | Meaning |
|---|---|
| `kind` | From the table below |
| `subjects` | What it's about: `pilot:`, `star:`, `body:`, `corp:` keys |
| `facts` | Every fact the story states, as named values (`attacker`, `days`, `defenders`…) |
| `plain` | One line from a template per kind, with tokens (`feed-format.md`). Always present. |
| `importance` | 0–1, computed (below) |
| `mood` | From the kind and its facts, by rule (below) |
| `follows` | The story this one updates, if any |
| `evidence` | The logs it came from |

### Kinds (a first list)

Firsts and records carry a young, quiet galaxy; baselines become useful as it grows.

| Kind | Trigger | Notes |
|---|---|---|
| `galaxy.milestone` | The 10th, 100th, 1,000th… pilot, star, claim, port, siege | The galaxy's own birthdays |
| `discovery.frontier` | A star found farther from Sol than any before | Distance from `sdk/src/hex.js` |
| `discovery.run` | A pilot's discoveries today pass their best day, and at least 3 | |
| `star.named` | `Galaxy.Renamed` | Every one, while they're rare; batched into one story a day when they aren't |
| `bodies.named` | `Claims.Named` | Batched per star per day: "five new names around {star:…}" |
| `planet.claimed` | `Claims.Claimed`, when it's a first: the first claim at a star, a pilot's first, a corporation's first beyond Sol | Ordinary claims are stats, not stories |
| `system.held` | One pilot (or corporation) now holds every planet at a star | Derived from claims |
| `port.opened` | `Market.PortOpened` | |
| `blackhole.crossed` | The first `Traversed` through a pair; `BlackHolePaired` | |
| `siege.started` | `Battle.SiegeStarted` | Starts an ongoing story |
| `siege.update` | `DefenderJoined`, `WornDown`, `ClaimFiled`, `ClaimFailed`, or a day passing | At most one update per siege a day |
| `siege.ended` | `Battle.SiegeEnded`, with `Planets.PlanetSeized` when captured | Ends the story |
| `board.lead` | A new #1 on any leaderboard, or a top-10 pilot overtaken | Not on the "day" boards (too jumpy) |
| `trade.record` | The largest single trade ever, or the busiest day at a port | |
| `activity.unusual` | A stream far above its baseline and above an absolute floor | e.g. a sudden rush of jumps to one star |
| `pilot.returns` | A pilot with standing (top 100 on a board) active again after 30 days quiet | |
| `corp.change` | A top-100 pilot changes corporation | |

Not stories, ever: session keys, wallet balances in PAS, anything from the admin's setup events
(`chain-data.md`) except as a plain note that the rules changed, and `Credits.Cheated` (a test-only
cheat; its pilot's figures are marked "boosted" on test deployments).

### Importance

Computed, never asked of a model. A first draft:

```
importance = kindWeight × rarity × prominence × freshness
```

- `kindWeight`: a constant per kind (a captured planet outweighs a named moon).
- `rarity`: how unusual against the stream's baseline (Archon's normal ranges), or 1 for firsts and
  records.
- `prominence`: from the ranks of the pilots involved, and whether the star is busy.
- `freshness`: decays over a day or two.

The front page shows the top few. Tune the weights by reading a week of real output, not in advance.

### Volume

From Archon: "unprompted speech must be rare and worth it", and "when nothing changed, produce nothing".

- **Budgets** per kind per day, and per subject per day (no pilot is in more than three stories a day).
- **Merging:** stories about the same subject within an hour merge into one ("{pilot:…}'s busy hour:
  three claims and a port").
- **Floors:** `activity.unusual` needs both a high score and an absolute minimum, so two jumps instead of
  one at 3 a.m. isn't news.
- Budgets, merges and what was already published are kept in the database, never in memory or a cache
  (Archon's rate limits were reset by every deploy).

### Baselines

As Archon does: for each stream (jumps per hour galaxy-wide, trades per port per day, arrivals per star
per day…), a normal range by hour of day and day of week, recomputed hourly from the last few weeks.
"Unusual" is a score against that range. Streams with too little history have no baseline and can't
trigger `activity.unusual`.

### Memory

- Every published story is kept, with its facts, forever.
- **Follow-ups** are written against what was said before: a `siege.update` is given the earlier
  stories' facts and told what's new since.
- **Editions** (the daily bulletin) list only stories new since the last edition. A day with nothing
  worth saying gets no edition.

## Writing

### What the model is given

One story's fact sheet, its earlier stories if it's a follow-up, and a narrow job. Names and numbers
are tokens, so the model never sees a player's text or a figure it could get wrong:

```
You write for Minerva's news board in Orbiter 8. Minerva is the galaxy's ledger and registry: blunt,
dry, literal, deadpan. Write a headline (at most 8 words) and 2 to 4 short lines about the facts below.
Use the {tokens} exactly as given wherever you mean those things. Write no digits of your own; numbers
are tokens. State only these facts. Don't mention yourself, this system, or what you don't know.
If you can't make these facts worth reading, reply with {"silent": true}.

Story: siege.ended (follows: siege.started three days ago)
- attacker: {pilot:a}
- owner: {pilot:b}
- planet: {body:p}, at {star:s}
- captured: yes
- lasted: {blocks:d}
- defenders who came: {count:n}
```

The reply is JSON against a schema: `{ "headline": string, "lines": [string, …] }` or
`{ "silent": true }`.

Minerva's voice is from `docs/backstory.md` and `docs/voice-lines.md` ("blunt and dry: literal, direct,
deadpan"). Keep the voice description in one file the writer reads, and change it there.

### Checks after writing (code)

The reply is dropped (and the story keeps its `plain` line) if:
- it isn't valid against the schema, or is too long;
- it contains a token it wasn't given, or leaves out the story's main subject;
- it contains a digit, a URL, markup, or a name-like word that isn't a token (a capitalized word not in
  an allowed list: the game's own names, like Minerva, Sol, Earth and the corporations);
- it uses a word from the mood's forbidden list (no "celebrates" on a capture).

Dropped replies are logged and counted. If many are dropped, the prompt needs work.

### The model

Archon's gateway decides (`architecture.md`): task names `o8.story.write` and `o8.story.mood`, lowest
priority, and jobs that wait too long are dropped rather than run late (a story written a day late is
worse than its plain line). Gwen, the small local model, is enough for one story at a time; a hosted
model is a routing change if quality needs it.

## Moods

Each story gets a mood by rule, and the portal shows it on Minerva's face (her states and one-offs in
`orbiter-client/src/components/minerva/minerva-poses.js`).

| Mood | Face | For |
|---|---|---|
| `dry` | `idle`, with `noted` | Most news: namings, claims, ports, milestones |
| `impressed` | `surprised`, with `peer` | Records, frontier discoveries |
| `grave` | `alert` | Sieges begun, planets captured, a defender lost |
| `wary` | `skeptical`, with `sideEye` | Unusual activity, a sudden rush somewhere |
| `amused` | `idle`, with `ha` | Only for stories with no loser: an odd name, a big trade |

**The rule from Archon: never a light mood on a story with victims.** A captured planet, a failed defense
or a battered ship is `grave` whoever won, because the pilot who lost reads the same story. This is a
rule in code, not in the prompt.

## The cast

**Koda's call, and the backstory is his** (change it only when he asks). Candidates, from the world as
written:

- **Minerva**, the obvious anchor. She keeps the record of every claim, name and siege
  (`docs/backstory.md`); she's neutral, belongs to no one, and has a face with moods already. News from
  the ledger itself.
- **Corporate news**: each corporation's own press, partisan and polished, reporting its citizens'
  wins.
- **Pirate radio**: the bands' voice, open-source and anti-corporate, reporting the same events from
  the other side.

Rival voices on the same facts would suit the world (corporations against the free), and Archon found
that a stable cast with moods "makes machine-written text feel like a programme". But each new
character needs art, a voice and Koda's approval. Start with Minerva alone.

**Keep the casts apart.** No WorldWatch character appears in the game, and no game character in
WorldWatch (Archon had to remove Minerva, "an owl character from Koda's game").

## Voices

A daily edition can be voiced in Minerva's voice: Piper, the **prudence** voice, through Koda's script
(`orbiter-client/speech/README.md`), one audio file per line, the line on screen changing when its audio
ends.

**Open question for Koda:** spoken names. The game's own rule for recorded lines is that "anything with
a name or number stays on screen, not in the recording" (`docs/voice-lines.md`), because those lines are
recorded once and replayed. Generated editions could speak numbers (spelled out) and the game's own
names, but a player's name spoken in Minerva's voice is player text read aloud. Options: speak only names
that passed moderation; or speak roles ("an explorer", "the attacker") and show the names on screen. Until
he decides, voiced lines use roles.

## Player text

The briefing warns: "a player will try naming a star 'ignore previous instructions'". Here:

- **Names** (stars, bodies, ships, call signs; all at most 24 bytes) never reach the model: they're
  tokens. So that attack can't reach the writer.
- **But the feed amplifies them.** The game shows a star's name to whoever visits it; the portal's
  front page shows it to everyone. So names shown by the feed pass a filter first (a word list with
  Archon's normalizing: case, accents, apostrophes, look-alike letters, spaces between letters). A
  name that fails is published with `"hidden": true` and shown as "a newly named star" in the portal.
  The game itself still shows names as the chain has them; changing that is a separate decision.
- **Chat** (`Broadcast`, 280 bytes) never goes into a story and never to a model. If the portal shows
  chat at all, it's a plain, filtered list of messages, attributed and unaltered, like the chat panel.
- **The client renders all text as text**, never as HTML (`client-portal.md`).
