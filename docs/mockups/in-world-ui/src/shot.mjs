// Takes the mockups' pictures. From the repo's root: node docs/mockups/in-world-ui/src/shot.mjs [name-filter]
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const out = path.resolve(here, '..')
const require = createRequire(path.resolve(here, '../../../../orbiter-client/package.json'))
const puppeteer = require('puppeteer-core')
const PAGES = { a: 'a-ring-menu', b: 'b-beside-it', c: 'c-stops' }
// [file suffix, query, phone?]
const SHOTS = [
  ['1-planet', 'sel=earth', 0],
  ['2-station', 'sel=iss', 0],
  ['3-trade', 'sel=iss&trade=1', 0],
  ['4-corners-open', 'sel=iss&map=1&tools=1&card=1', 0],
  ['5-zoomed', 'sel=iss&z=1.7&menu=0', 0],
  ['6-hit-areas', 'sel=iss&hit=1', 0],
  ['phone-1-station', 'sel=iss', 1],
  ['phone-2-trade', 'sel=iss&trade=1', 1],
  ['phone-3-planet', 'sel=earth', 1]
]
const only = process.argv[2]
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true })
const page = await browser.newPage()
for (const [v, name] of Object.entries(PAGES)) {
  for (const [suffix, query, isPhone] of SHOTS) {
    const file = `${v}-${suffix}.png`
    if (only && !file.includes(only)) continue
    if (v === 'c' && suffix === '5-zoomed') continue // C has no free zoom: its stops are its zoom
    await page.setViewport(isPhone ? { width: 390, height: 844, deviceScaleFactor: 2 } : { width: 1440, height: 900, deviceScaleFactor: 1 })
    await page.goto(`file://${out}/${name}.html?${v === 'b' ? query.replace('&menu=0', '') : query}`)
    await new Promise((r) => setTimeout(r, 1100))
    await page.screenshot({ path: `${out}/shots/${file}` })
    console.log(file)
  }
}
await browser.close()
