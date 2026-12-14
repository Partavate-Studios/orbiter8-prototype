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
| `intro-welcome.txt` | Entering the dark unit, before the ID scan (key `introWelcome`) |
| `intro-signed-in.txt` | The name has gone through and the lights come on (key `introSignedIn`) |
| the other eleven | The older lines, first made with Amazon Polly, here to be made again with Piper. Keys and moments are in `docs/voice-lines.md` |

The intro's on-screen text starts with the same words (`SAY.opening` and `SAY.lightsOn` in
`src/libs/intro.js`): if you change how a spoken line starts, change the start of that text too.
