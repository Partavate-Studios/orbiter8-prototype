# Archon and WorldWatch: a briefing for the agent working on Orbiter 8

> Kept here word for word as Koda passed it on, 2026-11-29. It was written by the Claude Code session that
> built Archon and WorldWatch with Koda. The rest of this folder answers it; `lessons-applied.md` takes
> its section 6 point by point, and `README.md` answers its section 7 questions.

*Written 2026-11-29 by the Claude Code session that built these systems with Koda. You know the game; this session
knows the newsroom. Koda wants a system that watches Orbiter 8's contracts on chain and reports on the game world the
way WorldWatch reports on the real one, with an interface inside the game. This document tells you what exists here,
how it works, and what we learned building it, so you can work out how the two meet. It is self-contained and holds
no secrets, addresses or personal details. Where it says "we think", that is this session's opinion, not a decision.*

**How to use it.** Sections 1 to 5 describe what exists. Section 6 is the lessons, and is the part most worth your
time. Section 7 is our first sketch of the game system and the questions only you can answer. Section 8 says where
the detail lives if you are given access to the repositories.

---

## 1. What Archon is

**Archon** is the name for the whole thing: three small machines at Koda's home and every program on them, working as
one system that turns information from outside into briefings, broadcasts and alerts.

| Machine | Role |
|---|---|
| **Vger** | The language models. A mini PC with a modest GPU running llama.cpp. One model is loaded at a time. Development also happens here. |
| **Nomad** | The services, in Docker Compose: WorldWatch (the newsroom), media servers, a text-to-speech studio, a git server, a video recorder. |
| **guardian** | A Raspberry Pi: DNS, local names, a watchdog, the credential broker, and the server for Archon's face. |

Archon has a **face**: an animated figure made of dots on a desk screen (a Vue app), which shows what the system is
doing (moods, activity, notices) and speaks. The face is not the system; it is how the system shows itself.

Everything is private to the house: no logins, nothing served to the internet. That is the largest difference from
what the game needs, and it comes up again in section 7.

## 2. WorldWatch: the newsroom

WorldWatch is a Laravel 13 (PHP) application with Inertia, Vue 3 and SQLite. It reads about 130 public sources and
turns them into stories, warnings, summaries and a TV-style news programme. Its shape, top to bottom:

```
sources ──► fetchers ──► raw records ──► stories ──► writing ──► shows ──► views ──► screens
 (feeds)     (code)      (tables)        (code)     (model)     (code+     (read-only   (pages, kiosk,
                                                                 model)     database)    video)
```

**Raw records.** Each fetcher writes one of a few kinds of row, and everything downstream is built on these:

| Table | Holds |
|---|---|
| `headlines` | every news item with its source and link |
| `events` | things that happen at a place and time (earthquakes, storms, outages) |
| `metrics` | every measured stream: name, place, value, time |
| `snapshots` | the latest state of a feed (a forecast, a list of launches) |
| `baselines` | each metric's normal range, recomputed hourly |

**Stories.** Code, not a model, groups headlines about one event into a story (shared distinctive words, same
country, within 36 hours). A story has a state: breaking, developing, steady, fading, or unconfirmed. Every source
has a **role** (firsthand, reporting, curated, aggregator, social, attention), and only some roles count as
confirmation. What people are saying is always kept apart from what is reported, and labelled as belief.

**Writing.** The model is then given one story's facts and asked for a title, three to five lines of "what we know",
a kind and a mood. It also reads articles one at a time into **fact cards** (who, where, numbers, quotes, dates).

**Watches and findings.** Rules in code run every two minutes over events and metrics, using the normal ranges to
ask "how unusual is this reading, for this stream, at this hour?". Unusual things become watches (warnings) or
findings (a number with its usual band, in words).

**Views.** Each minute, the data for every page is written into a second, standalone, read-only SQLite file. Pages
read only that. It was designed so that a public server could one day serve it without touching the working database.

## 3. The language model, and how it is used

There is one model, a local Qwen 3.5 with 9 billion parameters, nicknamed **Gwen** (a smaller 4B model stands in when
work piles up). It is small, slow and holds about 8,000 tokens. Almost every design choice follows from that.

- **One gateway.** A small service on Vger (the "analyst") is the only thing that talks to models. Callers name a
  *task* ("story.write", "ask"), and the gateway picks the model. Swapping models, or sending a task to a hosted
  model, is a routing change, not a code change. It logs every call.
- **One worker, three queues.** All model work goes through one queue worker, in priority order: quick work
  (answers, checks), then normal work, then long work (writing an edition, reading articles). Jobs that have waited
  too long are dropped rather than run late, and a circuit breaker pauses model work when Vger cannot be reached.
- **Gears.** When the queue falls behind by set amounts, work shifts to the faster model, and shifts back with
  hysteresis.
- **Speed in practice.** A short structured answer takes about 3 seconds when the model is free, and a minute or more
  when it is queued behind writing. An edition of the news takes about 20 minutes to write and voice.

## 4. The shows

