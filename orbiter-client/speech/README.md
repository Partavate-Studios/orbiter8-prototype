# Speech

Minerva's spoken lines as text. Koda turns them into MP3s in the voice studio on Nomad (settings below).
The web copy of each goes in `public/audio/voice/` under the line's name (`intro-welcome.mp3`), and the game
plays it by key from `VOICE_LINES` in `src/libs/08audio.js`. (The older lines were made with Piper, in the
**prudence** voice: `~/dev/audio/h.sh ./intro-welcome.txt prudence`, run in this folder.)

## Minerva's voice: exact settings (Koda, 2026-12-23)

So anyone can make a line that sounds like the rest:

- **Engine:** Kokoro text-to-speech (Kokoro-82M), through the voice studio on Nomad (port 5100).
- **Voice mix:** two Kokoro voices blended 2 to 1: `af_heart` weight 2 (about 67%) and `af_nicole`
  weight 1 (about 33%). Speed 1.0. In the studio it's the custom voice "Minerva", internally
  `kokoro-af_heart-2--af_nicole-1`.
- **Effects:** the studio's preset "Orbiter 8": Robot 0.3 (30%), Metallic 1.0 (100%), everything else off.
- **Web copies** (the `-web.mp3` files, the ones the game uses): the silence at the end trimmed to 50 ms;
  loudness levelled to −16 LUFS, a gentle limiter keeping peaks under −1.5 dB; 22.05 kHz mono MP3 at 40 kbps.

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
