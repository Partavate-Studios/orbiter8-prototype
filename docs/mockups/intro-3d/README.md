# The intro's room in 3D: third person or first person (2026-12-23)

Koda asked whether the intro (the apartment, `orbiter-client/src/components/intro/`) should move from
SVG to three.js, and whether to keep a figure in the room or go first person. `index.html` is one static
scene seen two ways, for comparing; nothing moves and nothing is wired to the game. It loads its own
copy of three.js (0.166.1, MIT), so it opens from any static server.

## What Koda said so far

- **Cinematic camera, not isometric.** The feeling to get is being trapped in a tiny space, against which
  the galaxy later opens up. The zoom out is only there to show that you're in a dense city.
- **A softly lit character**, with a full body. He likes the proportions of the hand-made pilot icon
  (`orbiter-client/src/components/star-map/hud/icons/avatar-icon.svg.vue`: head r 6, a fully rounded
  shoulder bar 24 by 7, the body 14 by 20 with r 4 corners, arms 3 by 15); the figure here keeps those
  ratios and adds legs.
- **Walking, not gliding**, but this is an intro, not a game of its own: keep it simple.
- **First person is his own idea:** no free walking; look around in place, click a thing to move to it,
  with a camera pan to each spot. The things are clustered on a wall or two so no turn is far. Going out
  through the sliding door is the longest move and the most dramatic: look down a little as the door
  opens, then up and out toward the rail, Minerva's screen just in sight, the vape in hand. Vaping brings
  it to the mouth just below the camera, and the exhale comes from there as the arm lowers. Outside, the
  more you look the worse it gets: adverts, towering dark buildings, maybe a drizzle; it makes you want to
  go back in.
- **The camera follows the mouse a little:** moving the pointer across the screen shifts the view slightly,
  enough to feel the depth, never enough to feel loose.
- **Start with someone bringing you into the room** (it's odd to begin in the dark alone). It would look
  different in third and first person: something to design when the scene is rebuilt.
- Lighting effects are available whichever view is chosen.

## The comparison so far (main session's write-up to Koda)

First person is less work (no walk cycle, no pathing round furniture, no character from every angle; a
camera rail, picking, and one arm in a few poses), less unique code (the title deck is already a fixed
camera), and better at the feeling Koda wants (you are trapped, rather than watching someone who is).
Its costs: the room needs more detail at eye level, pans must be slow and eased, phones need a drag to
look around, and hands are hard to make look good. The figure is still worth building, separately and
with less at stake, for the people on the title deck and the station.

Fable is to do the real build once Koda picks.

## Decided: first person (Koda, 2026-12-23), and the sequence

Koda picked first person ("let's run with that"); Fable is to improve the hand. His sequence:

1. **Arrival.** Start outside the unit's door, looking in. The door opens in front of you on a dark room,
   lit only by Minerva's console. You step in and turn in one motion to see the door close and lock you
   in. As it locks, Minerva starts speaking on the console. You can look around (the dark room, the world
   outside), but the only thing you can move to is the console; using it turns on the room's power.
2. **The room.** Its shape can change if the scene flows better. The TV's adverts try to get you to pick a
   corporation, and change once you have. A light switch: bright, cold fluorescent that takes a second to
   come on and now and then blinks a little, washing the room out so you want it off again. The bed: sit
   and vape; click the pillow to lie back looking at the ceiling (as boring as it sounds); any click sits
   you back up. Outside the balcony, annoying lights (neon signs on the building just out of sight) that
   change often enough that nobody could sleep here; from the balcony you can see the signs, with at
   least one advert for every corporation.
3. **Choosing a corporation** on Minerva's console. Kept simple for now (it's stored in the browser);
   at the next contract change it becomes a recorded step on chain, which also gets the player used to
   the wallet, with a little wallet guidance on Minerva's screen. Once chosen, the corporation's logo sits
   in a corner of her screen. The console's screens need the lit glass treatment and will grow later:
   build them so content is easy to add.
4. **Welcome mail:** corporate sponsored housing. Through the gratitude and grace of the corporation
   you're one of its sponsored (backstory.md: sponsored is the step before citizen), invited on the path
   to citizenship; as a first step, use the job database to find your purpose. (The gist, not the words.)
5. **The job.** Accept it as now. Then a timer on the screen: a car has been dispatched for you, be
   ready in: (time). A blink, and the timer is at 3 s... 2... 1... The door slides open on a bright
   hallway and the scene fades to white.