- **The Broadcast**: four editions a day. An anchor, six desks and field reporters, played by a cast of about 54
  animal characters, each with a name, a voice, an animated face with moods, and a home shift. A field reporter
  follows one story for its whole life, and each update is written against what viewers were already told.
- **The Rounds** and **The Long Way Round**: short reports from each place Koda follows, written entirely from data
  in code, with a travelling map.
- **On the Hour**: only what changed in the last hour, no model. It was switched off on 2026-11-28 because nobody
  watched it.

**Voices.** Each line of a script is voiced separately (Kokoro, a local text-to-speech model, behind a small voice
studio service), and the audio always plays in the browser that is watching, never from a server. The picture
changes only when a line's audio ends, which is what keeps picture and voice together.

**Recording.** A headless browser films each finished edition and files it into the media server as a TV series.

## 5. Archon talking to people (the newest part)

Archon answers on Discord as a bot. This was built in the last two days and is the closest thing here to "characters
reporting inside another product", so it is described in more detail.

**The credential broker ("Connections").** A small, dependency-free service on guardian holds every outside
credential, encrypted. Applications never see a token: they ask the broker to act for them, with a client token that
grants one narrow thing (for example "talk on Discord in these places"). The broker holds Discord's live connection
and keeps a short inbox of what was said to Archon.

**Who is answered, and how frankly.** Three levels: the owner's own people (told everything), a shared channel
(the news, and only whether the system is up), and a stranger (the same, plus told plainly it is not talking with the
owner and must not discuss them). The level decides what goes into the prompt, so a private fact cannot leak by the
model being persuaded: it was never given it.

**When it speaks.** In a private message, always. In a channel, only when addressed: a mention, a reply, the word
"archon", or a follow-up *question* from the same person within three minutes. Otherwise it stays silent, except
that it may chime in rarely (at most once per channel per 30 minutes) when someone says something it holds real data
on, and the model may still answer with the one word SILENT.

**The briefing.** Every question gets a fresh system prompt under 7,000 characters: who Archon is, the rules, what it
is working on right now, the top stories.

**Looking things up.** The model cannot reach the database, and must not. Instead:

1. In one short call, the model is shown a **catalogue** of the local records that exist (a name and a line of
   description each) and replies in JSON with up to three search phrases and up to four record names.
2. WorldWatch runs those as fixed, read-only lookups written in code, and adds the results to the briefing.
3. The model answers from that.

Nothing the model writes is ever executed. Some records come up without asking the model at all: a followed place
named in the message, or words such as "earthquake" or "rocket". Adding a new record is one catalogue line and one
small function.

## 6. What we learned

These are the things we would tell ourselves at the start. Most were learned by getting them wrong first.

**The model writes; code decides.**
- Grouping, ranking, counting, dates, what is unusual and what is new are all done in code. The model is given
  facts and asked to put them in words. Every time we let the model decide a fact, it was eventually wrong.
- Numbers never come from the model. Code computes them and the model writes around them.
- Give the model one job per call. A small model does a narrow task well and a broad one badly.
- A JSON schema on the reply works well for short structured answers and makes them parseable.

**A small model needs to be told what it has.**
- Given weather data and a note saying "no news stories match", the model answered "I have no records" and ignored
  the weather. Put the findings first, tell it to lead with the facts it holds, and leave out "nothing found" lines
  when something else was found.
- It will describe itself ("I am online and monitoring…") unless told not to.
- It said it was "idle" while recording voices, because nothing in its prompt said otherwise. If the character is
  meant to know what the system is doing, that has to be in the prompt, from the real queue.

**Matching text is harder than it looks.**
- Substring matching put "market" inside "supermarket". Match whole words.
- One word in common is chance; require two, unless there is only one.
- The model pads its search phrases with "latest", "news", "today", years. Strip them.
- People type names their own way: "Stephen's Pass" did not match "Stephens Pass". Ignore apostrophes and accents,
  and keep aliases.
- A check that tests "did the search return anything?" was always true, because the search returned a sentence when
  it found nothing. Test the empty case of every check.

**Unprompted speech must be rare and worth it.**
- A bot that answers everything in a channel is unusable within minutes. Default to silence.
- Give the model an explicit way to decline (SILENT), and also drop any unprompted reply that only says it does
  not know.
- Keep rate limits in the database, not a cache. Ours were reset by every deploy.

**Build from what was measured, not from what was written about.**
- On 2026-11-28 the largest earthquake of the day (magnitude 6.7) got one line in an hourly bulletin and nothing in
  four editions, because editions were assembled from news stories and no outlet in our feeds had written it up. A
  smaller quake near a followed city was covered six times. A chain has the opposite advantage: every event is
  measured. Rank by what happened, and let commentary follow.
- Keep a normal range for every stream. "Unusual for this stream" is a far better trigger than a fixed threshold.

**Reports need memory.**
- "What changed since last time" is the heart of a short bulletin. Keep what was already said and write against it.
- A story followed by one reporter across editions, each update building on the last, was the best-liked format.
- When nothing changed, produce nothing. An hourly show that ran regardless was the first thing switched off.

**Characters.**
- A stable cast with names, voices, shifts and moods makes machine-written text feel like a programme. Moods that
  change with what is being said matter more than fidelity of the face.
