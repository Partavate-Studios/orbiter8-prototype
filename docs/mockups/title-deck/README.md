# The title on the observation deck

**This is the game's title since 2026-12-21** (Koda: "I like the new title screen… rebuild the title
screen based on the approved mockup but using all updated 3D assets"). It is at `/`; the title before it
is kept for dev builds at `#/title-flat`. Koda's brief of 2026-12-10 is at the end.

**The view through the window is 3D** (`orbiter-client/src/three/title-view.js`, shown by
`components/title/title-view.vue`): the same scene the flat title has, made of the game's own bodies.
The sun with its rays and three ships circling it; the space port by Earth with an Orbiter 8, a Boba and
a Moonbeam at its pads; a Polygon that passes the window every 46 seconds. One camera that sways a
little. Where everything stands in the picture is at the top of `title-view.js`. Without WebGL the deck
shows the flat scene (`title-scene.vue`) instead. `?titleAt=12` holds the scene at that second, for
pictures. The stills below are from the second pass, before the 3D view and with the beams that were
later taken out.

Still open: the calls in `docs/review.md` section 21 (K1–K14); the display's styling and switch-on are
to be borrowed by the HUD's menus (`docs/review.md`, near the end).

## What Koda wants

The title screen set in the observation deck (`docs/mockups/observation-deck.svg`, drawn by
`docs/mockups/observation-deck.py`), with **the same scene through the window as today's title** (the
real `title-scene.vue`: the sun with its circling ships, the busy space port, Earth). The title's
buttons, panels and Minerva's console have to be worked into the deck.

## The second pass (`#/title-deck`, Fable, 2026-12-11)

The title lab's parts and layout (`#/title-lab`, `docs/mockups/shine/README.md`), set into the deck and
wired to the real title.

| Still | What it shows |
|---|---|
| `deck-desktop.png` | At rest: the logo glowing on the glass; on the lit strip in the floor, the network's pill, Minerva's console with its power key, and the Settings and Network gems. |
| `deck-switching-on.png` | The key pressed: the display is a white line, the beams open with it, the logo steps up. |
| `deck-display.png` | The pilot's display: the ship's card, the pilot's panel, Launch with its jewels. The window's edge and the floor are lit, and beams run from the console to the display's corners. |
| `deck-first-visit.png` | Nobody on file: the card face down with Minerva's seal, "Who are you?", Begin. |
| `deck-settings.png`, `deck-wizard.png` | The title's own panels on the same display (`?wallet=browser` for the connect panel). |
| `deck-phone.png`, `deck-phone-display.png` | 390 × 844: the pill and gems on the window's top edge, as in the lab; the display laid out narrow. |

- **The console** stands in front of you, across the floor's strip. Its screen has Minerva's line for
  the step you're on. The key switches the pilot's display on and off; Escape puts away what's on top.
- **Every display is projected on the glass** by the console, one at a time, switching on like an old
  television: the pilot's, Settings, Network, and the connect panel. Closing a panel returns to the
  pilot's display if it was on.
- **The pilot's display** has three states, from the real pilot: a ship (its card, credits, holds,
  Launch), a name only (an empty slot, Continue your story), nobody (the card face down, and the
  title's own button: Begin, Connect or Loading…). The button does what the title's main button does.
- **The crew** stand under the display. Nobody walks: two of them shift their weight, very slowly.
- **Not done:** the lab's splash; the ship's own art on its card; judging the motion beyond stills;
  screens between a phone and 5:4 were not looked at.

## How it's built

| Piece | What it is |
|---|---|
| `orbiter-client/src/components/title/title-deck.vue` | The page. It `extends` `title-screen.vue`, so connecting, the main button, and the Settings, Network and connect panels are the real ones. The frames' styles are the lab's, copied; they aren't in `kit.css`. |
| `orbiter-client/src/assets/art/observation-deck-frame.svg` | The deck with the window cut out: `python3 docs/mockups/observation-deck.py --frame`. Its motion (the consoles' traces, the lamps, the crew's sway) is in styles inside the SVG. No walker, and no lamps where the pill, console and gems sit. |
| `observation-deck.py` | `--frame` writes the file above. Without it, `observation-deck.svg`; with `--title`, `title-deck/rework.html`. Those two come out byte-identical to before. |
| `title-scene.vue` | Measures and paints its own box, not the browser window, so it can sit inside the glass. The same as before when it fills the screen. |
| `router.js`, `App.vue` | The dev-only route `/title-deck`, which loads directly. |
| `rework.html`, `index.html`, `existing-*.png` | Fable's earlier rework (Earth through the window) beside today's title. |

The deck is cover-fitted (`--sw: max(100vw, 160vh)`, `--sh: max(100vh, 62.5vw)`, art 1920 × 1200). The
glass is art x 258–1665, y 225–802; the floor's strip is y 930–986. A `.view` box covers the on-screen
part of the glass, and `title-scene` inside it gets `--u: min(100cqw / 1600, 100cqh / 900)`. The frame
SVG sits on top. The lab's parts are drawn in pixels for a deck 900 high and zoomed with the deck
(`--s`). Narrower than 5:4 is the phone layout.

The bundled fonts (`orbiter-client/src/assets/fonts/`, with `index.html` and `main.js`) are a separate
piece, still uncommitted.

## Running it

From `orbiter-client/`: `CHAIN_PORT=8546 UI_PORT=8092 npm run local`. Then open
`http://localhost:8092/?account=1#/title-deck`, and `#/title-lab` to compare. `?wallet=browser` shows the
connect panel. A new account sees the first visit; play the intro and come back for the ship's card.
Screenshots: `dev/harness/explore.mjs` (see its README).

## Koda's brief (2026-12-10), on the first try (Opus)

"It's almost good, but the UI components aren't woven in as nicely as before."

- **Bring back how the title lab did it** (approved as a mockup on 2026-12-06). Minerva's console at the
  bottom **projects the pilot's display with lasers**: faint beams from the console to the display's
  corners, the display switching on like an old television. **"The button layout was splendid."** The
  pilot's display has the ship card and the pilot panel with the big Launch / Continue button and its
  jewels. Settings and Network are gem tools on the frame, bottom right, and the network pill sits on
  the frame, bottom left. Keep that layout and those pieces, and set them in the deck, not in a plain
  frame.
- **The walking crew member looks ridiculous.** If people move at all, the motion must be very subtle
  (a weight shift, a head turn, a slow drift), and **not close to the viewer**.
- What did work: the real title scene showing through the window, the logo glowing on the glass, the
  real buttons doing the real things.
- Rules: change placement and behavior, not the art; keep the purples and lavenders; yellow means you,
  pink means it needs attention; check phones; it's a mockup, so don't wire anything beyond what the
  title already does; log calls in `docs/review.md`; commit, never push.

The first try placed Settings and Network on the wall consoles, the status on a hanging screen, and
the console with the main button in the foreground, with panels rising from the floor. Its stills
were replaced by the ones above.
