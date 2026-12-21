# The reel

A promotional reel of about 1 min 45 s, made for a demo release (first cut 2026-12-20). It is one
continuous camera move with no cuts, built from the game's own 3D bodies, music and sound effects. It
is not part of the game: it's a page of its own, previewed in the browser and rendered frame by frame
into a video.

It loads the game's code and assets directly (`@/three/...`, `@/libs/palette`, the ship and station
models, the music), so when they change, the reel changes with them. That's why it lives inside the
client. Moved elsewhere, it would need frozen copies of the art.

## Files

| File | What it is |
|---|---|
| `reel.js` | The whole take: the stage, the cast, the timeline `T`, the camera `VIEWS`, sound cues and score. |
| `town.js` | The town on Earth's night side (the planet-map buildings as 3D solids) and the little craft. |
| `sound.js` | Mixes the soundtrack offline (music tracks plus effect cues) into a WAV for the video. |
| `shoot.mjs` | Drives a headless Chrome a frame at a time: stills, a contact sheet, or the video. |
| `index.html` | The page: picture, logos card, play/scrub bar. |
| `partavate.png` | The studio's logo on the end card. |

## Preview

From `orbiter-client/`, with Node 24 (`source ~/.nvm/nvm.sh && nvm use 24`):

```sh
npm run local            # serves the game, and the reel, on http://localhost:8080
```

Open http://localhost:8080/dev/reel/index.html. Space plays, ← → step a frame, 1–9 jump to a shot.

| Option | Effect |
|---|---|
| `?size=3440x1440` | the picture's size and shape (default 1280x720); any shape 16:9 or wider |
| `?t=12.5` | open at this second |
| `?music=off` | effects only |
| `?bare` | no controls (`shoot.mjs` uses it) |

Only the dev server is needed; the chain `npm run local` also starts plays no part. If Koda's game is
already on 8080, run on other ports (`CHAIN_PORT=8546 UI_PORT=8092 npm run local`) and pass
`BASE=http://localhost:8092` to `shoot.mjs`.

## Render

```sh
# stills at these seconds (check a change before a long render)
node dev/reel/shoot.mjs stills /tmp/reel-stills 12 45.5 90
# the video, with its sound (writes <name>.wav beside it)
SIZE=3440x1440 node dev/reel/shoot.mjs video ~/Videos/orbiter8-reel-3440x1440-60.mp4
```

Always render to a **new file name**: a render that's stopped part way leaves a short file in place
of the old one.

Timings on Koda's laptop (RTX 3050 Ti), 2026-12-20: 1280x720 took about 13 min, 3440x1440 about
40 min. Disk use is only the finished file (frames are piped straight to ffmpeg).

### The copies made from the master (2026-12-20)

H.264 at 3440x1440 and 60 fps needs level 5.2, which some players refuse. These are the copies Koda
kept, made from the master with ffmpeg:

```sh
M=orbiter8-reel-3440x1440-60.mp4
# HEVC master copy (level 5.1, plays where the H.264 master won't)
ffmpeg -i $M -c:v libx265 -preset medium -crf 18 -tag:v hvc1 -pix_fmt yuv420p -c:a copy -movflags +faststart orbiter8-reel-3440x1440-60-hevc.mp4
# web: half size, 30 fps (about 23 MB)
ffmpeg -i $M -vf "fps=30,scale=1720:720:flags=lanczos" -c:v libx264 -preset slow -crf 21 -profile:v high -level 4.1 -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart orbiter8-reel-web-1720x720-30.mp4
# messaging: 1280x536, 30 fps, two passes aimed under 15 MB
V="fps=30,scale=1280:536:flags=lanczos"
ffmpeg -y -i $M -vf $V -c:v libx264 -preset slow -b:v 980k -pass 1 -an -f null /dev/null
ffmpeg -i $M -vf $V -c:v libx264 -preset slow -b:v 980k -maxrate 2000k -bufsize 4000k -pass 2 -profile:v high -level 4.0 -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart orbiter8-reel-share-1280x536-30.mp4
```

If the reel gets longer, lower `-b:v` in proportion to keep the messaging copy under 15 MB.

## The take

All of it is a function of the time `t` alone (`world(t)` places everything, `viewAt(t)` the camera),
so the preview and the render always agree. The timeline is `T` in `reel.js`. The shots are named
in `PARTS`, and these are what the preview's 1–9 keys jump to.

1. **Logos** on black slide off; the picture fades in close on the market sign in the observation deck
   (the title screen's deck art, `src/assets/art/observation-deck-frame.svg`).
2. **Sunrise.** The camera backs away on a rail as the sun rises over Earth's night side, then flies out
   through the glass.
3. **Down** to a town on the night side, near dawn. The lens widens with the camera's speed.
4. **Launch.** A little craft standing like a missile blasts off; the camera follows it to the station.
5. **The station.** A slow swing round it, with a hand-held push-in on the Orbiter 8 coming in round the world.
6. **Docking**, seen across the station as the clamps reach out. She loads for about 6 s while the
   camera goes under the station and attaches under her wing as the clamp lets go.
7. **The sun.** A heavy banked turn to the sun and about 1¾ laps gaining speed, with the stars smearing sideways.
8. **The jump.** Sparse, slow streaks and turbulence.
9. **Another star.** She overtakes one Orbiter 8 while another passes overhead, going the other way.
10. **The galaxy.** The camera lifts to the game's top view and zooms out over a spiral galaxy drawn from
    the contracts' own density (`contracts/src/galaxy/Spiral.sol`), then a CRT switch-off.
11. **End card.** The logo a third of the way down, with the studio's logo small beneath; held about 6 s.

Music: the map music, sliding into the jump music at the jump, then the new-star music at the new star.
No title music.

## Koda's calls (keep these unless he says otherwise)

- One continuous take, no cuts. The arc: Earth feels big, the town feels small, back out, a star makes
  you feel small, then the galaxy shows how big it all is.
- Slow is good; there's no length limit. "A touch of drama… smooth swings." No jerks on the camera's rail.
- Hand-held zooms and a little jiggle are good. No film grain. No particle effect at the sun ("cheese").
- The Orbiter 8 is heavy: weighty, banked turns. Her main engines go out well before she reaches the
  station; she coasts in. The little craft's engines likewise shut down before they stop.
- Little craft are half size against the Orbiter 8 and the station (the game was changed to match).
- Sound effects get room to breathe, never stacked. No docking or undocking sounds ("too deep, not metallic").
  The coming-out-of-warp sound is a keeper.
- Darks are distinctly dark but not crushed (ambient light 0.36).
- The deck is darker before sunrise, with no glare on the screens or floor until the sun is up; it
  brightens with the sun's rise, not with the camera.
- The sun's rays (after the title screen's) are faint, at a quarter strength, and fade out smoothly.
- No orbit lines on the galaxy zoom-out.
- The town is on the night side with its lights on, so the launch is an early-morning takeoff.

## Known rough spots (2026-12-20)

- About 3 s of mostly hull and dark sky just after the camera attaches under the wing.
- The sideways star smear is hard to see in the sun's glare.
- The ground under the town is nearly black and flat.
- The station's clamp arms bite slightly into the Orbiter 8's wings (the game's geometry).
- The deck's floor and its glare brighten at slightly different moments.
