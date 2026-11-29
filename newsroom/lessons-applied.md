# Archon's lessons, applied to Orbiter 8

The briefing's section 6 lists what the Archon session learned building WorldWatch, "mostly by getting
them wrong first". This document takes each one and says what it means for the game's newsroom, where it
changes, and where it doesn't apply. Quotations are from `archon-briefing.md`.

## The model writes; code decides

**Archon:** grouping, ranking, counting, dates, what is unusual and what is new are all done in code;
"every time we let the model decide a fact, it was eventually wrong". Numbers never come from the model.
One job per call. A JSON schema on short structured answers.

**Here:** this matters more, because a wrong figure is seen by the player it's about, and it's public.

- The story desk (`stories-and-reports.md`) is code only: it picks what is news, computes every number,
  and orders the facts. The model gets a finished fact sheet for one story and returns words.
- **Numbers and names never pass through the model at all.** The fact sheet refers to things by
  placeholders, such as `{pilot:1}`, `{star:1}` and `{n:credits}`, and the model writes with those
  placeholders. Code fills them in afterwards from the indexed data. A model can't misquote a number it
  never sees, misspell a name, or be steered by one (see "Players write the input" below).
- After writing, code checks the text: every placeholder in the reply must be one it was given, every one
  it was given that marks the story's subject must appear, and the reply holds no digits of its own. If a
  check fails, the report is dropped, never patched.
- One call, one story, one job: "write this story's headline and two to four lines". A separate call, if
  any, picks the mood from a fixed list. Both replies use a JSON schema.

## A small model needs to be told what it has

**Archon:** the model ignored data it held when a "nothing found" line sat beside it; it describes
itself unless told not to; it claimed to be idle while busy, because nothing told it otherwise.

**Here:**
- A fact sheet lists only what happened, findings first. It never holds "no other events" lines.
- The prompt says what the piece is ("a two-line bulletin for the galaxy's news board") and forbids
  talking about itself, the system, or what it can't see.
- Our characters don't report on the system's own state at all. If the portal needs to say "the
  newsroom is behind", that is a status line written by code from the real queue (`feed-format.md`,
  `status`), not something a character says.

## Matching text is harder than it looks

**Archon:** substring matches ("market" in "supermarket"), single-word coincidences, padded search phrases,
names typed differently, and checks that were always true because "nothing found" came back as text.

**Here:** much less of it, because the chain hands us identities, not text. A naming event names the
body by its ID; a siege names the planet and both pilots by address. Stories group by these keys
(`stories-and-reports.md`), never by words.

Text matching comes back in two places:
- **Search in the portal** (finding a pilot, star or planet by name). Match whole words, ignore case,
  apostrophes and accents, and keep every earlier name of a thing as an alias (stars and ships get
  renamed). Return an empty list, never a sentence, when nothing matches, and test that case.
- **Moderation of player text** (`stories-and-reports.md`, "Player text"). Same normalizing rules.

## Unprompted speech must be rare and worth it

**Archon:** a bot that answers everything is unusable within minutes; default to silence; give the model
a way to decline; keep rate limits in the database, not a cache.

**Here:** the portal only speaks when opened, so there is no chat bot to tame. The lesson becomes about
*volume*:
- Each story kind has a floor (how unusual it must be) and a budget (how many a day), both in code
  and both stored with the indexed data, so a rebuild or restart doesn't reset them.
- A busy pilot doesn't get ten stories in an hour: stories about one subject merge (`stories-and-reports.md`).
- The writer may answer `SILENT` for a fact sheet it can't make interesting, and the story then
  publishes as a plain line from code instead (every story has a plain line; the written one is extra).
- **A later idea:** Minerva answering players' questions ("who owns the most planets near me?"). If it
  comes, it should use Archon's catalogue pattern (section 5 of the briefing): the model picks from fixed,
  read-only lookups written in code, and nothing it writes is ever executed. It would need a live server,
  which this design avoids, so it's out of scope for now.

