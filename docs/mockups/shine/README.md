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
| `title-*.png` | Stills of the title-screen lab page (below). `title.html` is the superseded second version. |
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

## The desktop, third layout (`desk3.png`, `desk3-trade.png`)

Koda (2026-12-08) went back to `desktop.png`, not the window version, as the base. His notes: the strip is
bigger than it needs to be and needn't say Sol (the map does); the objects button belongs somewhere else;
swap the left corners. The corners now read as two rows:

| | Left | Right |
|---|---|---|
| Top: the world | Where you are: the map, its zoom, the galaxy's hexagons hanging off its bottom corner | What's here: the bodies only, one slim row; the full list ("55 objects") is a drawer pull tucked under it |
| Bottom: you | Who you are: the plate on the bottom edge, the tools above it | What you're doing with the selected thing: Minerva, the actions, the card |

The zoom rail lost its ship and rings stops (Koda couldn't tell what the ship was for; the slider says
enough). Koda: the redesign doesn't follow every element of a mock; anything odd has to earn its place.

**Menus on desktop** (`desk3-trade.png`): a menu opens against the right edge, below the strip. The card
slides left to make room (with its tabs, and Minerva's bar on top of it), and the world slides left with
it, so the thing you're acting on stays in sight. Left to right: the world, the thing you picked, what
you're doing with it. Menus always open in the same place. Koda's idea (2026-12-08), after the first try
(the menu over the actions, beside the card) blocked everything.

## The HUD as a window (`hud2.png`, `hud2.html`)

Koda (2026-12-07), after the title lab: "show me a mockup of the UI you're imagining". Desktop only; the
phone comes later and can be simple. A mock (`src/hud2.py` re-lays the desktop mock's parts); nothing is
built. It replaces the style guide's S5 to S7 if he takes it.

Second pass (Koda, the same day: the top left was empty, the strip was bigger than the old one and named
Sol twice, and the objects button might go at the bottom; "you decide everything else"). Each corner has
one job again, and the bottom edge is three tools either side of Minerva.

| Where | What | Why |
|---|---|---|
| The frame | Clear glass with a lit frame; a thin sill, no floor. | The map needs the height. |
| Bottom center | Minerva's console: her one line on its screen, the session key as its key. | In place of her bar on the card. |
| Bottom edge, left | Objects (the list of everything here, with its count), Sieges, Ranks. | The world's tools. The objects button left the strip. |
| Bottom edge, right | Chat, Help, Settings. | Yours. Three a side, so the console sits in the middle of a balanced edge. |
| Top left | You: name, credits, holds. Your ships hang from the plate like the tabs behind the card: the one you're flying is lit yellow and drawn out, the others say where they are, and room for another is face down with Minerva's seal. | You were squeezed beside the console; the corner was empty. Switching ship is a transaction (`design-ideas.md`). |
| Top right | The strip, bodies only: no title, no button. A "3" on Earth is the line at its port. | The map already says "You're in Sol". |
| Bottom left | The map, its zoom, the galaxy's hexagons. | Where Koda laid it out. |
| Bottom right | The actions and the card. "12 berths · 3 ships waiting", "Your turn at berth 7… 3:40 left". | Where Koda laid them out; ports show how busy they are. |

Not shown: a display switching on (the television effect and the projector lines are for big displays,
one at a time: a menu, the galaxy map); the pink light along the frame while the wallet waits; a card
face down for something unscanned (everything in Sol is known). Guesses throughout: which tools go left and right, the ships hanging from the plate, what the console's key is.

## The title screen (third version: a lab page in the dev client)

**Approved as a mockup (Koda, 2026-12-06): "I'm happy with the title screen."** Build it for real in the
same pass as the rest of the UI work covered here (the style guide, the HUD), not before. Until then
the game's title stays as it is and this stays a lab page.

Not a static mock any more: the try-out runs on the game's real title scene, at **`#/title-lab`** in a dev
build (`npm run local`, then http://localhost:8080/#/title-lab; the game's own title has a way back).
`orbiter-client/src/components/title/title-lab.vue`. Nothing in it is wired to the game, and the game's
title screen still opens as before. Stills: `title-1-splash.png`, `title-2-title.png`, `title-3-switching-on.png`, `title-4-display.png`, `title-5-first-visit.png`, `title-phone.png`.

How it got here (all Koda, 2026-12-06): the first version (git 844f705) drew the logo as a blue planet
("doesn't really complement the logo"); the second (602ed29, `title.html`, kept for the record) was a
drawn observation deck ("not very good"). Then: use his own sunrise (Enterprise Circuit's window scene),
end in his title screen's positions, keep the port, the fly-by and the ships round the sun "the way I
had them", fly an Orbiter 8 up between planet and sun, use the game's art for the planet and backdrop,
take the logo off the title and give it a splash, make Minerva's button a console, and switch the
display on like an old television on the glass.

1. **Splash** (about 3.5 s): a black screen; the logo's arc wipes across, its name rises, it holds, the
   logo fades, and the black lifts quickly off the title. On the title the logo is small, top left.
2. **The scene is the title's own, as it always was**: no intro animation. (A 12 s sunrise from Enterprise
   Circuit's window scene, with an Orbiter 8 climbing between planet and sun, was tried and taken out
   on 2026-12-06: Koda didn't like it as an intro, though "the ship flyby is great". It's in git at
   5817f02 if wanted again.)
3. **A room again, lightly**: a wall round a window with a thick lit frame and two faint streaks on the
   glass, and a strip of polished floor that carries the window's light, the planet's blue and the
   console's reflection (Koda: "extra points if the floor feels reflective"). The glass itself carries
   nothing: the chain (network, account, block) and the Settings and Network gems sit **on the window's
   bottom edge**, half over the glass and half below it, as more of the console (Koda); the chain
   centered in the space left of Minerva's console, the gems in the space right of it. The logo is
   small at the top center of the window (Koda: the weight is at the bottom now), the version bottom right. On a phone there's no room beside the
   console, so they sit on the window's top edge.
4. **Minerva's console** stands on the floor at the bottom center: a stand, a sloped top with her face,
   what she says on its screen ("Welcome back, Trader1…"), and one lit power key. No other label: "people
   will see the power button and know what to do" (Koda).
5. **The pilot's display** switches on like an old television: a dot, a white line, then the picture, with
   faint scan lines; off in reverse. While it's on, the window's frame is lit at its edge (the glass
   itself stays clear, never frosted), the floor catches its light, and four faint lines run from the
   console to the display's corners, as if it were projecting it; the lines follow the picture's edges as it
   switches on and off, opening from a point and closing back to one. Its contents are the earlier mock's:
   the ship's card and the pilot's block, or the steps for a newcomer.

Changed in the game itself, and visible on today's title: **Earth is now the star map's own planet art**
(`story-planet`, slowly turning, lit side toward the sun) in place of a hand-drawn copy, which also
fixes its land spilling outside the disc; its two faint halo rings are gone. The sun is unchanged (Koda
is "on the fence" about it).

Not done: wiring (the display's numbers are made up); the phone beyond shrinking the parts; the "still
looking for you" state; the frames' styles live in the lab file, copied from the mock, not in `kit.css`.

**The first visit keeps its mystery** (Koda, 2026-12-06): the story intro brings a newcomer into the world,
so the title doesn't tell them what's coming (no "file a name, take a ship" steps). They see a card face
down with Minerva's seal, "Who are you?", and Begin. **Keep the face-down card with Minerva on its back**:
Koda loves it ("don't lose track of that"). It's `.cback` in the lab; a card's back is worth having
everywhere a card can be unknown, unowned or not yet dealt.

**To talk through later** (Koda, 2026-12-06; nothing designed):
- **A picture for each pilot.** The Polkadot App has nothing like Gravatar that he knows of. Ideas: a face
  built from chosen features; a flag or emblem built from primitives; an icon.
- **The ship on its card should look like the ship**: its art changes with upgrades, so cards and the
  like should draw the pilot's actual ship, and show its upgrades where they matter.
- **Many ships per pilot** is coming, and today's UI assumes one.

**For later: a leaderboard from the main menu** (Koda, 2026-12-06): "something like a leaderboard
should be accessible from the main menu". Not built. It would be a third gem on the window's edge
beside Settings and Network (Ranks keeps its gold, as in the HUD), opening on the glass like the
pilot's display; it should work before you connect, since it only reads the chain.

**To consider: this as the game's HUD** (Koda, 2026-12-06: "the screen overlay is so good… we may want
to modify this to be our hud in the actual game"). The pane's lit edge and sheen, the console as
Minerva's place, and displays that switch on over the world would replace the style guide's corners
for Minerva and menus. Not designed yet.

**To consider: the ping-pong dot** (Koda, 2026-12-06). It's at the top of Enterprise Circuit's connect
wallet screen: `~/dev/enterprise-circuit/client/src/components/ui/widgets/connectionIndicator.svg.vue`,
used by `ui/MenuConnect.svg.vue`. That screen's picture of three boxes (the
game, the wallet, the chain) joined by dashed lines, with a dot bouncing along the leg that's being
waited on, "was good" at showing where communication is happening and that the wallet wants the
player. Ideas for this scheme, none built: on the console's screen, as three small lamps (you, wallet,
chain) with the dot running between the two that are talking; or as the pane's edge light, running
along the frame toward the console while Minerva waits (the style guide's "edge run"). By the accent
rules the dot is pink while it waits on the player, lavender while the chain works.

**A scene to borrow from** (Koda, 2026-12-06): Enterprise Circuit's station window,
`~/dev/enterprise-circuit/client/src/components/WindowView.vue`. You stand in a station room looking out
of a wide eight-sided window (a mask) at a star, a planet rising and growing brighter over 40 s, and
traffic round a station (`assets/scenes/OrbitingStation.svg.vue`); wall panels each side show a spinning
gyroscope, a moon, a readout and a station. Its first version (commit 58eae69) flew an Orbiter 8 with its
engines lit past the window between the star and the planet. Storyboard panel 3
(`storyboard-panels/about-panels/AboutPanel03.svg.vue`) has the other fly-by: one ship passes behind the
planets and a big one crosses in front. The third version above uses its sunrise and its fly-past.
