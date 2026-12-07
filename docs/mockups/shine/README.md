# Shine: the HUD and a menu, relit

A mockup for Koda (2026-12-06), not game code. He showed a phone game whose sci-fi interface he likes
(glowing double borders, jewels on the frames, sparkle, glimmer) and asked whether our whole UI could
look more like it "without losing the unique flavor of what we have", knowing we're limited by what SVG
can draw quickly. He also liked its two tiles on one row, which is how he once pictured the Port and
Shipyard buttons.

**Waiting on Koda: nothing here is built.** Restyling a screen needs his approval first (`CLAUDE.md`).

| File | What it is |
|---|---|
| `compare.png` | Today's game beside the mock: the HUD with a station selected, and its Port of Trade menu. |
| `hud.png`, `menu.png` | The two mock screens at phone size (390 × 844, drawn at 2×). |
| `shine.html` | The mock as a page: open it in a browser to see the twinkles and the buttons' sheen move. |
| `desktop.png`, `desktop.html` | The desktop (1440 × 900) in the same style, laid out as Koda described on 2026-12-06 (below). |
| `title.png`, `title-named.png`, `title-new.png`, `title.html` | The title screen in the same style, in its three cases (below). |
| `src/` | `template.html`, `template-desktop.html` and `template-title.html` (edit these), `build.py` (inlines the game's art and scatters the stars), `shot.mjs` (the pictures). |

Rebuild, from the repo's root:
`python3 docs/mockups/shine/src/build.py . docs/mockups/shine/shine.html`, then
`node docs/mockups/shine/src/shot.mjs $PWD/docs/mockups/shine/shine.html docs/mockups/shine`.

## What's borrowed

- **A lit double border** on every frame: a bright line, a faint one inside it, and a soft glow outside.
- **Brighter corners**, a **light along the top edge**, and a small **jewel** where the light sits (and at
  the sides of the card, the menu and the main button).
- **A sheen across the glass**: faint diagonal streaks inside each frame.
- **Gems for icons**: every round button is a lit gem with a ring round it.
- **Readouts in a bar** with lit dividers: the pilot's plate shows credits and cargo as cells.
- **Two tiles on a row**: Port and Shipyard on the station's card; your credits and holds at the top of
  the trade menu.
- **Sparkle**: a few four-point stars twinkle on corners and in space; a sheen crosses the main button
  and the selected tab every few seconds.
- **A richer sky**: purple, blue and magenta haze behind the stars, and glows under orbit lines.

## What stays ours

- **Soft corners.** The reference is all sharp, cut corners; every frame here keeps our rounded ones, and
  buttons stay pills.
- **The purples and lavenders**, with a card in its body's color (Earth's blue here). The reference's main
  button is gold; ours stays purple. **Yellow** still means you (your ship's ring, My ship, your credits);
  nothing is pink, because nothing needs attention.
- **The layout**: the pilot's plate, Minerva, the star system block, the strip of bodies, the card with
  its drawer of pills, and the dock are where they are today.
- **The art**: Minerva's face, the ship and the station are the game's own drawings.

## What changed besides the look (to decide separately)

- On the station's card, **Trade and Yards became the Port and Shipyard tiles** on one row, and Armory a
  smaller tile. Today Trade is the one big button and Yards and Armory are small round ones.
- The trade menu here **leaves out the picture of your holds** ("Slide a good") and the amounts
  ("Buys 300"): the mock shows the style, not a new trade screen.

## Will it draw fast enough?

The mock is built the way the HUD already is (HTML and CSS, since the menus left SVG on 2026-11-22), and
keeps to what's cheap:

- Every glow is a `box-shadow` or a gradient on an HTML box. The browser draws those once and keeps
  them. There are **no SVG filters** (blur, glow), which are what makes SVG slow.
- In the world, a "glow" is a second, wider, faint stroke or a gradient circle under the thing, not a
  filter.
- Only `transform` and `opacity` are animated (the twinkles and the sheen), which don't make the browser
  redraw anything.
- Two small `drop-shadow` filters remain, on the lit corners and the star glints. They're static, but
  they're the first thing to cut if a phone struggles.

Not measured yet. The freezing scene's glitches on some phones (`docs/review.md`) are a warning: before
building, try `shine.html` on the phones that glitched.

## The desktop, from the style guide (`desktop.png`, second version)

Rebuilt on 2026-12-06 from [`docs/style-guide.md`](../../style-guide.md), which Koda asked for after the
first desktop mock ("the general aesthetic… I like it a lot"). The guide is the source for every choice
here; read it first. The first version is in git (6858b49).

Koda's layout (2026-12-06): the card bottom right "where most of the activity happens"; the minimap and
all its zoom bottom left; the tools under the profile, Settings first and Help last; the strip of bodies
top right, always at full width.

What his review of the first version changed:

| He said | Now |
|---|---|
| Don't say "Galaxy map"; just an icon. Let the hexagons overlap outside their container. The white-edged purple button "doesn't look very good in context". | Three glass hexagons hanging over the map's corner, with your yellow dot in one. No words (a tooltip). |
| Galaxy map on the left, Sol on the right. | The hexagons top left, the star top right. |
| Make that whole widget sharper and more usable. | Zoom is a rail with a gem at each end, and a picture at each stop (your ship, the whole system) in place of words; the minimap shows what the screen is looking at as a box. |
| "All 55 objects" looks out of place. | A gem with the list icon and a count, like every other HUD button. |
| A port is selected, "but it doesn't look like a playing card". Cards for what you can own; "a moon or station only by way of what it is attached to". | Earth's card, as a collectible: banner, picture with foil, type line, text box, collector's number. The station is a lit tab behind the card's edge, and its services are the actions panel beside it. |
| A trail of dots behind the selected object, each shrinking over 8 seconds. | Built in the live page: the view follows the station round Earth, and it leaves a dot a second. |
| The shine as a rollover effect. | Every button: one pass of light on hover, and a brighter rim. |

Still my guesses, for his review: Minerva's bar across the top of the card and actions, with her one
line (S6, S7 in the guide); menus rising from the bottom right (S5, not drawn); the phone keeping its
layout.

## The title screen (`title.png`, `title-named.png`, `title-new.png`)

Koda (2026-12-06): the logo "feels forced into the scene"; the difference between a first-timer, a pilot
with a name and a pilot with a ship "isn't very intuitive"; "if it finds you, the title screen should
probably say a bit about you and your ship"; and it could have a way in. A mock; nothing is built.

- **The logo is the planet.** Today it sits on a dark band laid across the scene. Here the logo's arc is
  Earth's sunlit edge, its little ship is in orbit over it, and the name lies across the night side. The
  sun, the station, the Moon and Orbiter 8s flying a lane stay from today's scene.
- **The screen is about who it found**, in one block under the logo: Minerva's line, a card, and you.

| It found | Minerva says | The card | Beside it | The button |
|---|---|---|---|---|
| A pilot with a ship (`title.png`) | "Welcome back, Trader1. Your Hauler is docked at the I.S.S., where you left it." | Your ship's card, face up: name, number, holds, cargo, where it is | Your name, credits, planets, where you were last seen, your standing | **Launch** · Back to the I.S.S. |
| A name, no ship (`title-named.png`) | "Trader1. Your name is on file. Your ship isn't." | An empty place for a card: "No ship yet" | Your name, and three steps with the first ticked | **Continue your story** |
| Nobody (`title-new.png`) | "I don't know you yet." | A card face down, with Minerva's seal | "No name on file", the three steps | **Begin**, and "Flown before? Connect your wallet" |

- **The way in** (in `title.html`; "Replay the way in"): about 3.5 s. The sky fades up, the sun's light
  comes, the arc draws along the planet's edge like a sunrise, the name rises, the traffic appears, then
  Minerva's bar comes up and the card is dealt onto the table. Only `transform`, `opacity` and one
  `clip-path` move. Skipped under "reduce motion".
- Settings and Network are gems, top right; the network pill stays top left.

Guesses for Koda: "Launch" for today's "Continue"; the three steps; the standing line; while it's still
looking for you (today's "Loading…") the card would lie face down and Minerva would say she's looking
(not drawn); the phone layout (not drawn: the card and the block would stack under a smaller logo).

**A scene to borrow from** (Koda, 2026-12-06): Enterprise Circuit's station window,
`~/dev/enterprise-circuit/client/src/components/WindowView.vue`. You stand in a station room looking out
of a wide eight-sided window (a mask) at a star, a planet rising and growing brighter over 40 s, and
traffic round a station (`assets/scenes/OrbitingStation.svg.vue`); wall panels each side show a spinning
gyroscope, a moon, a readout and a station. Its first version (commit 58eae69) flew an Orbiter 8 with its
engines lit past the window between the star and the planet. Storyboard panel 3
(`storyboard-panels/about-panels/AboutPanel03.svg.vue`) has the other fly-by: one ship passes behind the
planets and a big one crosses in front. Not used in this mock; a window frame round the title's view, or
the fly-by in front of and behind the planet, are the obvious things to take.
