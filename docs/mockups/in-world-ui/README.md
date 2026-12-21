# In-world UI: three mockups

For Koda (2026-12-20). **Mocks, not game code: nothing here is built, and nothing in the game changed.**
They answer his direction of the same day: the interface attached to the thing you chose; a way through
tight clusters by parent and child; pop-up menus projected like the title prototype's hologram; the
rest pushed to the corners and cut down, with a minimap that grows when you reach for it; and a rule
for zoom while a menu is up.

Open [`index.html`](index.html) for the three pages, their states and every picture.

| File | What it is |
|---|---|
| `a-ring-menu.html` | A: the ring is the menu |
| `b-beside-it.html` | B: the card beside it |
| `c-stops.html` | C: stops |
| `shots/` | Each one at 1440 × 900 (`a-1-planet` … `a-6-hit-areas`) and 390 × 844 (`a-phone-…`) |
| `src/` | `style.css` and `app.js` (edit these), `shine-base.css` (the lit glass kit, copied from `mockups/shine`), `build.py` (makes the three pages, with the game's art inlined), `shot.mjs` (the pictures) |

Rebuild, from the repo's root: `python3 docs/mockups/in-world-ui/src/build.py`, then
`node docs/mockups/in-world-ui/src/shot.mjs` (Node 24).

**The pages are live.** Each fills the window, so try one wide and again in a phone-sized window.
Click a thing, a crumb, a child or a tab to move through Sol › Earth › I.S.S. › the three docked
ships. Click Trade at the I.S.S. Hover the minimap, the More button and (in C) the small card. Scroll
the wheel to feel each one's zoom rule. Esc steps back up. The address sets a state, for example
`?sel=iss&trade=1`, `?sel=iss&map=1&tools=1`, `?sel=iss&hit=1` (what a click picks), `?sel=iss&z=1.7&menu=0`.

**What's real and what's drawn.** The palette is `libs/palette.js`; the ship, the station's ports and
Minerva's face are the game's SVGs; the card, the pills, the gems and the frames are the "lit glass"
kit from `docs/style-guide.md` (still a proposal). The world is a flat drawing, not the 3D map. The scene
in all three: Earth, the I.S.S. in orbit round it with three Orbiter 8s docked (yours, the Hauler, in
yellow; Nomad and Brightwater), and the Moon.

## The problem they have to answer

`hud-redesign.md` section 2.1: in November the cards were anchored to the selection, which the camera
centers, so the cards covered the middle of the screen (13% of a 1440 × 900 screen, and it was the
middle 13%); on a phone the card covered the selection itself. "The art isn't the problem; the anchor
is." Demo 2 got away with it because a planet had one button and three facts. So each mockup had to
put the *actions* at the object without putting a *card-sized thing* on the middle.

Measured on the 1440 × 900 pictures with the station selected (the area of everything attached to the
selection, as a share of the screen, and where it sits):

| | Attached to the selection | Share of the screen | The card |
|---|---|---|---|
| November (before) | two 238 × 350 cards either side | 13%, in the middle | beside the selection |
| A | a 40 px bar, four buttons, three chips | about 4%, round the ring | corner, full size |
| B | the card (276 × 330) and its pills | about 10%, right of center | beside the selection |
| C | a 76 px tray and three tags | about 3%, under the ring | corner, small until hovered |

## Shared by all three

- **The ring frames the thing at any zoom.** Its radius is the thing's own size on screen plus 14 px,
  and never under 44 px. It can't be smaller than what it's round (today it's a fixed 95 units that
  shrinks as you zoom in), and a far-off speck still gets a ring a finger can find. A station's ring
  takes in the ships docked at it. Picture `a-5-zoomed.png`.
- **Inside the ring, a click is always the selected thing.** Nothing small inside it has to be hit: its
  children are picked from the menu (chips, pills or tags, all 40 px or more). Outside the ring,
  everything has a hit disc at least 48 px across, and a docked ship belongs to its station's disc
  until the station is chosen. That is the whole answer to "three Orbiter 8s are docked and I can't
  pick the station": the first click lands on the station, always; the ships are one step down.
  Pictures `*-6-hit-areas.png`.
- **The trade menu is a hologram** in the title prototype's manner (`title-lab.vue`, `trackBeams`): thin
  lines from a point to the panel's four corners, a faint cone of light, scan lines, a slow flicker,
  and it opens by unfolding from that point. The world shows through it a little. The inside is today's
  trade menu: one row per good with its three-letter code and color, Buys/Sells and price, the two-way
  slider, Make Trade as the one main pill. Yellow marks what the port buys that you carry; nothing is
  pink. The three mockups differ in where the light comes from. On a phone it's a sheet with the same
  glass and no beams, as the title prototype does on a small screen.
- **Corners.** You at the top left (the pilot plate; a click selects your ship). Everything about
  other people and the game (Help, Sieges, Ranks, Chat, Settings) folds into one **More** gem that
  fans out on hover and tucks away; it carries a dot when something inside wants a look, and it would
  ring pink when one of your planets is besieged. The **minimap** is 92 px until the pointer is on it;
  then it grows to 216 px and three buttons slide out of its edge (Galaxy, the star, My ship), and they
  tuck back when the pointer leaves. Minerva has one line. On a phone: the pilot strip, a 66 px minimap
  that opens on a tap, and today's tab bar.
- **Kept:** the card as a playing card, the purple pill for the one main action, wells for the rest,
  port codes, the meanings of yellow and pink.

## A: the ring is the menu

![](shots/a-2-station.png)

**The idea.** The selection ring carries everything you can do with the thing, laid out as a compass
that never changes: **up is out** (a bar over the ring with the way back: Sol › Earth › I.S.S., and ‹ ›
to step to its siblings), **down is in** (its children hang under the ring as chips, each on a short
stalk: the I.S.S. with a "3" for the ships docked, the Moon), **right is do** (the actions down the
ring's right side, the main one a pill). The card stays a full playing card in the bottom right corner,
as a thing in your hand; it isn't attached to anything.

- **The covered middle.** Only small things sit near the object, and all of them outside the ring, so
  the thing itself is never under anything. About 4% of the screen. The card is in a corner.
- **Parent and child.** Chips under the ring for children, crumbs over it for parents, ‹ › for
  siblings. To pick the station from Earth: click its chip. From the station, the three ships are
  three chips, yours in yellow. Nothing in the cluster is ever clicked directly.
- **Zoom.** Koda's rule as he gave it: **opening the ring's menu holds the zoom.** The camera frames
  the thing to the ring, and the wheel does nothing but nudge the "Zoom held" button on the bar. Press
  that button (or click the thing) and the menu folds to just the bar; zoom is free, and the ring grows
  and shrinks with the thing. Why: the chips and buttons are placed round a ring of known size. If the
  ring changed size under them they'd swim, and the rule "nothing moves under the pointer" would break.
- **Hologram.** Projected from the station itself: the camera slides the station to the left and the
  panel opens beside it, with the card still in its corner. Picture `a-3-trade.png`.
- **Corners.** Top left: you, and Minerva's line. Top right: More. Bottom left: the minimap, with the
  zoom rail inside it when it's open (grayed while the zoom is held). Bottom right: the card.
- **Phone.** It holds up: the ring is about 180 px across, the buttons go round its right side with
  their words under them, the chips under it, the card lies on its side over the tab bar.
  `a-phone-1-station.png`.
- **Weak points.** Buttons on a curve are a little harder to scan than a row, and a thing with five or
  six actions (your own planet) would crowd the arc on a phone. The arc and the chips cover whatever
  orbits just right of and under the thing (in `a-1-planet.png` Recruit sits close to the real I.S.S.);
  the menu would have to take whichever side has more room. A planet with eight moons needs the chips
  to scroll or stack. And the card in the corner isn't visibly tied to the thing any more.

## B: the card beside it

![](shots/b-2-station.png)

**The idea.** Demo 2, grown up, and the fallback written down in `hud-redesign.md`: the thing sits
off-center (a third of the way across) in the old tick-marked targeting ring, and the card stands on
*one* side of it. The card is today's card with its own action row. Its family comes out of the card's
near edge as the pills Koda likes: the parent on top, the thing itself lit and pulled out, its children
under it, with a dotted leader from the ring to the lit pill.

- **The covered middle.** Half an answer. It covers about 10% of the screen, to the right of center,
  and the left two thirds stay clear. But whatever orbits on the card's side goes under it: in
  `b-1-planet.png` the real I.S.S. is behind the pills. A button on the card's corner puts the card down
  to a name plate by the ring (in the live page: the round button on the card's top corner).
- **Parent and child.** The pills are a list: one click on "I.S.S." from Earth, one click on "Hauler"
  from the I.S.S. Names in full, with a word beside each (3 docked, yours, the pilot's call sign).
- **Zoom.** **Free while the card is up.** The card keeps its size and stands just clear of the ring,
  so zooming only grows the ring and pushes the card along (`b-5-zoomed.png`). The ring stops growing at
  380 px across; past that the card would put itself down. Why: the card doesn't depend on
  the ring's size, so there's nothing to protect by holding the zoom. The view is held only while the
  trade menu is open.
- **Hologram.** Projected from the card: the camera slides the thing and its card to the left and the
  panel opens to the right, the card's action row giving way to it. You trade with the card you're
  trading with still in view. Picture `b-3-trade.png`.
- **Corners.** Top left: you, and Minerva's line. Top right: the minimap (where you are, as today),
  its buttons sliding out to its left. Bottom left: More. Bottom right: nothing.
- **Phone.** It turns into today's phone: the card can't stand beside anything on a 390 px screen, so
  it lies along the bottom with the pills as tabs along its top edge. Fine, but not new.
  `b-phone-1-station.png`.
- **Weak points.** It covers the most, and it's the closest to what was moved away from in November.
  The card's picture repeats the real thing 150 px to its left. The pills scroll when a planet has many
  moons.

## C: stops

![](shots/c-2-station.png)

**The idea.** Zoom is the way in and out, as in the intro diorama ("using is zooming in"). Every thing
has one framing, a **stop**, at which its children are big and well apart: at Earth's stop you see
Earth, the I.S.S. and the Moon; at the I.S.S.'s stop the station fills a 330 px ring and each docked
ship is 60 px long. Each child wears a **tag** in the world, beside itself (name, one word, ›), and a
click on the child or its tag goes down to its stop. A bar at the top center is where you are (Galaxy ›
Sol › Earth › I.S.S. › "pick one of 3"); any step of it goes back up. The actions are a tray under the
ring. The card sits small in the bottom right corner and grows when the pointer is on it.

- **The covered middle.** A 76 px tray under the ring and a tag beside each child: about 3%. The thing
  and its children are never under anything, because the stop is chosen so they fit round each other.
- **Parent and child.** This is the whole design. You never pick a small thing: you go to its parent's
  stop, where it's big. From Earth the station and its ships are one target; one click later the
  ships are three targets, well apart. Picture `c-6-hit-areas.png`.
- **Zoom.** **The question goes away.** The wheel out is a step up; the wheel in asks you to pick a
  child (the dashed "pick one of 3" at the bar's end). The view is always one of the stops, so the menu
  is always up and always fits. Why: if zoom and the family tree are one control, there's no state
  where a menu is up at the wrong zoom, and no toggle to learn.
- **Hologram.** Projected from Minerva's bar at the bottom center, as the title prototype projects
  from her console: it's her ship's display. The panel opens over the middle with the station dimly
  showing through. Picture `c-3-trade.png`.
- **Corners.** Top left: you. Top center: the bar of stops. Top right: More. Bottom left: the minimap.
  Bottom right: the card, small. Bottom center: Minerva, with one line.
- **Phone.** The best of the three on a phone: the stop is the screen. Tags go over or under each child
  instead of beside it, the bar shows icons with only the current name, the tray is thumb-width.
  `c-phone-1-station.png`.
- **Weak points.** No free zoom: looking at a wide view with something selected means going up a stop,
  and a pilot who likes to hover at an in-between zoom can't. It's the furthest from today's game, so
  the most to build and to get right (a stop for a planet with eight moons and a ring; for the belt).
  Tags in the world need rules for not overlapping. The trade menu covers the station more than A's or
  B's does. The card at half size is hard to read until hovered (on a phone it lies along the bottom instead, as in A).

## What I'd build

**A's ring with C's rule for clusters.** A is the nearest to what Koda described ("the menu pops up
around the selected thing"), it keeps the card whole and out of the way, it covers the least, and its
zoom rule is his own. What I'd take from C is the hit rule (already in all three: inside the ring a
click is the thing, children come from the menu) and, later, the option of framing the family when you
step down. B is here because it's the honest version of Demo 2 and of the November fallback; I think
it shows why the card shouldn't follow the object, on a desktop or a phone. The hologram is worth
having whichever way the rest goes: it reads as the ship's display, and it costs four lines and a
gradient.

## Open questions for Koda

1. **Which of the three,** or which parts? In particular: does the card stay in a corner (A, C) or
   stand by the thing (B)?
2. **The compass in A:** up is out, down is in, right is do. Does that read at a glance, or would the
   actions be better as a straight row under the ring (C's tray) with the children on the ring?
3. **The zoom rule.** Held while the menu is up (A), free with the card fixed (B), or stops (C)? If A:
   should the wheel close the menu and zoom in one move, instead of doing nothing?
4. **Where the hologram's light comes from:** the thing itself (A), the card (B), or Minerva's
   projector (C)? And is it for Trade only, or for every menu (Yards, Armory, Colony…)?
5. **The view while trading:** all three hold it. A and B slide the station aside so it stays in view;
   C lets the panel cover it. Which?
6. **The minimap's buttons:** Galaxy, the star, My ship. Is that the set? The zoom rail is inside the
   open minimap in A and B; should zoom have anything on screen when the minimap is small?
7. **One More button** for Help, Sieges, Ranks, Chat and Settings: is Chat too buried? It could stay
   out beside More, with its count.
8. **Minerva's place:** a line at the top left (A, B) or the projector at the bottom center (C)? Her
   plate at the top center, today's activity window, isn't in any of these.
9. **The system strip and the Objects list** aren't drawn here. With parent and child on the ring, does
   the strip still earn its place, or does the list (key `O`) cover it?
10. **Many children:** a planet with eight moons, a station with a dozen ships docked. Chips that
    scroll, a "+5" chip that opens the list, or C's stop?
11. **The ring's look:** the jeweled ring (A), the old targeting ring with ticks (B), or the dotted one
    (C)? They're independent of the layouts.
12. **Phones:** A and C change the phone too; B leaves it as today. Is a new phone layout wanted now,
    or should the phone stay plain until the desktop is settled?

## Not done

- No real 3D backdrop: the world is drawn flat. The ring and hit rules would need to be tried against
  the three.js map's real sizes and tilt.
- Only Trade is drawn as a hologram; the other menus, dialogs and the galaxy map aren't.
- Siege (pink) states, the wallet tray, binary stars, the belt and a planet of your own with a full set
  of actions aren't drawn.
- Motion follows the style guide only loosely: the minimap animates its size, which the guide's
  performance rules would have done with a transform.
- Not logged in `docs/review.md`: this folder is the only thing touched.
