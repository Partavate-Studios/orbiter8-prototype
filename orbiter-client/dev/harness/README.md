# Visual and performance harness

Scripts that drive the game in headless Chrome (and Firefox) against the local chain. They take
screenshots to compare against `docs/baseline/`, record performance traces, and measure the things
the upgrade fixed. Use them to check that a change looks the same and isn't slower.

## Setup

- `npm run local` running (the local chain on :8545, the dev server on :8080).
- Google Chrome at `/usr/bin/google-chrome`, or set `CHROME_PATH`. Firefox scripts use `FIREFOX_PATH`.
- Python 3 with Pillow, for `diff.py`.
- Firefox installed as a snap can only use a profile folder inside `~/snap/firefox/common/`; pass one there to `ffps.mjs` and `ffjitter.mjs`.

`CPU_THROTTLE=4` slows the page's CPU four times (Chrome's throttling) for `explore.mjs`, which shows costs a fast machine hides.

`WEBGL=1` lets headless Chrome draw WebGL (in software), for the 3D map. The map is 3D at the Normal and Luxurious graphics settings wherever there is WebGL, and SVG at Efficient; `?planets=svg` or `?planets=3d` in the address forces one, whatever the setting.

`VW=390 VH=844` is a phone; add `TOUCH=1` for a touch screen without hover (the galaxy map's hint changes, taps are touches).

Every script takes the game URL. With the dev server, use `?account=N` and `INJECT=0` (the app's own
dev wallet). For a production build, leave `INJECT` unset: `provider.js` injects a test wallet for
the address in `ACCOUNT`. `npm run build:local` builds a production bundle that knows the local chain.

## Scripts

| Script                                | What it does                                                                                                                                                                   |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `capture.sh <url> <outdir>`           | **Resets the local chain** to its first snapshot, plays the new-player flow, then screenshots 16 screens and records a 10 s pan/zoom trace. Same names as `docs/baseline/` (taken before the current contracts; the flow and screens have changed since). |
| `diff.py <outdir>`                    | Percent of pixels that differ from `docs/baseline/`, per screen. Star map screens differ a little run to run (orbits move).                                                    |
| `trace-summary.mjs <trace.json>`      | Main-thread and raster time by category from a Chrome trace.                                                                                                                   |
| `jitter-run.sh <outdir>`              | How far a selected ship, moon, station or planet moves on screen over 120 frames, at DPR 1 and 2. It should be 0.                                                              |
| `ffjitter.mjs <url> <profileDir>`     | The same in Firefox.                                                                                                                                                           |
| `idle.sh <outdir>`                    | 5 s traces while following the ship and with the whole system in view.                                                                                                         |
| `zoomset.sh <outdir>`                 | Screenshots at five zoom levels, for before/after comparisons of the world's look.                                                                                             |
| `paint.mjs <url> <outdir>`            | Screenshots with Chrome's repaint rectangles shown, at idle. Only moving things should flash.                                                                                  |
| `ffps.mjs <url> <profileDir>`         | Firefox frame rate with a ship selected and while wheeling out.                                                                                                                |
| `explore-bot.mjs [moves] [account] [out.json]` | (`npm run local` running) a pilot that explores outward from Sol in Node, carrying scan proofs along with its moves, and logs each move's gas. |
| `trade-bot.mjs [moves] [account] [out.json]` | A pilot that starts a session key, then trades at Sol and fits bays with it, logging each action's gas. |
| `cost-bot.mjs [accountA] [accountB] [out.json]` | Two pilots (accounts 21 and 22 by default) make the moves the other bots don't (an asteroid port's trades, its yard and armory, mining, a claim, colonists, deliveries, a building, a siege), each logged with its gas and what it cost its payer, for `docs/cost-estimates.md`. The deployment's admin pays them credits first: test chains only. `LOCAL_FILE=-8547` for another local chain; `MINE_MS=0` skips the 8-minute wait for mining. |
| `chain-reset.sh` | Reverts the local chain (:8545) to its post-deploy snapshot and takes a new one; `capture.sh` runs it first. |
| `TESTNET=1` (any bot) | Plays Polkadot Hub TestNet instead of the local chain, as a throwaway key per bot derived from the spike key and topped up to 5 PAS from it (`bot-chain.mjs`). |
| `read-costs.mjs [cell…]` | (`npm run local` running; `LOCAL_FILE=-8547` for other ports) each batch read's cost in Polkadot Hub TestNet's units, modeled from local traces (storage reads, calls, EVM gas), and its peak memory per call frame. The testnet allows about 39,000 units a read (`docs/polkadot-direction.md`). |
| `build-out.mjs [cell] [account]` | A fully built system on the local chain (default star 1): every planet and asteroid claimed and built to the top, people and drones landed, two hours of production. Makes buildings free first: test chains only. For measuring the heaviest reads, or playing in one. |
| `crowd.sh start [-8546]` / `crowd.sh stop` | Neighbors to watch while you play: three traders working Sol's stations, a wanderer near Sol and an explorer, on accounts 5–9 at a person's pace (`PACE_MS`, default 12 s). The suffix picks the chain (`CHAIN_PORT=8546` → `-8546`). Logs in `dev/harness/.crowd/`. |
| Saved worlds | A lived-in galaxy with 100 simulated pilots, saved and started again at will: `npm run world -- grow lived`, `WORLD=lived npm run local`. See `dev/worlds/README.md`. Its pilots use accounts 10–109 (anvil now makes 130 accounts). |
| `fake-gamepad.js` | Load with `PRELOAD=dev/harness/fake-gamepad.js`: replaces the browser's gamepads with one the steps can press (`eval:__pad.press(0)`, `__pad.hold(7, 1)`, `__pad.stick(0, 1)`, `__pad.release()`). |
| `explore.mjs <url> <outdir> [steps…]` | The driver the others use. Steps: `wait:ms`, `reload` (keeps the browser's storage), `click:text`, `clickxy:x,y`, `move:x,y` (hover), `type:selector=value`, `key:k`, `wheel:deltaY:times` (over the center), `wheelat:x,y:deltaY:times`, `drag:x1,y1,x2,y2`, `pinch:x,y,fromDistance,toDistance` (two touches), `tdrag:x1,y1,x2,y2` (one finger), `shot:name`, `offline:on` / `offline:off` (cuts the page's network), `eval:js`, `commit:Store/action=json`, `trace:name`, `idletrace:name`. |

