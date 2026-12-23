// Photographs the UI's parts one by one, for the inventory page (docs/mockups/ui-inventory/).
//
//   node specimens.mjs <plan.json> <outdir> [only-scene…]
//
// A plan is a list of scenes. Each scene opens a URL, runs steps (as explore.mjs's: wait:ms,
// click:text, eval:js, commit:Store/action=json, move:x,y, key:k), then grabs elements by selector into
// <outdir>/<id>.png at 2x, and appends what it took to <outdir>/manifest.json.
//
//   { "scene": "hud", "url": "http://localhost:8096/?account=5", "vw": 1440, "vh": 900,
//     "steps": ["wait:6000", "click:Continue", "wait:14000"],
//     "grabs": [ { "id": "pilot-plate", "sel": ".pilot-plate", "pad": 12 },
//                { "id": "gem-hover", "sel": ".ring-menu button", "nth": 1, "hover": true },
//                { "id": "sheet-on", "sel": ".menu-sheet", "frames": [0, 120, 240, 400] } ] }
//
// A grab may also be `{ "id", "dump": "css selector" }`: instead of a picture, lists the visible
// elements under the selector with their classes and sizes (to find what to grab).
// `frames`: pauses every running animation at each time (ms) and takes a picture at each.
// `steps` may also appear inside a grab ("before"), run just before it.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import path from 'node:path'

const [planFile, outDir, ...only] = process.argv.slice(2)
const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'))
fs.mkdirSync(outDir, { recursive: true })
const manifestFile = path.join(outDir, 'manifest.json')
const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  headless: true,
  args: ['--window-size=1440,900', '--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist']
})

async function clickText(page, text) {
  const box = await page.evaluate((t) => {
    const hits = [...document.querySelectorAll('*')].filter((e) => {
      if (!e.textContent.trim().startsWith(t)) return false
      const r = e.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    })
    hits.sort((a, b) => a.textContent.length - b.textContent.length)
    if (!hits.length) return null
    const r = hits[0].getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }, text)
  if (!box) {
    // the observation deck: the console's key, then the display's main button
    if (text === 'Continue' && (await page.$('.title-deck .console'))) {
      await page.click('.title-deck .console')
      await sleep(2500)
      for (const word of ['Launch', 'Continue your story', 'Begin'])
        if (await page.evaluate((t) => [...document.querySelectorAll('button')].some((b) => b.textContent.trim().startsWith(t)), word)) return clickText(page, word)
    }
    console.log(`  (no element with text "${text}")`)
    return
  }
  await page.mouse.click(box.x, box.y)
}

async function step(page, s) {
  const [kind, ...rest] = s.split(':')
  const arg = rest.join(':')
  if (kind === 'wait') return sleep(Number(arg))
  if (kind === 'click') return clickText(page, arg)
  if (kind === 'eval') return page.evaluate(arg)
  if (kind === 'key') return page.keyboard.press(arg)
  if (kind === 'move') {
    const [x, y] = arg.split(',').map(Number)
    return page.mouse.move(x, y)
  }
  if (kind === 'commit') {
    // as explore.mjs: the dev build's store hook (window.__o8commit)
    const cut = arg.indexOf('=')
    const name = cut < 0 ? arg : arg.slice(0, cut)
    const payload = cut < 0 ? undefined : JSON.parse(arg.slice(cut + 1))
    return page.evaluate((n, p) => window.__o8commit?.(n, p), name, payload)
  }
  console.log(`  (unknown step ${s})`)
}

/** The box of the nth match, padded, clipped to the page. */
async function boxOf(page, sel, nth = 0, pad = 8) {
  return page.evaluate(
    (sel, nth, pad) => {
      const all = [...document.querySelectorAll(sel)].filter((e) => {
        const r = e.getBoundingClientRect()
        return r.width > 0 && r.height > 0
      })
      const e = all[nth]
      if (!e) return null
      const r = e.getBoundingClientRect()
      const x = Math.max(0, r.x - pad)
      const y = Math.max(0, r.y - pad)
      return {
        x,
        y,
        width: Math.min(innerWidth, r.right + pad) - x,
        height: Math.min(innerHeight, r.bottom + pad) - y,
        w: Math.round(r.width),
        h: Math.round(r.height)
      }
    },
    sel,
    nth,
    pad
  )
}

for (const scene of plan) {
  if (only.length && !only.includes(scene.scene)) continue
  console.log(`scene ${scene.scene}`)
  const page = await browser.newPage()
  await page.setViewport({ width: scene.vw ?? 1440, height: scene.vh ?? 900, deviceScaleFactor: 2, hasTouch: Boolean(scene.touch) })
  page.on('pageerror', (e) => console.log(`  [pageerror] ${e.message}`))
  await page.goto(scene.url, { waitUntil: 'networkidle2' })
  for (const s of scene.steps ?? []) await step(page, s)
  for (const grab of scene.grabs ?? []) {
    for (const s of grab.before ?? []) await step(page, s)
    if (grab.dump) {
      const rows = await page.evaluate((sel) => {
        const root = document.querySelector(sel)
        if (!root) return ['(nothing matches ' + sel + ')']
        return [...root.querySelectorAll('*')]
          .filter((e) => {
            const r = e.getBoundingClientRect()
            return r.width > 4 && r.height > 4 && e.className && typeof e.className === 'string'
          })
          .slice(0, 400)
          .map((e) => {
            const r = e.getBoundingClientRect()
            let depth = 0
            for (let p = e; p && p !== root; p = p.parentElement) depth++
            return `${'  '.repeat(Math.min(depth, 12))}${e.tagName.toLowerCase()}.${e.className.trim().split(/\s+/).join('.')} ${Math.round(r.width)}x${Math.round(r.height)} @${Math.round(r.x)},${Math.round(r.y)} ${(e.children.length ? '' : e.textContent.trim().slice(0, 30))}`
          })
      }, grab.dump)
      fs.writeFileSync(path.join(outDir, `dump-${grab.id}.txt`), rows.join('\n'))
      console.log(`  dump ${grab.id}: ${rows.length} rows`)
      continue
    }
    let box = await boxOf(page, grab.sel, grab.nth ?? 0, grab.pad ?? 8)
    // still switching on (a menu opens from a dot, like a television): measure again in a moment
    for (let tries = 0; box && !grab.frames && (box.w < 24 || box.h < 24) && tries < 4; tries++) {
      await sleep(1200)
      box = await boxOf(page, grab.sel, grab.nth ?? 0, grab.pad ?? 8)
    }
    if (!box) {
      console.log(`  MISSING ${grab.id} (${grab.sel})`)
      continue
    }
    if (grab.hover) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await sleep(grab.hoverWait ?? 500)
    }
    const shots = []
    if (grab.frames) {
      for (const t of grab.frames) {
        await page.evaluate((t) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t }), t)
        await sleep(60)
        const b = (await boxOf(page, grab.sel, grab.nth ?? 0, grab.pad ?? 8)) ?? box
        const file = `${grab.id}-${t}.png`
        await page.screenshot({ path: path.join(outDir, file), clip: b })
        shots.push(file)
      }
      await page.evaluate(() => document.getAnimations().forEach((a) => a.play()))
    } else {
      const file = `${grab.id}.png`
      await page.screenshot({ path: path.join(outDir, file), clip: box })
      shots.push(file)
    }
    if (grab.hover) await page.mouse.move(1, 1)
    manifest[grab.id] = { scene: scene.scene, sel: grab.sel, size: [box.w, box.h], files: shots }
    console.log(`  ${grab.id} ${box.w}x${box.h}`)
  }
  await page.close()
}
fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 1))
await browser.close()
