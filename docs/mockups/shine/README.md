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
| `src/` | `template.html` and `template-desktop.html` (edit these), `build.py` (inlines the game's art and scatters the stars), `shot.mjs` (the pictures). |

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

## The desktop layout (`desktop.png`)

Koda's observations on the desktop HUD (2026-12-06), drawn in the shine style. His, as he gave them:

- **Bottom right is where the activity is:** the card lives there.
- **The minimap goes bottom left,** with every zoom control: you explore only sometimes.
- **The tools** (Help, Sieges, Ranks, Chat, Settings) **tuck under the profile, top left, in reverse
  order:** Settings first, Help last.
- **The strip of bodies goes top right, always at full width,** so it never collapses.
- **The galaxy map is a full button that hangs over the map's edge;** the star (or black hole) gets
  the same treatment, quieter.
- **Minerva should matter more:** "she's basically your co-pilot… I'm not sure how to visually translate
  this into the UI both effectively yet subtly."

My guesses for what he left open ("just take your best guess"):

| # | Guess |
|---|---|
| G1 | **Minerva sits on the card,** bottom right, where the two of you work: her face and the one line she's saying ("Docked at the I.S.S. Port, yards and armory are open."), joined to the card by a short lit link. Every message the game shows would become her line there. The session key moves with her. |
| G2 | **The system's name and the "All 55 objects" button** head the strip of bodies, top right. The star button on the map says the name again. |
| G3 | **Each body in the strip shows what's at it** underneath: a square for a station (green if it has a port), a dot for a moon; the selected one is lit. |
| G4 | **Port, Shipyard and Armory sit three on a row** on the desktop card, which is wide enough. (The phone keeps Port and Shipyard as a pair.) The card's "docked here" note is gone: Minerva says it. |
| G5 | **The card's dotted line** to the selected object now leaves the card's left side. |
| G6 | **Menus** (Trade, Shipyard…) would open over the bottom right, from the card. Not drawn. |
| G7 | **A second card** (a planet's port or moon) would be dealt to the card's left. Not drawn. |
| G8 | **The top center is empty.** Minerva's plate was there. |
| G9 | **Phones keep today's layout** (the card and the dock along the bottom). |

Not shown in a still: her eyes turning to what you select, and the card's edge light running while she
carries out a move.