Example, from `orbiter-client/`:

```sh
INJECT=0 dev/harness/capture.sh "http://localhost:8080/?account=1" /tmp/after
python3 dev/harness/diff.py /tmp/after
```

`commit:` steps use a store hook that only exists in dev builds, so `capture.sh` needs the dev server.

## The intro

The 3D intro (`components/intro/intro-screen.vue`, the scene in `three/intro/`) needs `WEBGL=1`. Without it, a
phone-sized window, or the Efficient setting, a new pilot gets the plain intro (`intro-plain.vue`), which
`capture.sh` drives.

In the 3D intro the things you can use are hidden buttons (`.thing`, named by their label), and software WebGL
runs at 2–4 fps, so its moves take several times longer than on a GPU. Wait on the story's state, not a fixed time:

```sh
V="document.querySelector('.intro-screen')?.__vueParentComponent.proxy"
W() { echo "eval:new Promise(r=>{const t0=Date.now();const i=setInterval(()=>{const v=$V;if(!v||($1)||Date.now()-t0>180000){clearInterval(i);r(v&&v.phase)}},400)})"; }
U() { echo "eval:[...document.querySelectorAll('.thing')].find(b=>b.textContent.trim()==='$1')?.click()"; }
WEBGL=1 INJECT=0 node explore.mjs "http://localhost:8096/?account=3" out wait:4000 click:Continue wait:8000 \
  "$(U 'ID reader')" 'type:#intro-name=Vesper' key:Enter "$(W "v.stop==='room'&&!v.busy")" \
  "$(U 'Minerva’s console')" "$(W "v.overlay==='console'")" "click:Choose Corp Y" "$(W "v.consoleTab==='Mail'")" \
  "click:Open the job database" "click:Pilot · Orbiter 8" "click:Accept the job" "$(W "v.phase==='naming'")" \
  'type:#intro-ship=Starling' key:Enter wait:20000 shot:in-game
```

The scene alone is at `/dev/intro-scene.html` (`?bare`, `?reduced`), and Minerva's screens alone at
`/dev/intro-screens.html` (e.g. `?screen=console&tab=Jobs&job=car&corp=2&count=3`).
