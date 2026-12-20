// What the star system costs to draw, in a few views:
//   node dev/harness/bench.mjs <url> [seconds=6]
// e.g. "http://localhost:8080/?account=2&planets=svg" against "http://localhost:8080/?account=2&planets=3d" (the
// account must have a pilot already: its title button is Continue). Chrome runs headless on the
// machine's real graphics card (ANGLE over EGL), not in software. Each view is traced, and the work
// Chrome did is added up by kind (trace-summary.mjs's groups), as milliseconds of work for each second
// on screen: script, style and layout, paint, layers, and raster with the GPU process's tasks (which
// is where WebGL's drawing lands). 1000 would be a whole core. `fps` is the frames shown (capped at
// the screen's rate). For a crowd to draw, start bots first (crowd.sh, or trade-bot.mjs on accounts past 9).
import puppeteer from 'puppeteer-core'

const [url, seconds = 6] = process.argv.slice(2)
const GROUPS = {
  script: ['FunctionCall', 'EvaluateScript', 'TimerFire', 'FireAnimationFrame', 'EventDispatch', 'v8.callFunction'],
  styleLayout: ['UpdateLayoutTree', 'Layout', 'RecalculateStyles', 'PrePaint'],
  paint: ['Paint', 'PaintImage'],
  layers: ['UpdateLayer', 'UpdateLayerTree', 'Layerize', 'CompositeLayers', 'Commit'],
  rasterGpu: ['RasterTask', 'GPUTask', 'ImageDecodeTask']
}
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  headless: true,
  args: ['--window-size=1440,900', '--mute-audio', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu']
})
const page = await browser.newPage()
await page.setViewport({ width: Number(process.env.VW || 1440), height: Number(process.env.VH || 900), deviceScaleFactor: Number(process.env.DPR || 1) })
await page.evaluateOnNewDocument(`
  window.__frames = [];
  const raf = window.requestAnimationFrame.bind(window);
  (function tick() { raf(t => { window.__frames.push(t); tick() }) })();
`)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto(url, { waitUntil: 'load' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await sleep(5000)
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Continue'))?.click())
await sleep(10000)
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Understood'))?.click())
await sleep(1000)

const gpu = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'no WebGL' })
const mine = await page.evaluate(() => { const s = [...document.querySelector('[data-v-app]').__vue_app__.config.globalProperties.$pinia._s.values()]; const map = s.find((x) => 'systemObjects' in x); const o = Object.values(map.systemObjects); return { ships: o.filter((x) => x.type === 'ship').length, objects: o.length, mine: map.myShipKey } })
console.log(JSON.stringify({ url, gpu, ...mine }))

const select = (key) => page.evaluate((k) => window.__o8commit('UI/selectSprite', k), key)
const wheel = async (deltaY, times) => { await page.mouse.move(720, 450); for (let i = 0; i < times; i++) { await page.mouse.wheel({ deltaY }); await sleep(60) } }
async function measure(name) {
  await sleep(4000)
  await page.evaluate(() => { window.__frames.length = 0 })
  await page.tracing.start({ screenshots: false })
  await sleep(Number(seconds) * 1000)
  const trace = JSON.parse(Buffer.from(await page.tracing.stop()).toString())
  const frames = await page.evaluate(() => window.__frames.slice())
  const gaps = frames.slice(1).map((t, i) => t - frames[i]).sort((a, b) => a - b)
  const row = { view: name, fps: +((gaps.length * 1000) / (frames.at(-1) - frames[0])).toFixed(1), slowFrames: gaps.filter((g) => g > 25).length }
  let total = 0
  for (const [group, names] of Object.entries(GROUPS)) {
    const ms = trace.traceEvents.reduce((sum, e) => (e.ph === 'X' && e.dur && names.includes(e.name) ? sum + e.dur / 1000 : sum), 0)
    row[group] = Math.round(ms / Number(seconds))
    total += ms / Number(seconds)
  }
  row.total = Math.round(total)
  console.log(JSON.stringify(row))
}

await select('star'); await wheel(300, 12); await measure('whole system')
await select('planet:2'); await measure('Earth')
await select('station:2'); await sleep(8000); await measure('Earth station')
await wheel(-300, 30); await measure('Earth station, closest')
await select('asteroid:256'); await measure('Ceres')
await select(mine.mine); await sleep(4000); await measure('my ship')
await wheel(-300, 30); await measure('my ship, closest')
if (errors.length) console.log(JSON.stringify({ errors: [...new Set(errors)].slice(0, 5) }))
await browser.close()