6. **The freeze**, redone in 3D, with the camera moving a little through it for depth. Fade to white.
7. **Naming the ship.** Out of the white, Minerva's console: the process is complete, you've been given
   your own Orbiter 8, and it needs a name.
8. **Waking in the game itself**, not a separate screen: very close on your ship with no HUD; as the fade
   ends the camera eases out to the usual zoom for a selected ship while the HUD fades in; when the HUD is
   in place, Minerva's first message (today's wake-up text) pops up. Normally her messages never pop up by
   themselves: an icon on her plate shows she has one, and you click to read it. This is the one
   exception.

## Koda's answers (2026-12-23, second round)

- **Nobody opens the door: Minerva does.** The car is autonomous too ("your transportation has arrived").
  New voice lines (MP3s) get cut later.
- **Switching corporations stays.** The TV and the console change with it; the adverts outside don't.
  Each of the three corporations needs its own "we need pilots" advert.
- **Until choosing a corporation is a transaction, fake one:** at least 4 s of progress on Minerva's screen
  ("registering your choice", "creating your account", … "registration complete") before the switch.
- **The TV, window and vape keep everything they do now.** The TV also lists films to watch (a documentary
  on the Great Regression, Need for Speed 142, other mock titles); choosing one says you need
  entertainment credits in your account: try getting a job.
- **Skip intro and Title stay**, with a design review. Known glitch: skipping before choosing a corporation
  takes you to the choice, and after choosing you have to press Skip intro again.
- **Use Minerva's animations a lot**, all the way through.
- **A pilot with a ship never sees the intro again:** the title takes them straight into the game. Quitting
  after the freeze but before naming the ship is fine: next time the same scene plays again.
- **Desktop is the target.** Phones are a distant second: don't break them, but don't port the sequences;
  on a phone the intro can be plain flat screens with words and a form.
- **Minerva's console gets its own pass, by Fable:** keep its content, change the UI around it so it flows.

## Koda's answers (third round)

- **The ID reader is outside the door**, in the hallway: filing your name (the first transaction) makes
  Minerva open the door on the dark room. **Choosing a corporation at the console turns the power on**
  (it's the housing sponsorship), and you watch the lights come on from there. So the TV is never on before
  a corporation is chosen: the job of tempting you to pick one moves to the neon adverts outside (seen
  through the glass in the dark, one per corporation, and from the balcony) and to each corporation's
  "we need pilots" pitch on Minerva's choice screen. Once on, the TV shows your corporation's adverts and
  the film list, and changes when you switch.
- **Naming the ship happens floating in white:** "you're literally in a computer".
- **The welcome mail calls you sponsored.**
- **Minerva's messages in the game are a new piece:** an icon on her plate when she has one, opened by
  clicking; only the wake-up message for now, more later (such as "you are under siege").
- **No SVG intro to keep:** without 3D (the Efficient setting, no WebGL, phones) the intro is the plain
  flat version. The game is moving off SVG generally.
- **This is the next piece of work**, starting when Koda says go.

## Koda's answers (fourth round): the corporation comes after the room

- **Changed his mind on the power:** choosing a corporation before you've seen what they offer pushes a
  choice with no idea of its consequences. The room is usable before you choose, so you can compare the
  corporations: their adverts on the TV and outside, and the detail on the terminal. Minerva makes it
  logical: "please select a corporate sponsor within 24 hours to prevent any interruption to your
  utilities". The TV's very first picture is "please choose your corporate sponsor". (So the TV is on
  before the choice again, cycling every corporation's adverts until you pick; then yours.) The power is a
  24-hour grace: the console's first use turns it on, and the lights come on while you're there.
- **The light switch before the power:** a dead click, nothing happens.
- **A failed filing at the hallway reader:** a plain error from the reader explaining why; you must file to
  go on.
- **Minerva's voice:** her words on screen and her talking animation, with today's recordings where they
  fit, for now. Koda will record new lines, so the words can change freely in this redesign.
- **The hand shows only while you hold something** (the vape, the ID card at the reader). Its look is
  Fable's call: solid, an outline, whatever works.
- **The radio keeps playing in the room** at its own volume.
- **Film titles and the three "we need pilots" adverts:** Fable writes them; no approval step, Koda
  will say if anything needs changing once he sees them in place.
- **No more mockups:** the comparison scene was enough; the next step is the full build, when Koda says go.
- **Returning without a ship:** you start at the hallway again; the reader knows your card (no new
  filing), and the room is as you left it.
