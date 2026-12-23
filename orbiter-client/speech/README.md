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
| `intro-welcome.txt` | The door locks behind you (key `introWelcome`; the recording in the game, older words) |
| `intro-signed-in.txt` | Retired (2026-12-23): the power now comes from the card slot, not the sign-in |
| `intro-lines.txt` | The reworked intro's lines (2026-12-23), one file to record in one go; listed below |
| the other fifteen | The eleven older lines and the four added 2026-12-14. Keys and moments are in `docs/voice-lines.md` |

`intro-lines.txt`, in order, a blank line between them (the recording is cut at those pauses into one
MP3 each, named as here):

| # | MP3 | When it plays |
|---|---|---|
| 1 | `intro-hallway` | In the corridor, at the start |
| 2 | `intro-verify` | A new pilot at the reader |
| 3 | `intro-verified` | The name has gone through |
| 4 | `intro-welcome` | The door locks behind you (replaces the older recording) |
| 5 | `intro-power-off` | Right after the welcome, in the dark |
| 6 | `intro-no-power` | The console or the light switch, in the dark |
| 7 | `intro-power-on` | The lights come up, with no sponsor yet |
| 8 | `intro-card-stays` | The card slot, clicked again |
| 9 | `intro-curfew` | Trying the door |
| 10 | `intro-car` | The job accepted |
| 11 | `intro-car-arrived` | The car is outside |
| 12 | `intro-processed` | The white room, before naming the ship |
| 13 | `intro-ship-done` | The ship's name has gone through |
| 14 | `intro-ship-failed` | The ship's name failed |

They avoid names (the pilot's, the sponsor's): a recording can't say them, so those stay on screen.
They're not played yet: each gets a key in `VOICE_LINES` once its MP3 is in.

The intro's on-screen text starts with the same words (`SAY.opening` and `SAY.lightsOn` in
`src/libs/intro.js`): if you change how a spoken line starts, change the start of that text too.
