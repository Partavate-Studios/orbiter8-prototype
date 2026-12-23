# The 3D intro: the build plan and the seam (2026-12-23)

Koda's direction is in `README.md` beside this file (read all of it: the sequence and four rounds of
answers). This is how the work is split, and the contract between the pieces, so they can be built at
the same time. Desktop is the target; phones and machines without 3D get the plain version (below).

## Who builds what

| Piece | Files | Who |
|---|---|---|
| The 3D scene: hallway, room, balcony, city, light, camera stops and pans, the hand, the freeze in 3D | `orbiter-client/src/three/intro/` (new) | Fable, agent 1 |
| Minerva's screens: the hallway reader, the console (every tab), the TV's overlay, the car countdown, naming the ship in white, her notices | `orbiter-client/src/components/intro/intro-scanner.vue`, `intro-console.vue`, `intro-database.vue`, `intro-notice.vue`, new `intro-tv.vue`, new `intro-naming.vue`; words in `libs/intro.js` | Fable, agent 2 |
| The story: what happens when, what's usable, resuming, transactions, skipping, audio cues | `components/intro/intro-screen.vue` (rewritten) | Main session |
| Waking in the game, Minerva's message icon and list in the HUD | `components/hud/…`, `stores/…` | Main session |
| The plain version (phones, the Efficient setting, no WebGL) | `components/intro/intro-plain.vue` (new) | Main session |
| The old SVG intro's files, once nothing uses them | `libs/intro-world.js`, `intro-vista.js`, `intro-pod.js`, `intro-balcony.vue`, `intro-freeze.vue`, `intro-wake.vue` | Main session removes them at the end |

`libs/intro-art.js` (the corporations' advert art and logos) stays: the scene and the screens use it.

## The sequence, as the story runs it

Phases (`intro-screen.vue`), with what's usable in each:

1. **hall**: outside unit 7-2216's door, looking at it, the ID reader beside it. Usable: `reader`.
   The reader opens the filing screen (`intro-scanner.vue`): your name, the first transaction. A failed
   filing says why and you stay here. A pilot whose name is already on file is recognized instead (no
   form). Then `play('arrive')`: Minerva opens the door on the dark room, lit only by her console; you
   step in and turn in one motion to see the door close and lock. As it locks she speaks (a notice).
2. **dark**: usable: `console`, `switch` (a dead click: no power). You can look around.
   The console's first use: `goTo('console')`, then `play('powerOn')` (the lights come up, the TV comes on
   with "please choose your corporate sponsor"), then the console opens on the sponsor screen and
   Minerva says to choose a corporate sponsor within 24 hours to prevent any interruption to utilities.
3. **lit**: usable: `console`, `tv`, `bed`, `switch`, `glass`, `window`, `door` (and `pillow` while
   sitting on the bed; on the balcony `rail-console` and `inside`). The TV cycles every corporation's
   adverts until you choose, then only yours. The door shows the curfew notice (locked). Before a sponsor
   the Jobs tab says to choose one first.
   Choosing (or switching) a sponsor: at least 4 s of progress on Minerva's screen ("registering your
   choice", "creating your account", …, "registration complete"), then the switch: the TV, the console's
   corner logo and its band change; the welcome mail arrives (you're **sponsored**, on the path to
   citizenship; first, use the job database).
4. **car**: you accept the job. A countdown on the console: a car has been dispatched, be ready in a
   long time. `play('blink')`, and it's at 3 s: 3, 2, 1. Minerva: your transportation has arrived.
   `play('leave')`: the door slides open on a bright hallway; the screen fades to white.
5. **freeze**: `play('freeze')`, out of the white: body storage, in 3D, the camera moving a little. Then
   white again.
6. **naming**: floating in white ("you're literally in a computer"): Minerva's console says the process is
   complete and you've been given your own Orbiter 8, which needs a name (`intro-naming.vue`). Naming it
   is the second transaction (it carries the corporation: `Pilots.acceptJob`). Quitting before it's
   fine: next time the intro plays again from the hallway (the reader recognizes you; the corporation
   you chose is remembered in the browser).
