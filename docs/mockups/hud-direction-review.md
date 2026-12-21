# The HUD's direction: a review before the rebuild

For Koda and for whoever rebuilds the HUD (2026-12-20). A review, not a design: nothing here is built.
It answers Koda's words of the same day: mockup A "came out completely and utterly unlike the mockups",
and "we want the glassy shiny effect on everything now". The title screen is out of scope (it comes
later). Desktop first; phones stay plain but must keep working.

Pictures to keep open while reading: `in-world-ui/shots/a-2-station.png`, `a-3-trade.png`,
`a-4-corners-open.png`, and `shine/desk3.png`.

## 1. The directions tried so far

### November: the four corners (`hud-redesign.md`, `mockups/hud/`, 2026-11-14/15)
- Proposed: one job per corner; the card and its actions moved off the middle; menus slide up.
- Koda: two issues, the card covered the middle, the rim buttons were badly arranged. Round 2 (nine
  changes): actions slide out from behind the card, a zoom rail by the minimap, the system strip on the
  card, fixed action slots, one trade row per good, every hold drawn.
- Kept: the diagnosis in 2.1 ("The art isn't the problem; the anchor is"), the trade screen's rows, the
  hold grid, the system strip. Dropped: the slide-out actions (removed 2026-11-22).

### The system together (`ui-plan.md`, `mockups/together/`, 2026-11-21)
- Proposed: the card with a spine of tabs and one action row; the Objects menu; Minerva's plate as the
  activity window at the top center; the kit and screen standard (`hud/kit.css`).
- Koda: "icons in place of words when and where we can"; "keep the data, tighten the labels… the final
  UI clean and tight"; the pilot card "is boring". The drawer buttons behind the card are his favourite
  (plum pill `#2e2354 → #211839`, `#4a3d7a` edge, round well `#3d2a6e → #1a1331`, `#5a4c8c` rim).
- Kept: all of it is today's classic HUD (`?hud=classic`).

