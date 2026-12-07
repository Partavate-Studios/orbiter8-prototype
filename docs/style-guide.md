# Orbiter 8 style guide: the lit glass look

**Status: a proposal (2026-12-06), drawn in one mockup, built nowhere.** Koda liked the direction
("the general aesthetic… I like it a lot. Especially with the animated shimmer") and asked for a guide
to rebuild the mockup from; "if that works, then we might apply the guide to the remaining UI". Until
he approves it, [`ui-guide.md`](ui-guide.md) and [`color-guide.md`](color-guide.md) are still the rules
for the game. Where this guide would change them, it says so (section 15).

The picture that goes with it: [`mockups/shine/desktop.png`](mockups/shine/desktop.png), and the live
page `mockups/shine/desktop.html` for everything that moves. Each value below is the one used there.

## 1. What we're after

In Koda's words (2026-12-06):

- "Very sci-fi… I like the sparkle and the glimmer and the shine and the glow."
- "It has sharp corners where ours tend to be softer. I do like softer corners."
- "The translucent purples and blues are dreamy."
- "I love the liquid feel of the shines… too much will annoy people, so subtle is generally good."
- "People relate to cards being a collectable thing, like Magic: The Gathering. I want to give that vibe
  when they have selected something they can own."
- "Keeping the primary loop actions tucked together in the bottom right… keeping all of the layout
  sensible and intuitive… and also looking shiny and slick."
- Minerva: "she's basically your co-pilot… I'm not sure how to visually translate this into the UI both
  effectively yet subtly."

In one line: **a calm panel of lit glass over a loud universe, with a collectible card in your hand
and a co-pilot at your elbow.**

## 2. Principles

Each has a number, so a review can say "this breaks P4".

