# One design language: the plan (2026-12-22)

From Fable's review of the UI inventory (`index.html` in this folder). Koda's word, 2026-12-22: "work
with Fable to implement it". The look stays the lit glass of `docs/style-guide.md`. Nothing new is
invented. Each rule picks the piece the game already likes best and makes every other copy use it.

## Fixed points (Koda's rules, unchanged)

- The selection card's NFT art and the big menus stay as they are.
- Yellow means you. Pink means it needs you, and never goes on a good button. Buttons stay in the purples and lavenders.
- The TV switch-on stays, and so do the title deck's art, console and gems.
- Phones are checked for every step (390 × 844).

## What changes, in order

Each step is checked on its own: lint, tests, then the step's specimens retaken with
`dev/harness/specimens.mjs`.

### 1. Tokens and scales (invisible)

- Add the missing palette tokens to `App.vue :root`, mirroring `libs/palette.js`: `--o8-text-3`,
  `--o8-border-strong`, and the glass's own two values, `--o8-glass-edge` (#e2d8ff) and `--o8-ink`
  (#1b1531, the dark words on a light button).
- Add a type scale, after the style guide's roles, without the half pixels:
  `--o8-fs-xs` 10, `-s` 12, `-m` 14, `-l` 16, `-xl` 20, `-xxl` 24 px.
- Add a radius scale: `--o8-r-s` 4, `-m` 8, `-l` 12, `-xl` 18 px, and `-pill` 999px.
- Use them in `glass.css` and `kit.css` only, where a value is within a pixel of a step: 12.5 becomes 12,
  15 stays 15 as a named exception, and so on. Every other file is left alone and moves to the tokens
  as it is touched later. Retyping 2,100 literals now is churn, not design.

### 2. One frame (invisible)

- `glass.css` is the only source of the lit glass: `.g-fr`, `.g-edge`, `.g-jewel`, `.g-med`, `.g-wash`,
  `.g-cap`, `.g-lit`, `.g-main`, `.g-sheen`.
- `title-deck.vue` deletes its copies (`.fr`, `.edge`, `.jewel`, `.med`, `.wash`, `.cap`, `.lit`,
  `.main`, `.sheen`). Its templates use the `g-` classes and keep only what is the deck's own, such as
  the side jewels `.l` and `.r` and the glints.
- `menu-sheet.vue` drops its copy of the frame: the sheet root becomes a `g-fr`, keeping its own
  phone corners and tube.
- Check: before and after screenshots of the title (console, pilot card, display, main pill) and of a
  menu sheet should match within antialiasing.

### 3. One main action (visible)

- The look is `t-main`, `.g-main`: the lit purple pill. `.k-main` takes it: purple gradient, white
  words, the sheen when it is enabled, 46 px tall in menus and 54 px on the title.
- The panel-local copies become `.k-main`:
  - trade `.make`, which already copies g-main;
  - yards `.main` (keeping its icon well);
  - armory `.main`;
  - the HUD's action-row `.pill` (keeping its well).
- Disabled is one look everywhere: dark violet, dim words, no glow (trade's `.make:disabled`).
- The ring menu's main act keeps its gem shape. It is a gem on the ring, not a pill, and only its
  color moves to the brand purple, which it already has.
- One main action per screen, as the kit already says.

### 4. The menu's color: headings and pictures, never buttons (visible)

- Each menu keeps its own color (`--accent`: Ranks gold, chat teal…) on its title, icon, section
  headings, the current tab's outline and the lit row. Buttons don't take it.
- `.k-main` is purple (step 3).
- `.k-quiet`'s border becomes lavender (`--o8-brand-300` at 70%), not `--accent`.
- `.k-tab` stays outlined. Its lit outline stays `--accent`: a tab says where you are, like a
  heading.
- Write the rule into `docs/ui-guide.md` section 11 and `docs/color-guide.md`.

### 5. One chooser (visible)

- Choosing one of a few is the kit's square tab, `.k-tab`, as the game's Settings already does ("a
  choice, so squares").
- The title's Settings shows the game's own panel (`hud/panels/settings-panel.vue`), as the title's
  Ranks already shows the game's Ranks. One set of words follows: Off/Low/Medium/Full, and
  Efficient/Normal/Luxurious. On the title the panel hides "Back to title" and the cheat. It gains a
  "Close" there, as a `.k-quiet`. `title/settings-panel.vue` goes away.
- The title Ranks' galaxy pills become `.k-tab`s.
- The yards' tiles stay. They are things to buy, not a choice of setting.

### 6. One panel ground (visible)

- The title's panels move off the flat `#280b4b`. The global `.side-panel` in `title-screen.vue`
  (network, Minerva, the wizard) and `title-ranks.vue` take the menus' inside color (`MENU_INSIDE`,
  exported as `--o8-inside` on `:root`) inside the display's lit edge, which `.scroll` already draws.
  The display's scan lines stay.
- `.o8-button` takes the kit's looks: the plain one is `.k-quiet`, `.primary` is `.k-main`'s purple
  pill. The old flat title (`/title-flat`, a dev route) gets this for free and is not otherwise kept up.

### 7. One gem (visible, small; may need Fable)

- `rim-button.vue`'s disc becomes the glass gem `.g-med`, with `--c` set to its tint. The colors stay
  (Fable: the colored gems help you find them), but each is drawn as the title's gems are. The icons
  draw their own colored rim today (`tinted.svg.vue`). The rim either goes (the gem's border is the
  rim) or stays thin. This step stops after a first try if the icons fight it.

## Not in this round (left for Koda, logged in review.md)

- **The card.** The title's shine card (`t-pcard`) is the pilot's own ship. The selection card
  (`themed-card`) is every object's, and it's the art Koda keeps. Merging them, or bringing a card
  back into the hand on the HUD, is his call.
- **Bigger action words**, as in the release (`r-action`, "Jump To Neighbor Star"). That's a change to
  the ring menu's size, and his call.
- The intro (`intro/`) and the dev labs keep their own looks for now.

## Checking

- `npm run lint`, `npm test`, and a scratch `vite build`.
- Retake the inventory's specimens (`plans/now.json`) after the steps, into `img/after/`. Add a
  phone pass (`VW=390`) of the title's Settings, a menu with a main action (trade), the dock, and the
  more gem.
- `build.py` gains an "After" section that puts each changed piece beside its before picture, grouped
  by role (main actions, choosers, grounds, gems).
- Fable reviews those pictures. Its fixes go in, and the call log goes into `docs/review.md`.

## Fable's check (2026-12-22), taken in full

- **Order:** 3, 4, 5, 6, then 1 (radius and color tokens only), 2, and 7 last. Step 7 is skipped if
  step 2 runs long. Each step is committed on its own.
- **Step 1:** add the type-scale tokens but apply none in this round. 12.5 → 12 across the kit is a
  visible change.
- **Step 2:**
  - `title-deck.vue` and `menu-sheet.vue` load `glass.css` themselves.
  - Deck-local rules stay where `g-` has no equivalent:
    - `.fr > *` positioning;
    - the always-on gem halo (`g-halo` on every deck gem);
    - `.med svg` sizing;
    - the wash firing from the button's hover (any descendant);
    - `.main`'s layout and `small`;
    - `.sheen.late`.
  - The menu sheet hides `g-fr::before` (its tube is there), or keeps its frame if the pictures differ.
- **Step 3:**
  - This reverses Koda's call of 2026-11-21 (trade-panel.vue:440: "the brand purple clashed with
    the menus' background"). The inside is now MENU_INSIDE gray, so the reason has likely gone. The
    reversal is logged in review.md, with purple checked on every menu color.
  - Trade's two `.make` blocks go; only its `min-width` stays. The disabled look is the one at trade
    602–607.
  - The sheen goes only on the trade, yards, armory and action-row mains, hidden when disabled.
  - Chat and Minerva icons and `chat-panel.vue:132` are checked.
  - Colony's per-row Build becomes `.k-quiet`, so only one main action shows per screen.
- **Step 5:**
  - The game's panel gets an `onTitle` prop and a `close` emit, and hides Back to title and the cheat
    there.
  - "Your ship (a preview)" joins the title's Settings, on purpose.
  - Both importers of the old panel (`title-deck.vue`, `title-screen.vue`) change before it's deleted.
- **Step 6:**
  - `MENU_INSIDE` moves to `libs/palette.js`.
  - `.o8-button`'s new look is scoped to the title deck. The intro, story scene and Minerva lab keep
    theirs.
- **Not in this round:** `.o8-pill` (Minerva's buttons, used outside App.vue only by the intro).
- **`.k-tab`:** `.on` and hover keep `--accent`. `.k-quiet:hover` goes lavender.
