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
| `title*.png`, `title.html` | The title screen as an observation deck (below). |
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

## The title screen: an observation deck (`title.png`, second version)

Koda (2026-12-06): the logo "feels forced into the scene"; a first-timer, a pilot with a name and a pilot
with a ship should look different; "if it finds you, the title screen should probably say a bit about
you and your ship". The first version (git 844f705) made the logo's arc the edge of a blue planet; he
didn't like it ("the blue planet shape doesn't really complement the logo"), missed the moving ships,
liked the logo-over-block layout, the block itself, and Settings and Network in a corner. He then showed
the picture behind his Enterprise Circuit window scene (a dark observation deck, a wide window over a
planet, screens on the walls) and described this version. A mock; nothing is built.

| File | Shows |
|---|---|
| `title.png` | The deck as you arrive: display closed, logo on the glass. |
| `title-sunrise.png` | The way in, 2.6 s along: the room still dark, the sun coming up. |
| `title-ship.png`, `title-named.png`, `title-new.png` | The pilot's display open, for a pilot with a ship, a name only, and nobody. |
| `title.html` | Live: the scene moves, the button opens and closes the display, "Replay the sunrise". |

- **You're on a deck over Earth.** A wall, a wide window with our soft corners, a floor that catches the
  window's light, a row of lamps.
- **The game is outside the glass, and it moves.** The sun with Orbiter 8s circling it, one leaving and
  one arriving from behind Earth; the port (the I.S.S.) with ships parked round it, ships coming and
  going, and small shuttles running between the port and the ships.
- **The way in is the sunrise** (about 7 s): the room is dark, the sun climbs from behind Earth, the
  window's frame and the floor light up, the wall's panels switch on, the logo appears on the glass, and
  the button rises last.
- **The wall holds the housekeeping:** the link (network, account, block) and the galaxy's count on the
  left, Settings and Network on the right.
- **The pilot's display is closed at first** (Koda). One obvious button at the bottom center, with
  Minerva's face, opens it on the glass and closes it again "so you can just watch". Its words say what
  it found: "Trader1, your ship is ready", "Trader1, pick up your story", "New here? Start".
- **The logo is on the glass** (to try, Koda wasn't sure): large when the display is closed, smaller and
  higher when it opens.
- The display's three cases are the first version's: your ship's card face up and "Launch"; an empty
  place and "Continue your story"; a card face down and "Begin".

Not drawn: the phone (Koda: it can be simple, without all this; likely the scene full-screen with the
logo, and the block as a sheet); the "still looking for you" state. Everything moving is `transform`,
`opacity` or SVG motion along a path; about 20 small things move at once, which wants measuring on a
phone.

**A scene to borrow from** (Koda, 2026-12-06): Enterprise Circuit's station window,
`~/dev/enterprise-circuit/client/src/components/WindowView.vue`. You stand in a station room looking out
of a wide eight-sided window (a mask) at a star, a planet rising and growing brighter over 40 s, and
traffic round a station (`assets/scenes/OrbitingStation.svg.vue`); wall panels each side show a spinning
gyroscope, a moon, a readout and a station. Its first version (commit 58eae69) flew an Orbiter 8 with its
engines lit past the window between the star and the planet. Storyboard panel 3
(`storyboard-panels/about-panels/AboutPanel03.svg.vue`) has the other fly-by: one ship passes behind the
planets and a big one crosses in front. The second version above takes its room and window.