| # | Principle | What it means when you build |
|---|---|---|
| P1 | **The loop lives bottom right.** | The card, what you can do with it, and Minerva sit together in the bottom right. Selecting, reading and acting never cross the screen. |
| P2 | **Each corner has one job.** | Bottom right: act. Top right: choose (what's in this system). Top left: you, and the tools. Bottom left: explore (the map). The middle is the world, and nothing rests on it. |
| P3 | **What you can own is a card.** | A planet, a ship and (to a degree) a star show as a collectible playing card. A moon or a station shows on its planet's card, never as a card of its own. |
| P4 | **Glass, not paint.** | Surfaces are translucent purples and blues with lit edges. A solid, bright fill is kept for the one main action of a menu. |
| P5 | **Soft corners.** | Every corner is rounded. No cut or sharp corners, even on the most sci-fi part. Hexagons are the one angular shape, and they belong to the galaxy. |
| P6 | **Light means something.** | Yellow light is you. Pink light needs you. A card's light is its body's color. Light that moves along an edge is Minerva working. Nothing glows just to glow. |
| P7 | **Shine is quiet.** | At rest, the screen is nearly still. A shine crosses something rarely, briefly, and never two at once. Shine also answers the pointer: it's how a thing says "you can press me". |
| P8 | **Icons in the HUD, words in the menus.** | Around the world, a control is an icon in a gem, with its word only on hover or under it in a row of tools. Inside a menu or on the card, actions have words. |
| P9 | **The phone is a first-class screen.** | Every part has a phone form, checked at 390 × 844. The phone keeps its bottom card and tab bar. |
| P10 | **Cheap to draw.** | Every effect must be one the browser draws once and keeps (section 14). If it needs an SVG filter or a blurred backdrop, it isn't in the language. |
| P11 | **Koda's standing rules hold.** | Menus are big and the buttons are the game; ports show trade codes; yellow and pink keep their meanings; buttons stay purple and lavender; names fit at their longest (`ui-guide.md`). |

## 3. Layout

### Desktop

```
┌──────────────────────────────────────────────────────────────────────────┐
│ ┌ you ───────────┐                           ┌ this system ────────────┐ │
│ │ profile bar    │                           │ every body, always open │ │
│ └────────────────┘                           └─────────────────────────┘ │
│  ⚙  ◉  🏆  ⚔  ?   ← tools, Settings first                                 │
│                                                                          │
│                         the world (nothing rests here)                   │
│                                                                          │
│                                      ┌ Minerva: her face, her one line ┐ │
│ ⬡ galaxy   ☀ star                    └─────────────────────────────────┘ │
│ ┌ map ─────────┐                     ┌ actions ───┐  ┌ the card ───────┐ │
│ │ minimap │zoom│                     │ Port       │▐ │ title           │ │
│ │         │    │                     │ Shipyard   │▐ │ picture         │ │
│ └─────────┴────┘                     │ Armory     │▐ │ what it is      │ │
│                                      └────────────┘  └─────────────────┘ │
└──────────────────────────────────────────────────────────────────────────┘
```

| Corner | Holds | Notes |
|---|---|---|
| **Top left** | The profile bar (you, your ship, credits, cargo). Under it, the tools as a row of gems: **Settings, Chat, Ranks, Sieges, Help**, in that order. | The tools are used least, so they're smallest and farthest from the loop. |
| **Top right** | The strip of bodies: the star, each planet and the belt in orbit order, each with marks for what's at it. Always at full width; it never collapses and has no arrows. Its last control is the Objects gem (the full list), with its count. | The system's name heads it. |
| **Bottom left** | The map: the minimap, and every zoom control. The galaxy button (three hexagons) hangs over its top left corner; the star button (or black hole) over its top right. | "We would only use the minimap to explore, which you would do sometimes." |
| **Bottom right** | The card at the far right; its attachments as tabs behind its left edge; the actions to its left; Minerva's bar across the top of both. | The primary loop: select, read, act, hear back. |
| **Middle** | The world. | A menu may cover it while open; nothing else does. |

Margins: 16 px from the screen's edge; 12 px between parts of one corner.

### Phone

Unchanged in layout from today: the profile bar across the top; Minerva and the system block under it;
the strip, then the card, across the bottom; the tab bar (My ship, Objects, Map, Chat, More) below.
The phone takes the look, not the new corners. The card on a phone is the card's *face* laid on its
side (picture left, readouts right), as today.

### Menus

A menu (Trade, Shipyard, Colony…) is a sheet: one big frame, sliding up, as today. **Proposed:** on
desktop it rises from the bottom right, over the actions, with the card still in view beside it, so a
trade is read against the card that offers it. On a phone it covers the screen below the profile bar.

## 4. Color

The palette is the game's own (`orbiter-client/src/libs/palette.js`, `color-guide.md`); nothing is
replaced. New here is how surfaces are mixed from it.

| Token | Value | Use |
|---|---|---|
| Space | `#150f2a` → `#0b0916` | Behind everything |
| Glass, deep | `#130d27`, `#0d0920` | The lower part of every frame's fill |
| Glass, lit | 17% of the frame's color over `#150f2b` | The top of every frame's fill |
| Lavender | `#b9a0ff` | The default frame color; icons' rings |
| Brand | `#7b4fe6`, `#8b5cf6` | The profile bar's frame; the main action |
| Blue | `#3d6bff` | Mixed into glass buttons with brand purple ("dreamy") |
| Text | `#f1eefa`, `#bdb5d4`, `#9088aa` | Main, secondary, hints |
| Yellow | `#ccff00`, `#ebff99` | You, and what's yours or good for you |
| Pink | `#e1177c`, `#ff6fb0` | Needs you. Never on a button. |
| Body colors | `PLANET_COLORS`, `STAR_CLASSES`, `CARD_THEMES` | A card and its picture |
| Goods | `GOODS_COLORS` | A good's code and gem, never alone |

**The frame color** (`--c`) is the one variable a part sets. Everything else (border, inner line,
corners, glow, the tint of the glass) is mixed from it, so a blue card and a lavender panel are the same
code.

**The sky:** four wide, faint radial hazes (purple `#4a22a0`, blue `#1f4bb0`, magenta `#9a2a8a`, deep
purple `#3a1d6e`, each under 35% opacity) over the space gradient. The interface never borrows these
hazes; they're the universe's.

## 5. Type

Ubuntu, as now. Sizes at desktop and phone alike:

| Role | Size, weight | Example |
|---|---|---|
| Caption | 9.5 px, bold, capitals, 1.4 px spacing, in the frame's color | `PORT`, `CREDITS`, `SPACE STATION` |
| Body | 11.5–13 px, regular | Readouts, rows |
| Value | 15–17 px, medium | "Trade", "545¢" |
| Title | 19–22 px, medium | "Sol", a menu's name |
| Main action | 17 px, bold | "Buy 2 Equipment" |

- A caption sits *above* its value, never beside it.
- A value that is yours (credits) may carry a soft glow of its color (`text-shadow: 0 0 10px`); nothing
  else glows as text.
- Trade codes keep their 1.5 px letter spacing.

## 6. The frame

The one shape everything is made of. A frame has, from outside in:

1. **Glow:** `0 0 14px` of the frame's color at 42%.
2. **Border:** 1.5 px, the frame's color at 72%.
3. **Inner line:** 1 px, 3 px inside the border, the frame's color at 34%.
4. **Lit corners:** the border drawn again, 2 px, brighter (the color mixed 45% toward white), showing
   only at the four corners.
5. **Glass:** the fill, lit at the top (section 4), with two faint diagonal streaks at 112° (4% and 3%
   white): the sheen that's always there.
6. **Inner glow:** `inset 0 0 20px` of the frame's color at 16%.

Optional, for the parts that matter:

- **Edge light:** a 2 px line along the middle 56% of the top (or bottom) edge, fading at both ends.
- **Jewel:** an 8 px diamond on the edge light, white to the frame's color, glowing. At most one per
  edge. Side jewels only on the card and on a menu.
- **Glint:** a four-point star on a corner, twinkling (section 12). At most two per frame, and only on
  the card, a menu and the profile bar.

| Part | Radius | Corner length | Edge light | Jewels | Glints |
|---|---|---|---|---|---|
| Profile bar | 18 | 22 | bottom | bottom | 1 |
| Panel (strip, map, actions) | 18 | 22 | top | top | 0 |
| The card | 16 | 36, 3.5 px thick | top and bottom | top, sides | 2 |
| Menu sheet | 22 | 30 | top | top, sides | 2 |
| Tile (a button with words) | 14 | 16 | none | none | 0 |
| Pill (Minerva's bar) | half its height | 17–19 | top | none | 0 |

**A well** is the opposite of a frame: sunk, not lit. `#0d0920` to `#100b22`, a 1 px `#3f3566` border,
and an inner shadow. Readouts, the minimap's picture and the card's text box are wells.

## 7. Controls

| Control | Looks like | Used for |
|---|---|---|
| **Gem** | A round, lit button: a radial fill of its color, a bright dot of light at the upper left, a 1.5 px rim, and a faint ring 5 px outside it. A white icon at 58% of its size. | Every HUD icon button: tools, Objects, zoom in and out. 34–42 px. |
| **Tile** | A small frame: a gem, a caption, a value. | An action with words: Port, Shipyard, Armory; a pair of readouts in a menu. |
| **Glass button** | Translucent purple into blue (`#8b5cf6` at 40% to `#3d6bff` at 28%), a lavender rim at 60%, a line of light under its top edge. | A HUD button that needs more weight than a gem, without shouting. |
| **Main action** | The solid pill: light lavender to brand purple to deep purple, a pale rim, a jewel at each end. | **One per menu.** The thing the menu is for. Never in the HUD. |
| **Tabs** | A pill in the card's color; the chosen tab is lit, the others deep. | The card's parts on a phone. |
| **Rail** | A well with a lit thumb. | Zoom; a trade's slider (its thumb a diamond). |
| **Count** | An 18 px dark pill with a lavender rim. | How many: objects, unread, steps. Pink only when they need you. |

**States, the same for every control:**

| State | Change |
|---|---|
| Rest | As drawn. |
| Hover | A shine crosses it once (0.7 s), its rim brightens toward white, its glow grows by half. |
| Pressed | It sinks: the glow goes, the fill darkens 10%, it moves down 1 px. |
| Selected | Rim in white, glow in the selection's color, inside and out. |
| Disabled | 45% opacity, no glow, no shine. |
| Busy | Minerva has it: the edge light runs along its border until it's done (section 13). |
| Needs you | Pink rim and glow. Never combined with a shine. |

Two tiles side by side are **a pair**; three are **a row**. A pair is the default for two things of
equal weight (Port and Shipyard; your credits and your holds).

## 8. The card

**What gets a card (P3):**

| Selected | Shown as |
|---|---|
| A planet | Its card. |
| A ship | Its card. Yours carries the yellow badge. |
| A star, a black hole | Its card, plainer: a star is owned only by having a keeper. |
| An asteroid section | Its card (it can be claimed). |
| A station or a moon | **Its planet's card**, with that attachment's tab lit and the actions panel showing what the attachment offers. |

**Anatomy,** top to bottom (252 × 352 on desktop):

1. **The frame:** in the body's color, with thick lit corners (the "detailed border" of today's card).
2. **The title banner:** a pill in the body's color, its name in dark type, and at its right a small gem
   with one fact (a planet's size, a ship's class).
3. **The picture:** a well with the body in its own sky, and its attachments drawn round it. A band of
   **foil** crosses it slowly: the card's own shine.
4. **The type line:** what it is, in capitals ("PLANET · TERRESTRIAL"), and its owner at the right.
5. **The text box:** a well with its readouts, as rows.
6. **The foot:** its place in the galaxy as a collector's number ("SOL · 3 of 9"), and the game's name.

**Attachments** are tabs tucked behind the card's left edge (the card drawer Koda likes), one per
planet, station and moon. The chosen one is lit and pulled out a little.

**States:** yours: the yellow badge on the top right corner. Under siege: a pink outer frame (pink
needs you), no foil. Someone else's: their call sign on the type line.

**The actions panel** sits to the card's left: the selected thing's name, then its actions as tiles,
most used first, then anything worth reading before you act (a port's prices). On a phone the actions
are the card's own row, as today.

## 9. Icons

- Drawn on a 24-unit grid, 2-unit white strokes, round caps and joins, no fills except small solid
  parts (a head, a dot).
- An icon always sits in a gem or a tile, never bare on the world.
- One icon, one meaning, everywhere: the two arrows are trade; the bracketed ship is the yards; the
  shield is the armory; the list is Objects; the antenna is chat.
- **The galaxy is three hexagons,** because the galaxy is a hex grid. It's the one icon that is its own
  button: three glass hexagons, corners softened, overlapping, hanging over the map's frame. The
  hexagon where you are holds a yellow dot.
- **The star button** is the star itself, in its color, glowing. A black hole is a dark disc in an
  orange ring.
- Yellow inside an icon means you (your dot on the map). Never tint a whole icon yellow or pink.

## 10. The strip of bodies

Each body is a small sphere in its own colors, in orbit order. Under it, marks for what's there: a
rounded square for a station (green and glowing when it has a port), a dot for a moon. The selected
body has a white ring glowing in its color; a selected attachment's mark grows and lights the same way.
A green dot above a body is as today (something there is yours or open to you).

## 11. The world

- **Orbit lines** glow by being drawn twice: the line, and a wider one under it at 10–14% opacity.
- **The selection ring** is today's dashed ring, lit the same way, with four small jewels on it.
- **You** are yellow: a dashed yellow ring round your ship, a soft yellow disc under it.
- **A particle trail** follows the selection: about once a second each body in it leaves a dot where
  it is; the dot stays put on the map and shrinks to nothing over 8 seconds, then is removed. So the
  selection always shows where it has been. (Koda's earlier effect, brought back; he called it a
  particle effect, and "particle trail" is the usual name: each dot is a particle with a lifetime, and
  the body is its emitter. Trails drawn as a line are "ribbon trails"; map people say "breadcrumbs".)
  - **A planet's selection is the whole planet** (Koda, 2026-12-06): the planet and everything attached
    to it (moons, stations) each leave their own trail. Selecting a station selects that part of the
    planet, so the same family leaves dots; the moons and stations draw loops round the planet's path.
  - **A dot starts smaller than its body**, not at the body's size: Koda tried full size and smaller
    "looked a little better". Proposed: about 60% of the body's width (to tune by eye), in the
    selection's color.
  - At most 8 dots alive per body. A ship or a star leaves one trail.
  - Not built: the mock (`mockups/shine/desktop.html`) trails only the station, in fixed white dots.
- **Glints:** a handful of four-point stars in the sky twinkle slowly. No more than six in view.

## 12. Motion

"Too much will annoy people, so subtle is generally good."

| Motion | Where | Timing |
|---|---|---|
| **Sheen** | The main action; the card's chosen tab | A 46 px band of light, leaning 22°, crosses in about 2 s, once every 5.5 s. Never two in step. |
| **Foil** | The card's picture | A wide, faint band of blue and violet drifts across in 9 s, then rests. |
| **Hover shine** | Any control under the pointer | One pass in 0.7 s; not again until the pointer leaves and returns. |
| **Twinkle** | Glints | Grows, turns 18° and fades over 3–5 s, each on its own clock. |
| **Particle trail** | The selection: a planet with its moons and stations, or a ship | A dot a second from each body, each shrinking for 8 s from a little under the body's size. |
| **Edge run** | A frame Minerva is working in | The edge light travels round the border, one lap in 1.6 s, until she's done. |

Rules:

- **At rest, at most three things move on screen** besides the world itself: one sheen, the foil, the
  glints.
- Only `transform` and `opacity` are animated.
- With "reduce motion" on: no sheen, foil, twinkle or edge run; hover brightens without a shine; the
  trail stays (it's information) but dots fade instead of shrinking.
- Nothing loops faster than once every 3 seconds, except while Minerva is working.

## 13. Minerva

She's the co-pilot, so the interface's feedback is hers.

- **Her bar** sits across the top of the card and its actions: her face, and **the one line she's
  saying**. Every message the game shows the player is a line of hers there, in her voice (blunt, dry,
  literal; `backstory.md`): "Docked at the I.S.S.", "Waiting on your wallet.", "That didn't go through."
  No toasts elsewhere.
- **Her face reacts** to what you do, with the expressions she already has
  (`components/minerva/minerva-poses.js`): she looks toward what you select; nods when you send a move;
  `scanning` while it's on its way; `noted` when it lands; `wince` when it fails.
- **Her light:** while she carries out a move, the edge light runs round the frame the move came from.
  A jewel turns pink when she needs you (the wallet is waiting).
- The session key lives in her bar: it's how she's allowed to act for you.

## 14. Performance

The look is built from what a browser draws once and then only moves.

| Allowed | Not allowed |
|---|---|
| `box-shadow`, gradients, borders, `border-radius` on HTML boxes | SVG filters (`feGaussianBlur`, `feDropShadow`…) |
| A second, wider, faint stroke or a gradient disc for glow in the world | `backdrop-filter` (blurring what's behind glass) |
| Animating `transform` and `opacity` | Animating shadows, gradients, sizes or positions |
| `filter: drop-shadow` on a few small, still things (lit corners, glints) | Any `filter` on something that moves or is large |
| `mask` with plain gradients (the lit corners) | Patterns under skews; many layers fading at once (the freezing scene's lesson, `review.md`) |

Budgets: at most 8 trail dots per body (a planet with a station and three moons is 40; if that's too
many on a phone, leave dots less often before dropping bodies); at most 6 glints in the sky and 2 per frame; one sheen at a time. Measure
on a phone before each release: the harness's traces (`orbiter-client/dev/harness/README.md`), and the
phones where the freezing scene glitched.

## 15. What this would change in the current guides

For Koda to accept or strike, one by one. Nothing changes until he does.

| # | Today (`ui-guide.md`) | This guide |
|---|---|---|
| S1 | The card is bottom left; the dock bottom right; the system block top right; Minerva top center. | The corners of section 3. |
| S2 | The strip sits over the card and folds. | Top right, always open. |
| S3 | A station or moon takes the card's face; tabs run down the card's spine. | The planet's card always shows; attachments are tabs behind its edge (P3). |
| S4 | One action row across the card's bottom, the main action a pill. | On desktop, an actions panel beside the card, as tiles. The phone keeps the row. |
| S5 | Menus slide up in the middle. | On desktop, from the bottom right, beside the card. |
| S6 | Minerva's plate is the activity window, top center. | Her bar on the card, with her one line. |
| S7 | Messages appear where they happen. | All of them are Minerva's line. |
| S8 | HUD buttons are tinted by what they open (`HUD_TINT`). | Gems are lavender; only Ranks keeps its gold, and yours its yellow. Open: keep the tints as each gem's color? |

## 16. Applying it

If the rebuilt screenshot holds up, in this order:

1. The tokens and the frame, gem, tile and well as classes in `hud/kit.css` (they replace no art).
2. The HUD's corners on desktop (S1, S2), behind a setting until Koda has played with it.
3. The card as a playing card (S3, S4), on desktop then phone.
4. Minerva's bar and her one line (S6, S7).
5. Every menu, one at a time, as sheets in the new look.
6. The intro and the title, last.

Each step gets a mockup first where it changes a screen Koda made, and a check at phone size.

## 17. Open questions

- The tools' tints (S8).
- A star's card: how plain? It has a keeper, not an owner.
- Where a second pilot's ship card goes when you're comparing (today: one card at a time).
- The trail on a phone: worth the dots on a small screen?
- The trail's starting size (about 60% of the body proposed), and whether moons' dots should be fainter
  than the planet's so the planet's path stays the clearest.
- Whether the foil on a card should be rarer for common things and richer for rare ones (a collector's
  touch that would need a notion of rarity).
