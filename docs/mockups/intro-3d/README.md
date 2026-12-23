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
