// Renders the HUD ship stamp from the game's 3D ship. Run from orbiter-client/ with the dev server up
// (`npm run local`, or BASE=http://localhost:8092 for other ports), Node 24:
//   node dev/stamps/ship-stamp.mjs            -> src/assets/art/ship-stamp.png (192x192) and
//                                                ship-stamp-96.png (downscaled, lightly sharpened; needs python3 with Pillow)
//   node dev/stamps/ship-stamp.mjs <out.png> '<query>'   e.g. '?glow=1&yaw=120' to try a variant
// The page (ship-stamp.html) builds, lights and frames the ship; this saves its canvas.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'

const base = process.env.BASE || 'http://localhost:8080'
const out = process.argv[2] || new URL('../../src/assets/art/ship-stamp.png', import.meta.url).pathname
const query = process.argv[3] || ''
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist']
})
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => console.error(e.message))
  await page.goto(`${base}/dev/stamps/ship-stamp.html${query}`)
  await page.waitForFunction(() => window.stamp?.ready, { timeout: 60000 })
  const url = await page.evaluate(() => window.stamp.png())
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'))
  console.log('wrote', out)
  // The 96 px copy reads a little crisper at 32 CSS px on 1x screens than the browser's own scaling.
  const small = out.replace(/\.png$/, '-96.png')
  const py = `from PIL import Image, ImageFilter
im = Image.open(${JSON.stringify(out)}).convert('RGBa').resize((96, 96), Image.LANCZOS).convert('RGBA')
s = im.convert('RGB').filter(ImageFilter.UnsharpMask(radius=0.8, percent=70, threshold=1)); s.putalpha(im.getchannel('A')); s.save(${JSON.stringify(small)})`
  execFileSync('python3', ['-I', '-c', py])
  console.log('wrote', small)
} finally {
  await browser.close()
}