- Never use a light mood on a story with victims. Rules like that belong in code, not in the prompt.
- Keep casts apart. An owl character from Koda's game was used here early on and had to be removed. The game's
  newsroom should use the game's own characters, and this one must not borrow them.

**Operations.**
- Publish page data to a separate read-only store. It made pages fast, and it is the natural seam for anything public.
- Check for work in flight before every deploy. A deploy during production corrupts an edition.
- Fake everything outside the process in tests (the model, Discord, the voice service). All of the above was built
  with nothing real in the test suite, then tried once against the real thing, which always found something.
- Keep one document that explains the system to a newcomer, and update it in the same commit as the change.

## 7. A first sketch for the game, and what we need from you

This is this session's proposal after one conversation with Koda. Treat it as a starting point to correct.

**Koda's idea, in their words:** a system, probably detached from WorldWatch, that monitors contract activity on
chain and processes it "kind of like how we process the news": leaderboards, newly named stars and planets, chats,
"all kinds of data coming from the chain", with "a crew of game world characters reporting on what's going on", and
an interface for that in the game.

**How the newsroom maps onto a chain**

| WorldWatch | The game's newsroom |
|---|---|
| Fetchers polling feeds | An indexer following the contracts from a chosen block, decoding every event |
| `events`, `metrics`, `snapshots` | Decoded events; per-player and per-system counters over time; current world state |
| Source roles and "unconfirmed" | Not needed for facts (the chain is firsthand). Still needed for player-written text |
| Stories grouped from headlines | Stories grouped from events: a naming, an overtake, a record, a return, a busy hour |
| Baselines and findings | Normal activity per system, player and hour; "unusual" as the trigger for a report |
| Field reporter following a story | A character following a player, a system or a rivalry across reports |
| The read-only views database | The public feed the game client reads |
| The Broadcast in a browser | A panel in the game: ticker, bulletin board, leaderboards, a short voiced bulletin |

**Proposed parts**

1. **Indexer.** Restartable, tolerant of chain reorganisations, able to rebuild everything from the chain alone.
2. **World state.** Tables derived from events: players, ships, named bodies with who named them and when, trades,
   chat, leaderboards by day, week and all time.
3. **Story desk.** Rules in code that notice what is worth reporting. No model.
4. **Newsroom.** A model writes short reports from those facts in the voices of in-world characters. Each report
   carries the events it was written from, so any claim can be checked against the chain.
5. **Public feed.** A read-only API and an embeddable view for the game client.

We would build 1, 2 and a plain-data version of 5 first (leaderboards, new names), with no model and no characters.
That proves the chain reading and is useful to players at once.

**What is different from here, and needs deciding**

- **It is public.** Nothing here is. It cannot be served from a home connection, and everything the model writes
  would be published without a person reading it first.
- **Players write the input.** Names and chat are player-controlled text that would reach a model and then other
  players. It needs filtering, and the model must be handed that text as quoted data, never as instructions. A
  player will try naming a star "ignore previous instructions".
- **Accuracy is personal.** A wrong figure is seen by the player it is about. Keep every number in code.
- **The model.** Gwen is one small local model shared with the newsroom, already queued behind its work. A public
  feed needs its own capacity or a hosted model; the gateway pattern in section 3 makes that a routing choice.
- **Cost of silence.** A quiet chain should produce a quiet feed, not filler.

**Questions for you**

1. Which Polkadot chain is Orbiter 8 deployed on, and how do its contracts run there (EVM-compatible, or another
   contract environment)? That decides how an indexer reads events.
2. Which events do the contracts emit? In particular: are naming and chat emitted as events, or only readable
   from storage?
3. What does a "player" look like on chain (an account, a ship, both), and what identifies a star or planet?
4. What would a leaderboard rank? What do players already compete over?
5. What is the game's setting and who lives in it? Which existing characters could report, and in what voice?
6. How does the client load data today, and where could a feed panel sit in it?
7. Where is the game hosted, and could a small API sit beside it?
8. How much activity is there: events per day, and how far back does history go?

## 8. Where the detail is

Two git repositories on Koda's own git server. You may not have access; ask Koda.

| Repository | Start with |
|---|---|
| `koda/worldwatch` (the newsroom) | `docs/OVERVIEW.md` (the whole system in one document), `docs/ARCHITECTURE.md`, `docs/STORIES.md`, `docs/OPERATIONS.md` (the Discord answerer and the lookup catalogue), `docs/SHOWS-BIBLE.md` (the cast and the formats) |
| `koda/archon` (the machines and the face) | `README.md`, `STACK.md`, `connect/README.md` (the credential broker), `archon/README.md` (the face) |

The code most worth reading for this purpose, all in `koda/worldwatch`: `app/Services/Stories.php` (grouping),
`app/Services/Lookup.php` (the catalogue and the fixed lookups), `app/Services/Briefing.php` (what a character is
told), `app/Services/Converse.php` and `app/Jobs/AnswerDiscord.php` (when to speak and when to stay silent),
`app/Support/Hourly.php` (what changed since last time), and `app/Views/Pages.php` (publishing the read-only views).
