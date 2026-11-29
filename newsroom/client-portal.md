# The portal in the game

The game's side of the newsroom: an option in Minerva's console that opens a news and information
portal, filled from the feed (`feed-format.md`). This is the only part of the newsroom inside this
repository's client, and the only part bound by the game's UI rules (`CLAUDE.md`, `docs/ui-guide.md`,
`docs/color-guide.md`).

## Koda's rule (2026-11-29)

> There would be an option inside of Minerva that would open a news and information portal. Then the
> client would reach out to the web2 server to get the data for the interface. If that connection is
> down, the client would just tell the player that news and information is offline right now. That way
> the client still doesn't *depend* on web2 tech. But when it's working, it's a nice bonus.

What follows from it:
- **Nothing fetches until the player opens the portal.** Not at startup, not in the background, not to
  show a badge. A dead feed can't slow the game, show an error elsewhere, or cost a player on a phone
  data they didn't ask for.
- **The rest of the game never reads the feed.** The leaderboard, the siege feed, chat and the map keep
  reading the chain as they do. (A later, separate decision could let them *prefer* the feed when it's
  there, such as "who's here" for crowded stars; `docs/review.md`. They must keep working without it.)

## Where it opens

Minerva's console in the HUD (`orbiter-client/src/components/hud/panels/minerva-panel.vue`) has two
pages today: **Link** (the network, your account, how you're signing) and **Under way**. The portal adds
an entry there. Two ways, for a mockup to decide:

1. **A third page, "News",** beside Link and Under way: the front page fits in the panel, and a story,
   star or pilot opens in the same panel.
2. **A "News and information" button** on the Link page that opens the portal as its own panel, larger,
   sliding up like the other menus (the project's rule: panels open in the menu container from a HUD
   icon, never as a corner card).

The second gives the portal room for leaderboards and editions, and keeps Minerva's console about your
link. **A new screen needs Koda's approval of a mockup first** (`CLAUDE.md`); working without him, save
it under `docs/mockups/` and log it in `docs/review.md`.

The intro's console (`intro-console.vue`) is another place it could appear later, as one of its pages,
before the pilot has a ship. Not in the first version.

## States

| State | When | What it shows |
|---|---|---|
| Loading | The manifest is on its way | Minerva's face in her `thinking` state; no spinner over empty boxes |
| Online | The manifest and front page loaded, deployment matches, `built.at` under 30 minutes old | The portal |
| Old | `built.at` between 30 minutes and 2 days old, or `status.state` is `behind` | The portal, with "As of 3 hours ago" at the top |
| Offline | No answer within 8 seconds, any error, a format the client doesn't know, a deployment that doesn't match, `paused`, or older than 2 days | "News and information is offline right now." with a Try again button, in Minerva's voice. Nothing else in the game changes. |

- One request at a time, no automatic retries. Try again is the player's choice.
- Keep what was loaded for the session; reopening within two minutes doesn't fetch again.
- Fetch with `credentials: 'omit'`: the feed needs no cookies and gets none.
- Minerva's face reacts as she does in the intro's console (ae1faa8): a mood per story's `mood` as it
  opens (`stories-and-reports.md`, "Moods"), `noted` on a new edition, `offline` when it's down.

## What it shows

A first sketch, for the mockup:

- **The front page:** today's top stories (headline, two lines, time, Minerva's face in its mood); a
  ticker of the latest namings and events; live counts (sieges under way, pilots active today).
- **A story:** its lines, what it follows and what followed it, and its evidence: each transaction,
  linked to a block explorer (the "kept on the record forever" of `docs/backstory.md`).
- **Leaderboards:** the boards in `feed-format.md`, by day, week and all time, with your own rank
  highlighted.
- **Names:** the newest stars, planets, moons, stations and ships, and who named them.
- **The daily edition:** read line by line, with Minerva's voice when it has audio; the line on screen
  changes when its audio ends.
- **Star and pilot pages:** from the map or a pilot's info card, "what the record says" about them.
- **The galaxy:** totals and 30-day trends (drawn simply; the game's style, not a dashboard's).

Tokens (`feed-format.md`, "Text with tokens") render as the game's own links: a pilot opens their info
card, a star opens the map at it, a planet opens its card.

## Look and color

- The game's kit (`hud/kit.css`, the `k-` classes) and its purples and lavenders. No new styles where a
  kit class exists.
- **Yellow** marks you and what's good for you: your name in a story, your rank. **Pink** only for
  what needs your attention: a story about *your* planet under siege. Never pink for news about others,
  and never on a positive story.
- The portal's own colors follow `docs/color-guide.md`; a story's mood shows on Minerva's face, not in
  a colored banner.
- **Phones:** check every screen at 390 × 844 (`VW=390 VH=844` in the harness). The front page is a
  single column there.

## Inside the Polkadot App

The open question that decides whether the portal works inside the App at all.

`docs/polkadot-direction.md` (step 3, 2026-11-13) found that **Polkadot Desktop blocks a Product's
page from fetching any other address** ("Direct network access is blocked", 403) unless the Product has
a product id and the player grants it a **remote permission** for that address. drand's relays
(`api.drand.sh`) have the same problem, and the same fix.

So inside the App:
- Declare the feed's host as a remote permission beside drand's. If the player grants it, the portal
  works.
- If they don't, or the App doesn't allow it, the portal says it's offline. That's within Koda's rule,
  but the App is the main way people will play, so check this early (`roadmap.md`, phase 0).
- On GitHub Pages and in a browser, nothing blocks it as long as the host allows cross-origin reads
  (`architecture.md`, "Publishing").

## Privacy

- The feed's host sees the IP address of anyone who opens the portal, as any website would. Say so in
  the game's help.
- The client sends nothing about the player: URLs hold no address, except a pilot shard
  (`pilots/{first two hex digits}`), fetched only when a player opens a pilot's page.

## In the client's code

A sketch, for when it's built:

- `sdk/src/feed.js`: fetch the manifest with a timeout, check the format and deployment, fetch named
  files, keep them for the session. No Vue; testable in Node. Tests: the offline states (timeout,
  bad JSON, wrong deployment, unknown format, old data) and token parsing. Each is cheap and each is a
  real failure mode.
- `sdk/src/chain/networks.js`: a `feedBase` per network (absent means the portal shows offline).
- `orbiter-client/src/components/hud/panels/news-panel.vue` (or a page of the Minerva panel), and a
  small token renderer that outputs text and links, never `v-html`.
