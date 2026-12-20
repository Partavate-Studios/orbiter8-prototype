// Shoots the reel (dev/reel/reel.js) out of a headless browser, a frame at a time, so the video has
// no hiccups however long a frame takes to draw. `npm run local` must be running (or pass BASE).
//
//   node dev/reel/shoot.mjs stills <outdir> 1.0 5.2 12.9 …     pictures at these seconds
//   node dev/reel/shoot.mjs sheet <outdir>                      one picture a shot, at its middle
//   node dev/reel/shoot.mjs video <out.mp4>                     the whole reel, with its sound
//
// SIZE=1920x1080 (the default for a video; stills are 1280x720), BASE=http://localhost:8080,
// QUERY="music=jump&from=20" for the reel's own options.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

const [mode, out, ...rest] = process.argv.slice(2)
const size = process.env.SIZE ?? (mode === 'video' ? '1920x1080' : '1280x720')
const [width, height] = size.split('x').map(Number)
const url = `${process.env.BASE ?? 'http://localhost:8080'}/dev/reel/index.html?bare&size=${size}${process.env.QUERY ? '&' + process.env.QUERY : ''}`

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  headless: true,
  args: [`--window-size=${width},${height}`, '--mute-audio', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required']
})
const page = await browser.newPage()
await page.setViewport({ width, height, deviceScaleFactor: 1 })
page.on('pageerror', (error) => console.error('[page]', error.message))
page.on('console', (message) => { if (message.type() === 'error') console.error('[console]', message.text()) })
if (process.env.TRACE) await page.evaluateOnNewDocument(() => { const e = console.error; let n = 0; console.error = (...a) => { if (n++ < 2) e(String(a[0]).slice(0, 80) + '\n' + new Error().stack.split('\n').slice(2, 9).join('\n')) } })
await page.goto(url, { waitUntil: 'load' })
await page.waitForFunction(() => window.__reel, { timeout: 60000 })
await page.evaluate(() => window.__reel.ready)
const reel = await page.evaluate(() => ({ fps: window.__reel.fps, frames: window.__reel.frames, shots: window.__reel.shots }))
const picture = () => page.screenshot({ type: 'png', clip: { x: 0, y: 0, width, height } })

if (mode === 'stills' || mode === 'sheet') {
  fs.mkdirSync(out, { recursive: true })
  const times = mode === 'sheet' ? reel.shots.map((shot) => shot.from + shot.seconds / 2) : rest.map(Number)
  for (const time of times) {
    // (the frames before it too, briefly: the clamp and the engines ease toward where they should be)
    for (let back = 20; back >= 0; back--) await page.evaluate((t) => window.__reel.show(t), Math.max(0, time - back / reel.fps))
    const file = path.join(out, time.toFixed(2).padStart(5, '0') + '.png')
    fs.writeFileSync(file, await picture())
    console.log(file)
  }
} else if (mode === 'video') {
  const sound = out.replace(/\.\w+$/, '') + '.wav'
  fs.writeFileSync(sound, Buffer.from(await page.evaluate(() => window.__reel.sound()), 'base64'))
  const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(reel.fps), '-i', '-', '-i', sound,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] })
  const started = Date.now()
  for (let n = 0; n < reel.frames; n++) {
    await page.evaluate((frame) => window.__reel.frame(frame), n)
    if (!ffmpeg.stdin.write(await picture())) await new Promise((drained) => ffmpeg.stdin.once('drain', drained))
    if (n % 120 === 0) console.log(`frame ${n} of ${reel.frames} (${Math.round((Date.now() - started) / 1000)} s)`)
  }
  ffmpeg.stdin.end()
  await new Promise((done) => ffmpeg.on('close', done))
  console.log(out)
} else console.error('stills, sheet or video')
await browser.close()