7. **into the game**: `/play`, very close on your ship, no HUD; as the fade ends the camera eases out to
   the usual zoom for a selected ship while the HUD fades in; then Minerva's first message (today's
   `SAY.wake`) pops up from her new message icon. A pilot with a ship never sees the intro again.

**Skip intro** jumps to the next thing that needs you and carries on from there (today's glitch: after
choosing a sponsor you had to press it again). **Title** leaves. Both stay; agent 2 reviews their design.

## The scene: `orbiter-client/src/three/intro/index.js`

```js
/**
 * @param {HTMLCanvasElement} canvas  fills the screen
 * @param {{
 *   reduced: boolean,                // prefers-reduced-motion: cuts instead of pans, no drift
 *   corps: object[],                 // libs/intro corporation(1..3): name, key, color, ad lines, font…
 *   onUse: (key: string) => void,    // a usable thing was clicked (or chosen by keyboard/gamepad)
 *   onHover: (key: string | null) => void
 * }} options
 */
export function createIntroScene(canvas, options) → {
  ready: Promise<void>,          // everything loaded and the first frame drawn; the scene fades itself in
  goTo(stop, { instant }?) → Promise<void>,   // a pan to a standing place; resolves on arrival
  usable(keys: string[]),        // the only things that answer the pointer now (hover shows which)
  set(state),                    // any of: power, fluorescent, tv ('off' | 'sponsor' | 'ads'),
                                 //   corp (id or null: whose ads the TV shows), hand (null | 'card' | 'vape'),
                                 //   lying (bool), doorOpen (bool)
  play(moment) → Promise<void>,  // 'arrive', 'powerOn', 'hit' (vape to the mouth, then the exhale),
                                 //   'blink', 'leave', 'freeze'
  anchor(key) → { x, y } | null, // a thing's place on screen, for an overlay to grow from
  dispose()
}
```

**Stops** (where you stand; the scene owns how each is framed and how far you can look around):
`hall`, `room` (the standing view inside), `console`, `bed` (sitting, vape in hand), `lying` (on the
bed, looking at the ceiling), `tv` (sitting, watching), `window`, `balcony` (at the rail, Minerva's
screen just in sight, the vape in hand), `door` (facing it from inside).

**Things** (usable keys): `reader`, `door`, `console`, `tv`, `bed` (the vape on the mattress),
`pillow`, `switch`, `glass` (out to the balcony), `window`, `rail-console`, `inside` (from the balcony).

The scene owns: the render loop, loading and fading in from black, the pointer (hover, click, the
mouse moving the view a little), dragging to look around within each stop's limits, the TV's pictures
(cycling the adverts), the neon outside flickering, the drizzle. The story owns everything else:
when to move, what's usable, every word, every overlay. The story maps Esc, B and a click on nothing to
"step back" (`goTo('room')`, or sitting up from `lying`).

## Minerva's screens: the props and events the story uses

- `intro-scanner.vue` (at the hallway reader): props `phase` ('name' | 'filing' | 'known'),
  `registration`, `pilotName`; emits `submit(name)`, `retry`, `close`, `done` (known pilot recognized).
- `intro-console.vue`: props `tab`, `jobStep` ('board' | 'job' | 'car'), `corp`, `corpNames`,
  `subscription`, `health`, `hits`, `pilotName`, `countdown` (seconds left, or null: the story runs the
  clock), `powerFresh` (true on the first open, after the lights came on); emits `tab`, `job-step`,
  `subscribe(id)` (once its own 4 s registration progress has finished), `accept` (the job), `close`.
- `intro-tv.vue` (sitting at the TV): props `corp`, `corps`; emits `next` (channel), `close`. It lists
  films (a documentary on the Great Regression, Need for Speed 142, other mock titles); choosing one says
  you need entertainment credits in your account: try getting a job.
- `intro-naming.vue` (in white): props `registration`, `pilotName`, `corp`; emits `submit(name)`, `retry`.
- `intro-notice.vue`: Minerva's notices, as now.
