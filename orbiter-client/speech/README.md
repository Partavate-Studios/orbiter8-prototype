# Speech

Minerva's spoken lines as text, one file per line. Koda turns each into an MP3 with Piper, in the
**prudence** voice (`~/dev/audio/h.sh ./intro-welcome.txt prudence`, run in this folder; it also leaves
`.wav` files here, which aren't kept). The MP3 then
goes in `public/audio/voice/` under the same name (`intro-welcome.txt` becomes `intro-welcome.mp3`), and
the game plays it by key from `VOICE_LINES` in `src/libs/08audio.js`.

The text is written to be heard: numbers and times are spelled out, there are no symbols, and the
punctuation sets the pauses. Her voice is blunt and dry (`docs/backstory.md`, "Minerva").
The full list of lines, including the older recorded ones, is in `docs/voice-lines.md`.

Spoken lines are short: a few seconds. In the intro she says only the first words of what the screen
shows, and the rest is read, not heard (Koda, 2026-12-14: the signed-in line ran 29 seconds).

| File | When it plays |
|---|---|
| `intro-hallway.txt` | In the corridor, at the start |
| `intro-verify.txt` | A new pilot at the reader |
| `intro-verified.txt` | The name has gone through |
| `intro-welcome.txt` | The door locks behind you (key `introWelcome`; reworded 2026-12-23) |
| `intro-power-off.txt` | Right after the welcome, in the dark |
| `intro-no-power.txt` | The console or the light switch, in the dark |
| `intro-power-on.txt` | The lights come up, with no sponsor yet |
| `intro-card-stays.txt` | The card slot, clicked again |
| `intro-curfew.txt` | Trying the door |
| `intro-car.txt` | The job accepted |
| `intro-car-arrived.txt` | The car is outside |
| `intro-processed.txt` | The white room, before naming the ship |
| `intro-ship-done.txt` | The ship's name has gone through |
| `intro-ship-failed.txt` | The ship's name failed |
| `intro-signed-in.txt` | Retired (2026-12-23): the power now comes from the card slot, not the sign-in |
| the other fifteen | The eleven older lines and the four added 2026-12-14. Keys and moments are in `docs/voice-lines.md` |

The intro lines of 2026-12-23 avoid names (the pilot's, the sponsor's): a recording can't say them, so
those stay on screen. They're not played yet: each gets a key in `VOICE_LINES` once its MP3 is in.

The intro's on-screen text starts with the same words (`SAY.opening` and `SAY.lightsOn` in
`src/libs/intro.js`): if you change how a spoken line starts, change the start of that text too.