### Color direction (`mockups/color-direction.md`, 2026-11-07)
- Koda likes class colors on planets, tinted orbit lines, HUD buttons tinted by function ("pretty darn
  good"), the pink frame on a besieged card. He disliked cards recolored per selection with a gradient
  into purple ("awkward"). The shine card (body-colored frame, dark glass inside, no purple gradient)
  is the answer he later liked.

### Shine (`mockups/shine/`, 2026-12-06 to 12-08)
- Proposed: the game relit in a phone game's sci-fi manner: lit double borders, jewels, sparkle, gems,
  readouts in a bar, two tiles on a row. Then a desktop (`desktop.png`), a third layout (`desk3.png`),
  and the HUD as a window (`hud2.png`).
- Koda: "Very sci-fi… I like the sparkle and the glimmer and the shine and the glow." "I do like softer
  corners." "The translucent purples and blues are dreamy." "I love the liquid feel of the shines… too
  much will annoy people, so subtle is generally good." Cards for what you can own, "like Magic: The
  Gathering". On `desktop.png`: "the general aesthetic… I like it a lot. Especially with the animated
  shimmer." On the zoom slider's ship stop: "we don't want to literally follow every element of this
  mockup."
- Kept: the whole look, written up as `style-guide.md`. Superseded: its corners (section 3), by A.

### The style guide (`style-guide.md`, 2026-12-06)
- The look as a language: principles P1–P11, the frame, gem, tile, well, card anatomy, motion budget,
  performance rules. Marked "a proposal… built nowhere"; section 15 lists S1–S8 for Koda to accept.

### The title lab and the deck (`shine/title-*.png`, `title-deck/`, 2026-12-06 to 12-10)
- The title approved as a mockup ("I'm happy with the title screen"). Its display switching on like a
  television, with beams from the console, is the source of the hologram. Koda: "the screen overlay is
  so good… we may want to modify this to be our hud in the actual game." Not for this pass.

### In-world UI, A, B and C (`mockups/in-world-ui/`, 2026-12-20)
- A: the ring is the menu (up is out, down is in, right is do), the card whole in the bottom right,
  trade a hologram projected from the station, corners cut down (plate and Minerva's line top left,
  More top right, minimap bottom left). B: the card beside the thing. C: zoom stops.
- Koda approved A and had it built. Recorded in commit bec8b29: he "found the mockup's big Trade pill
  out of place", so the main action is a round gem picked out by rim and glow. After the build: "that
  came out completely and utterly unlike the mockups."

## 2. The rules that bind HUD work

| Rule | Source |
|---|---|
| Every earlier feature survives; a missing one is a bug | CLAUDE.md |
| Keep the card and menu art: the playing card, big menus, port codes; change behavior and placement, not the art; a mockup before restyling | CLAUDE.md; memory *keep the card and menu art* |
| Yellow is you and good for you; pink needs you; never pink on a positive button; buttons purple and lavender | CLAUDE.md; `color-guide.md` |
| Gains yellow, costs neutral, pink text uses `#ff6fb0` | `color-guide.md` |
| Phones checked at 390 × 844; plain is fine for now ("just enough menu") | CLAUDE.md; memory *mobile support* |
| Names fit at their longest (`libs/fit-text.js`); short labels, nothing spills | `ui-guide.md` §2; `ui-plan.md` §10.8 |
| Icons in place of words where we can; words in menus | `ui-plan.md` §10.5; style guide P8 |
| Mockups are direction; odd elements must earn their place | memory *mockups are direction* (Koda, 2026-12-08) |
| Cheap to draw: no SVG filters, no `backdrop-filter`, animate only `transform` and `opacity` | style guide P10, §14; shine README |
| Shine is quiet: at rest at most three things move; nothing loops faster than 3 s | style guide P7, §12 |
| Soft corners everywhere; hexagons only for the galaxy | style guide P5 (Koda's words) |
| One main-action pill per menu, never in the HUD | style guide §7; Koda's Trade-pill call agrees |
| Menus open from a HUD icon and slide up; no panels parked in a corner | `ui-guide.md` §2; memory *popups slide up* |
| `?hud=classic` and the phone keep today's HUD | commit bec8b29 |

**Where they pull against "glass on everything":**

1. **Keep the card and menu art.** The most reasonable reading: the art is the *anatomy* (a playing
   card with banner, picture, type line, text box and collector's number; big menus; port codes; the
   drawer pills), not the old frame's paint. Koda asked for this re-skin himself and approved the shine
   card, which keeps that anatomy. Restyle the skin; keep every part.
2. **The style guide is "a proposal".** Koda's latest words approve its look (sections 4–7, 9, 12, 14)
   for the HUD. Its layout (section 3, S1–S7) is superseded by mockup A where they differ. Log both
   calls in `review.md`.
3. **The card in the body's color** versus his November dislike of per-selection cards. Not a conflict
   if built as the shine card: the body's color on the frame and banner only, the inside the same dark
   glass for every card, no gradient into purple.
4. **"Menus slide up in the middle"** versus the trade hologram beside the station. A is the newer
   call for Trade. Other menus: open question 2.
5. **HUD tints** (S8): A's More fan keeps the function tints (Settings gray, Chat teal, Ranks gold,
   Sieges red, Help blue) as each gem's `--c`. Keep them; it matches his "pretty darn good".

## 3. The lit glass look, as specified

Values from `in-world-ui/src/shine-base.css` (the kit, copied from `shine/src/template.html`) and
`in-world-ui/src/style.css`, with the style guide's tables. Lift them verbatim into `hud/kit.css`.

**Tokens** (`shine-base.css :root`):
- Space `#130e24`, deep `#0b0916`; surfaces `--s1 #1b1531`, `--s2 #251d40`, `--s3 #302651`.
- Text `#f1eefa`, `#bdb5d4`, `#9088aa`. Brand `#7b4fe6`, `#8b5cf6`; lavender `#b9a0ff`; pale lavender
  `#cdbfff` (holograms), `#e2d8ff` (main pill rim). Yellow `#ccff00`/`#ebff99`; pink `#e1177c`.
- Sky (the world's, never the UI's): radial hazes `#4a22a050`, `#1f4bb03a`, `#9a2a8a2a`, `#3a1d6e40`
  over `linear-gradient(#150f2a, #0b0916)`.
- Font: Ubuntu. Caption 9.5 px bold capitals, 1.4 px spacing, in `--c`. Body 11.5–13 px. Value
  15–17 px medium. Title 19–22 px. Main action 17 px bold. A caption sits above its value.
- Your own value may glow: `text-shadow: 0 0 10px color-mix(--c 70%)` (`.lit`).

**The frame** (`.fr`; one variable `--c`, radius `--r`, corner length `--k`):
- Border `1.5px solid color-mix(--c 72%, transparent)`.
- Fill: streaks `linear-gradient(112deg, transparent 0 34%, #ffffff0b 34% 43%, transparent 43% 49%,
  #ffffff07 49% 52%, transparent 52%)` over `linear-gradient(180deg, color-mix(--c 17%, #150f2b),
  #130d27 55%, #0d0920)`.
- Shadow: `0 0 0 1px #08061499, 0 0 14px color-mix(--c 42%), inset 0 0 0 1px #0a071880,
  inset 0 0 20px color-mix(--c 16%)`.
- `::before` inner hairline: `inset 3px`, `1px solid color-mix(--c 34%)`.
- `::after` lit corners: `inset -2.5px`, `2px solid color-mix(--c 55%, #fff)`,
  `filter: drop-shadow(0 0 3px var(--c))`, masked to four `--k` squares.
- `.edge`: 2 px light along the middle 56% of the top (`.edge.b` bottom), `color-mix(--c 40%, #fff)`.
- `.jewel`: 8 px diamond, `linear-gradient(135deg, #fff, color-mix(--c 60%, #fff))`, glow
  `0 0 7px 2px color-mix(--c 80%)`; `.b`, `.l`, `.r` variants.
- `.glint`: 22 px four-point star, `twinkle` 3.6–4.7 s (scale 0.6→1.15, rotate 18°, opacity
  0.25→1). At most two per frame, only card, menu, plate.
- Sizes (style guide §6): plate r 18 k 22, edge and jewel bottom, 1 glint; panel r 18 k 22;
  card r 16 k 36 at 3.5 px; menu sheet r 22 k 30, jewels top and sides, 2 glints; tile r 14 k 16;
  pill r = half height, k 17–19.

**Controls:**
- **Gem** (`.med`): 34–46 px, `1.5px solid color-mix(--c 80%, #fff)`, fill
  `radial-gradient(circle at 34% 26%, #ffffff66 0 7%, #fff0 34%), radial-gradient(circle at 50% 60%,
  color-mix(--c 62%, #1b1531), #140e2a 78%)`, shadow `0 0 10px color-mix(--c 55%), inset 0 0 9px
  color-mix(--c 45%)`, outer ring `::after inset -5px, 1px color-mix(--c 34%)`. White 2-px icon at
  58%.
- **Hover shine** (`.wash`): a 42% band `#ffffff3d` at −22°, one pass in 0.7 s ease-out; rim to `#fff`.
- **Well**: `#100b22 → #0b0819`, `1px #3f3566`, `inset 0 0 10px #0008`, r 10.
- **Main pill** (`.main`, menus only): `linear-gradient(180deg, #b49bff, #7b4fe6 52%, #5631c4)`,
  `1.5px #e2d8ff`, shadow `0 0 18px #8b5cf6aa, 0 0 0 1px #0a0718, inset 0 1px 0 #ffffffaa,
  inset 0 -8px 14px #3a1f9088`; `.sheen` 46 px band `#ffffff55`, −22°, every 5.5 s.
- **Glass pill** (minimap buttons, the zoom toggle): h 40, r 20, `1px #b9a0ff88`,
  `linear-gradient(180deg, #2a2150, #171033)`, `0 0 10px #7b4fe655`.
- **Count**: 18 px, `#251d40`, `1px` lavender, `0 0 6px #b9a0ff88`. Pink only when it needs you.
- **Cell** (plate readouts): divider `1.5px` gradient through `color-mix(--c 70%, #fff)`; holds as
  7 px pips `#74cf84` with glow, empty `#2a2145`.
- **Rail and slider**: 5 px well `#0b0819` with `inset 0 0 0 1px #4a3f75`; fill
  `linear-gradient(90deg, #7b4fe6, #b9a0ff)`; thumb an 11 px diamond, `#fff`, `0 0 8px 1px` lavender
  (at rest `#6d629a`, no glow).

**Components:**
- **Plate**: `.fr`, `--c #8b5cf6`, 318 × 60 at 16 px in; avatar gem, name 16 px, cells for credits
  (yellow diamond, caption CREDITS) and holds (5/7 with pips); bottom edge and jewel.
- **Minerva's line**: pill `.fr`, h 46, r 23, k 17, beside the plate; her face 40 px with
  `drop-shadow(0 0 5px #b9a0ffcc)`; one line 12.5 px, the place in `#f1eefa`.
- **Compass bar** (`.crumb`): pill `.fr` h 40, r 20, k 16, `--c` the selection's color, top edge;
  crumbs are 28 px wells (`#0d0920`, `1px #5a4c8c`) with the body's sprite; the selection's name
  15.5 px over its caption; ‹ › bare; "Zoom held" a glass pill.
- **Chips** (`.kid`): a 46 px gem in the child's color holding its own sprite, name 11.5 px under it,
  a 10 px note (pilot, "yours"); yours `--c #ccff00` with a dashed yellow ring; count on the gem.
- **Actions** (`.act`): 46 px gems with the word beside, text shadowed against space.
- **Card** (`.pcard`): 252 wide, `--c` the body's color, r 16, k 36 at 3.5 px; edges top and bottom,
  jewel top; banner pill 30 px in the color (`color-mix 40% → 85% white → --c`, dark text 16 px bold,
  a fact gem); picture well 132 px with `.foil` (blue-violet band, 9 s); type line pill 22 px
  (`color-mix(--c 22%, #130d27)`), owner at its right; text well (`dl`, labels `#9088aa`, values
  bold right); foot "SOL · 3 / 9 … ORBITER 8" 8.5 px, 1.3 px spacing. Yours: a yellow badge.
- **Minimap** (`.mm`): `.fr`, r 16 k 16, 92 px growing to 216 px; map well `inset 6px`,
  `radial-gradient(#24184a, #0d0920 75%)`; the system's name top left; the zoom rail inside; Galaxy,
  the star and My ship as glass pills sliding out, 40 ms apart.
- **More** (`.fold`): one 40 px gem with a lavender dot; Settings, Chat, Ranks, Sieges, Help fan out
  as tinted gems with words under them, 30 ms apart, 0.28 s.
- **Hologram** (`.holo`): r 22, `1.5px #cdbfffcc`; fill scan lines
  `repeating-linear-gradient(0deg, #cdbfff0a 0 1px, transparent 1px 4px)`, streaks, and
  `linear-gradient(180deg, #2a2060e6, #171038e9 50%, #0f0a26ee)`; shadow `0 0 26px #b9a0ff66, inset
  0 0 0 5px #cdbfff40, inset 0 0 34px #b9a0ff30`; `project` 0.5 s (a point, a line, the panel);
  `flick` 3.4 s alternate. Beams 1.2 px to its corners, cone at 7%. Inside: head (station gem 46 px,
  name 22 px, "Port of Trade · codes", a lock "View held while you trade", close gem); a pair of tiles
  (YOUR CREDITS framed yellow; HOLDS); 40 px rows (gem, code in the good's color, name, Buys/Sells ·
  price, slider, aboard before → after, credits, gains yellow); the main pill 250 px and a summary.
- **Motion**: ease `cubic-bezier(0.3, 0, 0.2, 1)`; pop-in 0.28 s from 0.86 scale; camera 0.55 s.
  Reduced motion: no sheen, foil, twinkle, flick, projection.

## 4. The gaps: the built HUD against A's pictures

From `ring-menu.vue`, `corner-map.vue`, `more-gem.vue`, `menu-sheet.vue` and a screenshot of the build.
The common cause: the ring's parts took the kit's gem and streaks, everything else kept the old chrome.

| Part | Built | Mockup A |
|---|---|---|
| Pilot plate | The old 4 px striped gradient frame (`#7c39cd/#280b4b`), r 12; plain readouts, green pips, "Cargo 5/5" | `.fr` with lit corners, hairline, bottom edge and jewel; cells with lit dividers; credits as a yellow-gemmed CREDITS readout |
| Minerva | The old plate at the top center, the "No session" key in it | A glass pill beside the plate at top left, her face glowing, one line ("Docked at the I.S.S.") |
| Compass bar | Close: the streaks and border are there, but no hairline, no lit corners, no top edge light; glow 28% not 42%; a flat `#1b1531` fill, not tinted by the selection | The full `.fr` pill in the selection's color |
| Actions | 46 px gems, close to the kit; Details missing; hover shine (`.wash`) not visible | Same gems with the hover pass; Details as a fourth |
| Main action | A round gem with a bright rim (Koda's call) | A pill; Koda dropped it. Keep the gem, but give it the pill's light (sheen, jewel) so it still leads |
| Ring | A thin white ring with square marks | The same, but lit: a wider faint stroke under it, and (style guide §11) jewels on it |
| Chips | Generic ship glyphs in plain gems | Each child's own sprite in a gem of its color; yours yellow with a dashed ring |
| Card | Today's themed card: flat blue thick border, the two-name heading, spine tabs, the price table | The shine card: body-colored lit frame, banner pill, picture with foil, type line, text well, collector's foot, edge lights, jewel |
| Planet strip | Still on top of the card in the bottom right | Not in A. Either cut it or restyle it as `desk3`'s slim lit row (open question 3) |
| Minimap | Flat `#12052aee`, `#5a4c8c` border, r 16; animates `width` | `.fr` frame, lit corners, the map as a well, glass pills; grow it with `transform: scale` (P10) |
| More gem | The old `rim-button`s | Kit gems with their tints, words under them, a lavender dot |
| Trade hologram | The outer glass, scan lines, beams and projection match; the inside is the old kit trade menu on its `--inside` color at 72% | Glass rows with glowing goods gems, diamond thumbs, the credits/holds pair, the main pill with sheen |
| Other menus | The old sheet frame and kit, sliding up in the middle | Not drawn. The style guide's menu sheet: `.fr` r 22 k 30, top edge, jewels top and sides, two glints, the kit's insides as wells |

## 5. Questions only Koda can answer

1. **The card for a station or a moon.** A shows the I.S.S. as its own card; the style guide (P3,
   from his "a moon or station only by way of what it is attached to") shows Earth's card with the
   station's tab lit. Which?
2. **The other menus.** Holograms like Trade (from the thing, beside it), or glass sheets sliding up?
3. **The system strip.** A dropped it; the build kept it over the card. Cut it (the compass bar's ‹ ›
   and the Objects list cover it), or keep a slim glass row (as `desk3`)?
4. **Minerva's place.** Her one line by the plate (A), her bar on the card (style guide), or a console
   at the bottom center (`hud2`, the title)? And where the session key lives.
5. **How much sparkle.** Glints and foil on the card, sheen on the main gem: all of it, or the frame
   alone at first?
