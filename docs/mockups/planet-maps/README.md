# Planet maps: a demo (2026-12-17)

An idea Koda wants to come back to: every planet and asteroid has its own hex map, grown from a seed,
and players build by placing buildings on it. Today a planet has a class, a size and a place; a lava
world is like any other lava world. A map would make each one its own, and give its owner somewhere
to build and show off.

Nothing here is wired to the game. It is one page, [`index.html`](index.html), with no build step.

## Seeing it

Open `index.html` in a browser, or serve the folder:

```sh
cd docs/mockups/planet-maps && python3 -m http.server 8777 --bind 127.0.0.1
```

## What the page shows

- **A map per world type.** Tabs for the ten planet classes and an asteroid. The same seed always
  makes the same map. Land, water, ice and the rest clump into regions; a slider sets how strongly.
- **A world you can go around.** Drag, scroll to zoom, arrow keys. The map loops east–west and, with
  a checkbox, north–south too.
- **Building by placing.** A palette of the tech tree's buildings, its planned branches and the
  planet's defenses. Pick one and click a tile. In two art styles: flat, and a chunky three-quarter
  style tried on eight buildings.
- **Four levels of terrain detail** that follow zoom: flat color, then three steps of marks (waves,
  trees, dunes, peaks, craters). A control pins a level.
- **The planet from orbit**, and a system of eleven planets, each wearing its own map and turning.
  Buildings show as small lights on the night side.
- **Four ways to draw the map**, with live counts, to compare what each costs.

## What we learned

**Drawing the map.** At 96 × 48 tiles:

| How it's drawn             | SVG shapes | Points | Markup   |
| -------------------------- | ---------- | ------ | -------- |
| One shape per hex          | 4,608      | 27,648 | 504 KB   |
| One path per terrain       | 11         | 27,648 | 279 KB   |
| Merged regions             | 11         | 6,584  | 65 KB    |
| One picture (bitmap)       | 1          | none   | 1,814 KB |

Merging each terrain's regions into one outline looks the same as drawing every hex and is about ten
shapes. That is the way to draw it in an SVG client. In headless Chrome on Koda's machine every way
held 60 fps, so the difference will show on slower machines and phones, which were not measured.

**Terrain detail costs almost nothing.** The marks are not drawn per tile. Each terrain at each
level is one repeating fill (a block of 4 × 4 hexes) laid over that terrain's merged regions, so the
map stays about ten shapes at any level. A higher level keeps the lower one's marks and adds more.

**The planet's skin.** In the system view a planet is 20 to 80 pixels across, so a hex is about a
pixel. The map is painted once into a small picture and reused. Two ways to put it on the disc:

- _Sliding picture_: plain SVG. The picture slides behind a round window, with shading on top.
- _True sphere_: a lookup table and a copy loop on a small canvas. For each pixel of the disc, which
  point of the map shows there and how brightly it is lit, worked out once; each redraw copies pixels.
  About 0.1 ms for a 40-pixel planet and 3 ms for a 220-pixel one, at twice pixel density.

**32 × 16 is enough** for a planet to look like its own place from orbit.

## Koda's notes (2026-12-22)

How building on these maps could work (domes, the citadel's power range, buildings bigger than a tile,
colonists or robots): [`docs/planet-development.md`](../../planet-development.md).

## Open questions

- **A ball or a doughnut?** Looping north–south as well as east–west makes the world a doughnut:
  going over the north pole brings you up from the south. Stopping at the poles is the honest globe.
- **Does terrain matter for building?** In the demo any dry tile takes any building. Should a Port
  touch water, a Mine an ore vein?
- **Different rules on different worlds** (Koda, 2026-12-18; to look into later). Building shouldn't
  work the same everywhere: some worlds have air and others don't, and nothing can stand on the
  surface of a gas giant. What each class allows, and what a gas giant offers instead (stations in
  its clouds? only its moons?), is undecided.
- **Star and distance.** A planet's star, and how far it orbits, should shape its map (ice caps,
  water, lava), and the classes themselves should sit in sensible places: earth-like worlds in the
  habitable zone, ice far out. Nobody has checked what the contracts place where.
- **Night lights** need another pass: at system-view size a dot is under a pixel.
- **One of each, or many?** The demo keeps the chain's buildings to one each and lets defenses and
  habitats repeat. Habitat is new, not from the tech tree.
- **Art style.** The chunky style is a trial: eight buildings, tidier and more symmetrical than the
  reference Koda showed. The other twelve are still flat.
- **Where the map lives.** A seed is enough to redraw the map anywhere. What a player has built, and
  on which tile, would have to be stored.

## In the game: branch `planet-maps-demo`

The first piece, tried in the real client (2026-12-17). Not merged; Koda decides after looking.

- **Each planet wears its own map.** `sdk/src/game/planet-map.js` grows a map from the planet's
  id and class: one seed, so nothing is stored and the same planet always looks the same.
- **Bigger planets have bigger maps** (`mapColumns`, a trial: the steps are a guess). By the planet's
  size, hexes around the equator, half as many rows:

  | Size  | Map       | Tiles   | In Sol                  |
  | ----- | --------- | ------- | ----------------------- |
  | 1–3   | 32 × 16   | 512     | Pluto, Mercury          |
  | 4–8   | 64 × 32   | 2,048   | Mars                    |
  | 9–16  | 128 × 64  | 8,192   | Venus, Earth            |
  | 17–63 | 256 × 128 | 32,768  | Jupiter, Saturn, Uranus, Neptune |

  Only gas giants are bigger than 16, so the largest map is only ever a gas giant's. 512 × 256 was
  tried for the biggest (41–63): it looked great, but Koda found it too huge a map.
- **Painted once.** A planet doesn't turn (Koda: the old marks never scrolled either), so
  `orbiter-client/src/libs/planet-texture.js` paints its face once and keeps it: the map bent onto a
  sphere, clouds on worlds with weather, and a darkening toward the limb. The sprite shows that one
  picture, held upright. Over it goes one gradient that turns with the star: full color on the day side, a real night side
  away from it, like the demo's globe (the painted face hides the class gradient, where the shadow
  used to come from).
  The selection card's planet gets it too.
- **The colony menu** shows its planet's map, laid flat and faint, behind the heading.
- **Not done:** asteroids and moons keep their old look; the story's planets and the tech tree
  pictures still use the class's fixed marks; nothing is built on the map.
- **Switches, in the address:** `?maps=off` draws planets as before, to compare; `?clouds=off` leaves
  the clouds out. Low graphics keeps the plain planets.

What it costs, from 5-second idle traces in headless Chrome on Koda's machine (dev build, a system
of five planets, all built up):

| View                   | Raster, maps off | Raster, maps on | Script, off → on |
| ---------------------- | ---------------- | --------------- | ---------------- |
| Whole system in view   | 206 ms           | 190 ms          | 836 → 846 ms     |
| Zoomed in on a planet  | 384 ms           | 432 ms          | 713 → 645 ms     |

No difference that stands out from the run-to-run spread: there is nothing to do per frame. The
one-time cost is painting a planet's face the first time it is seen (`?maptime` logs it), in the
same setup: 17 to 31 ms for maps up to 128 × 64, about 40 ms at 256 × 128 (115 ms at
512 × 256, which `?tiles=512` still shows). (The face reads the map's cells directly; drawing 8,192 hexes first took 140 to 200 ms.)
The table above was measured at 32 × 16. Slower machines and phones
were not measured.

A first version slid the flat map behind the disc so the planet turned. It cost 6 to 8% more raster
time moved a screen pixel at a time, and about three times that moved every frame.
