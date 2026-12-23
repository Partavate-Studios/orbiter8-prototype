# The UI inventory (2026-12-22)

Koda: "a single page that shows all of our UI components... every button type, window widget, etc." Two parts:
what the game uses **now**, and what the last release used that's since been **abandoned**. The point is to
look at them side by side and judge whether they make one design language. Open [`index.html`](index.html).

- **Now** is branch `polkadot` at the time of the pictures. **Abandoned** is the last release,
  `testnet-2026-11-19` (the build on Polkadot Hub TestNet), minus what survives into now.
- The pictures are photographs of the running game (2x WebP), not redrawings, so they show exactly what a
  player sees, glows and all. Hover states are taken with the mouse over the part.
- Not exhaustive: the intro, Minerva's console pages, the corporation's database and the star map's art
  are left out. Phone sizes are left out too.
- The page's opening section lists what stands out, and counts the distinct colors, radii, font sizes,
  shadows and animations written in the components' CSS, then and now.

## Retaking the pictures

`orbiter-client/dev/harness/specimens.mjs` takes them: it opens the game, runs steps (as `explore.mjs`'s),
and photographs elements by CSS selector. `plans/now.json` and `plans/release.json` say what to take.

1. Run the current game on 8550/8096, with pilots: from `orbiter-client/`,
   `CHAIN_PORT=8550 UI_PORT=8096 npm run local`, then `dev/harness/crowd.sh start -8550` (account 5 is
   the pilot pictured; account 17 is the "nobody yet" title).
2. For the release: `git worktree add --detach <dir> testnet-2026-11-19`, link `contracts/lib` and
   `orbiter-client/node_modules` from this checkout, and in the worktree's `vite.config.js` add
   `cacheDir: 'node_modules/.vite-release'` (otherwise the two dev servers overwrite each other's
   dependency cache and both break). Then `CHAIN_PORT=8560 UI_PORT=8106 node dev/local.js` and
   `dev/harness/crowd.sh start -8560` in the worktree.
3. From `orbiter-client/dev/harness/`: `node specimens.mjs ../../../docs/mockups/ui-inventory/plans/now.json <dir>`
   (and `release.json`), convert the PNGs to WebP into `img/now/` and `img/release/`, and run
   `python3 build.py` here. `build.py` holds the page's groups, captions and notes.

A plan grab with `"dump": "<selector>"` lists the elements under a selector with their classes and sizes,
for finding what to photograph. Grabs with `frames` pause the page's animations at set times; a Vue
transition ends on its own timer, so each frame of a menu's opening is taken from a fresh opening.
`colors.json` and `stats.json` are the counts from the components' CSS (`orbiter-client/src/components`,
`.vue` and `.css`, without `archive/`).

A re-run of `plans/now.json` on a long-lived game reproduced most pictures, but a few depend on game
state or timing and need checking by eye: the pilot card (`t-pcard`, wait after the console opens),
the list rows (`k-rows`, needs a list with rows open), and Minerva's plate (`m-minerva`). Compare the
new `manifest.json` sizes with the old pictures before replacing them.