## Build from what was measured, not from what was written about

**Archon:** the day's largest earthquake went unreported because no outlet wrote it up. "A chain has the
opposite advantage: every event is measured. Rank by what happened, and let commentary follow." Keep a
normal range for every stream.

**Here:** this is the core of the design. Every story starts from events. Chat (`Broadcast`) is the one
place where "what people are saying" exists, and it is kept apart: it never makes a story by itself, and
the model never reads it (`stories-and-reports.md`).

Normal ranges (baselines) apply, with care for scale. The game will spend a long time with few pilots,
where "unusual for this hour" means little: two jumps instead of one is not news. So:
- Each stream (galaxy-wide jumps per hour, trades per port per day, sieges per week…) keeps a baseline,
  but a story needs both a high score against it *and* an absolute minimum.
- Firsts and records don't need baselines: the first pilot to reach a star, the first siege of a
  corporation's world, the most planets anyone has held. These are the news of a young galaxy.

## Reports need memory

**Archon:** "what changed since last time" is the heart of a short bulletin; one reporter following a
story across editions was the best-liked format; when nothing changed, produce nothing.

**Here:**
- Every published story is stored with its facts. A follow-up is written against the earlier one: "the
  siege of {planet:1} enters its third day" rather than starting fresh.
- Long-running things make natural ongoing stories: a siege from start to end (`SiegeStarted` →
  `DefenderJoined`, `ClaimFiled` → `SiegeEnded`), a race for the top of a leaderboard, a pilot's run of
  discoveries, a war between two corporations' pilots.
- A correspondent can be attached to a story for its whole life (`stories-and-reports.md`, "The cast").
- Editions (a daily digest, say) list only what's new since the last edition. An empty edition isn't
  published.

## Characters

**Archon:** a stable cast with names, voices, shifts and moods; moods that change with what is said matter
more than the face; never a light mood on a story with victims, as a rule in code; keep casts apart: "An
owl character from Koda's game was used here early on and had to be removed."

**Here:**
- The owl was Minerva. She belongs to the game and comes home here; Archon's cast never appears in the
  game, and the game's cast never in WorldWatch.
- Minerva's face already has the moods and one-off expressions to carry a report
  (`orbiter-client/src/components/minerva/`, `docs/archive/briefs/minerva-face.md`). Each story kind maps to a mood in
  code (`stories-and-reports.md`, "Moods").
- The "no light mood on victims" rule becomes: a lost siege, a seized planet, a ship
  badly damaged in battle or a pilot sunk in debt is never reported with a pleased or playful mood, whoever "won". The pilot who lost
  reads it too.
- Who else reports is Koda's call; candidates are in `stories-and-reports.md`.

## Operations

**Archon:** publish page data to a separate read-only store; check for work in flight before deploying;
fake everything outside the process in tests; keep one document for newcomers.

**Here:**
- The read-only store goes one step further: it's static files on a host that isn't ours to run
  (`architecture.md`). Each publish is written whole to a new directory, then the manifest is switched to
  it in one write, so a reader never sees half of one publish and half of another.
- Publishing is a step of its own that checks nothing is half-written before it runs.
- Tests fake the chain (a local chain from `npm run local` with scripted moves, or recorded logs), the
  model and the voice service. Then one run against the testnet.
- This folder is the newcomer's document. Update it with every change.

## Where the game is different from WorldWatch

| WorldWatch | The game's newsroom |
|---|---|
| Private to the house | Public. Nothing a model writes can be read by a person first, so every check is in code. |
| Sources of mixed trust, with roles | One firsthand source, the chain. Trust problems move to player-written text. |
| Shows must catch the news when it happens | Nothing is urgent: the game itself shows live sieges. The feed can be minutes or hours behind. |
| A model queue shared with everything else | The same, if it runs on Vger. Fine, because nothing is urgent: the newsroom is the lowest priority. |
| A live server for pages | Static files. No logins, no server-side code, no API to attack. |
