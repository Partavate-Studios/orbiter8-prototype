// node gen-texture.mjs  → ship-texture.svg (the paint) and ship-bump.svg (the seams, as height)
// The Orbiter 8's skin, one 2048 × 2048 sheet that ship-build.mjs wraps around the model:
//   hull   y 0–1280     across = around the hull (the middle is the top of the ship), down = nose to tail
//   pods   y 1280–1920  the same, for both pods
//   strut  x 0–512, y 1920–2048;  engine insides  x 512–640, y 1920–2048
// White, as the ship always is; seams, hatches and a few marks in the game's purples.
import fs from 'node:fs'

let seed = 8
const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
const WHITE = '#f3f0f9', PANELS = ['#e9e4f2', '#faf9fd', '#e2dbee', '#f3f0f9', '#f3f0f9'], SEAM = '#9a90b2', SEAM_SOFT = '#d6cfe4'
const PURPLE = '#5a4c8c', LAVENDER = '#c3b3da', INK = '#2a1a4a', DARK = '#241a3d'
const paint = [], bump = []
const n = (x) => +x.toFixed(1)
function seam(x1, y1, x2, y2, to = paint, toBump = bump) {
  to.push(`<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" stroke="${SEAM_SOFT}" stroke-width="4"/><path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" stroke="${SEAM}" stroke-width="1.3"/>`)
  toBump.push(`<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}"/>`)
}
function plate(x, y, w, h, r = 6, fill = 'none') {
  paint.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${fill}" stroke="${SEAM_SOFT}" stroke-width="4"/><rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="none" stroke="${SEAM}" stroke-width="1.3"/>`)
  bump.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="none"/>`)
}
const rivets = (y, width, step = 18, x0 = 0) => { for (let x = x0 + step / 2; x < width; x += step) paint.push(`<circle cx="${n(x)}" cy="${n(y)}" r="1.5" fill="#aaa1bf"/>`) }
/** Text that reads along the ship (tail to nose). */
const along = (x, y, size, text, fill = INK, weight = 700, spacing = 0) => `<text transform="translate(${n(x)} ${n(y)}) rotate(-90)" font-size="${size}" font-weight="${weight}" letter-spacing="${spacing}" fill="${fill}" text-anchor="middle" dominant-baseline="central">${text}</text>`
/** A band of panels: seams across at the band's edges are drawn by the caller; this adds the seams along, and tints some panels. */
function band(y0, y1, count, offset, width, skip = []) {
  const step = width / count
  for (let i = 0; i < count; i++) {
    const x = offset + i * step
    if (random() < 0.45) paint.push(`<rect x="${n(x)}" y="${n(y0)}" width="${n(step)}" height="${n(y1 - y0)}" fill="${PANELS[Math.floor(random() * PANELS.length)]}"/>`)
  }
  for (let i = 0; i <= count; i++) { const x = offset + i * step; if (!skip.some((s) => Math.abs(s - x) < 4)) seam(x, y0, x, y1) }
}
function open(transform) { paint.push(`<g transform="${transform}">`); bump.push(`<g transform="${transform}">`) }
function close() { paint.push('</g>'); bump.push('</g>') }

// ---- hull: 1594 logical pixels around (the sheet stretches them to 2048), 1280 down ----
{
  const W = 1594.4, C = W / 2
  open(`scale(${2048 / W} 1)`)
  // (bands first, so their tints sit under everything)
  const rings = [46, 150, 280, 399, 416, 556, 696, 836, 975, 995]
  paint.push(`<rect x="-8" y="0" width="${W + 16}" height="46" fill="#cfc6e0"/>`)
  band(46, 150, 6, W / 12, W)
  band(150, 280, 12, 0, W)
  band(280, 399, 12, W / 24, W)
  band(416, 556, 8, W / 16, W)
  band(556, 696, 8, (W * 3) / 16, W)
  band(696, 836, 8, W / 16, W)
  band(836, 975, 8, (W * 3) / 16, W)
  // the chamfer down to the nozzle, and the nozzle
  paint.push(`<rect x="-8" y="995" width="${W + 16}" height="127" fill="url(#chamfer)"/>`)
  for (let i = 0; i <= 24; i++) seam((i * W) / 24, 995, (i * W) / 24, 1122)
  paint.push(`<rect x="-8" y="1122" width="${W + 16}" height="158" fill="url(#nozzle)"/>`)
  for (let y = 1148; y < 1270; y += 26) paint.push(`<path d="M-8 ${y}H${W + 8}" stroke="#8b84a0" stroke-opacity="0.45" stroke-width="2"/>`)
  paint.push(`<rect x="-8" y="1264" width="${W + 16}" height="16" fill="#7c5cff" fill-opacity="0.3"/>`)
  for (const y of rings) seam(-8, y, W + 8, y)
  seam(-8, 1122, W + 8, 1122)
  // the band under the dome, and the one before the tail
  paint.push(`<rect x="-8" y="420" width="${W + 16}" height="26" fill="${PURPLE}"/><rect x="-8" y="452" width="${W + 16}" height="4" fill="${LAVENDER}"/>`)
  paint.push(`<rect x="-8" y="944" width="${W + 16}" height="5" fill="${LAVENDER}"/><rect x="-8" y="954" width="${W + 16}" height="16" fill="url(#hazard)"/>`)
  for (const y of [52, 410, 981]) rivets(y, W)
  // the bridge: a row of windows near the nose, on top
  for (let i = -3; i <= 3; i++) paint.push(`<rect x="${n(C + i * 44 - 16)}" y="92" width="32" height="24" rx="6" fill="${DARK}" stroke="#8f86a8" stroke-width="2"/><rect x="${n(C + i * 44 - 12)}" y="95" width="12" height="5" rx="2" fill="#7c6bb5" fill-opacity="0.7"/>`)
  // the 8, on the dome
  paint.push(`<circle cx="${C}" cy="215" r="46" fill="${WHITE}" stroke="${PURPLE}" stroke-width="7"/>` + along(C, 215, 60, '8', PURPLE))
  // the name, on top and underneath (underneath straddles the sheet's edge)
  for (const x of [C, 0, W]) paint.push(along(x, 700, 64, 'ORBITER 8', INK, 700, 9))
  paint.push(along(C + 62, 700, 15, 'SOL · EARTH REGISTRY · O8-0001', '#6c6388', 500, 3))
  // portholes down both sides of the name
  for (const dx of [-150, 150]) for (let y = 482; y < 930; y += 62) paint.push(`<circle cx="${C + dx}" cy="${y}" r="7" fill="${DARK}" stroke="#8f86a8" stroke-width="2"/>`)
  // hatches and plates
  plate(C + 230, 580, 96, 92, 10, '#e6e0f0'); paint.push(`<rect x="${C + 262}" y="618" width="32" height="6" rx="3" fill="${SEAM}"/>` + along(C + 344, 626, 13, 'HOLD 1', '#6c6388', 500, 2))
  plate(C - 330, 730, 96, 92, 10, '#e6e0f0'); paint.push(`<rect x="${C - 298}" y="768" width="32" height="6" rx="3" fill="${SEAM}"/>` + along(C - 344, 776, 13, 'HOLD 2', '#6c6388', 500, 2))
  plate(C + 236, 800, 80, 60, 8); paint.push(`<path d="M${C + 262} 838l14 -18l14 18z" fill="${PURPLE}"/>`)
  plate(C + 420, 440, 60, 90, 8, '#e6e0f0'); plate(C - 520, 850, 70, 100, 8, '#e6e0f0')
  // where the struts leave the hull (a quarter of the way round, each side)
  for (const x of [W / 4, (W * 3) / 4]) { plate(x - 74, 688, 148, 178, 14, '#e2dbee'); for (const [dx, dy] of [[-60, -76], [60, -76], [-60, 76], [60, 76]]) paint.push(`<circle cx="${n(x + dx)}" cy="${777 + dy}" r="4" fill="#8f86a8"/>`) }
  close()
}

// ---- pods: 944 logical pixels around, 640 down, from y 1280 ----
{
  const W = 944.3, C = W / 2
  open(`translate(0 1280) scale(${2048 / W} 1)`)
  paint.push(`<rect x="-8" y="0" width="${W + 16}" height="22" fill="#4a4360"/>`)
  band(22, 120, 4, W / 8, W)
  band(120, 225, 8, 0, W)
  band(241, 350, 8, W / 16, W)
  band(350, 461, 8, 0, W, [C])
  paint.push(`<rect x="-8" y="461" width="${W + 16}" height="68" fill="url(#chamfer)"/>`)
  for (let i = 0; i <= 16; i++) seam((i * W) / 16, 461, (i * W) / 16, 529)
  paint.push(`<rect x="-8" y="529" width="${W + 16}" height="111" fill="url(#nozzle)"/>`)
  for (let y = 550; y < 632; y += 22) paint.push(`<path d="M-8 ${y}H${W + 8}" stroke="#8b84a0" stroke-opacity="0.45" stroke-width="2"/>`)
  paint.push(`<rect x="-8" y="628" width="${W + 16}" height="12" fill="#7c5cff" fill-opacity="0.3"/>`)
  for (const y of [22, 120, 225, 241, 350, 461, 529]) seam(-8, y, W + 8, y)
  paint.push(`<rect x="-8" y="226" width="${W + 16}" height="14" fill="${PURPLE}"/><rect x="-8" y="434" width="${W + 16}" height="4" fill="${LAVENDER}"/>`)
  rivets(247, W, 16); rivets(455, W, 16)
  for (const x of [C, 0, W]) paint.push(along(x, 400, 44, '8', PURPLE) + along(x + 34, 400, 11, 'ENGINE', '#6c6388', 500, 2))
  plate(C - 150, 270, 56, 60, 8, '#e6e0f0'); plate(C + 100, 372, 50, 66, 8, '#e6e0f0')
  close()
}

// ---- a strut (across = hull to pod), and the engines' insides ----
open('translate(0 1920)')
paint.push(`<rect x="0" y="0" width="512" height="128" fill="#ebe6f3"/><rect x="0" y="56" width="512" height="16" fill="${LAVENDER}"/><rect x="0" y="61" width="512" height="6" fill="${PURPLE}"/>`)
for (const x of [128, 256, 384]) seam(x, 0, x, 128)
rivets(16, 512, 16); rivets(112, 512, 16)
close()
paint.push(`<rect x="512" y="1920" width="128" height="128" fill="url(#engine)"/>`)

const defs = `<defs>
<linearGradient id="chamfer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcd5e8"/><stop offset="1" stop-color="#b3aac6"/></linearGradient>
<linearGradient id="nozzle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#676079"/><stop offset="0.5" stop-color="#454056"/><stop offset="1" stop-color="#2c2637"/></linearGradient>
<pattern id="hazard" width="24" height="16" patternUnits="userSpaceOnUse" patternTransform="skewX(-35)"><rect width="24" height="16" fill="${WHITE}"/><rect width="12" height="16" fill="${PURPLE}"/></pattern>
<radialGradient id="engine"><stop offset="0" stop-color="#b79cff"/><stop offset="0.3" stop-color="#4b2fa8"/><stop offset="0.75" stop-color="#1a1426"/><stop offset="1" stop-color="#0e0b16"/></radialGradient>
<filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.1"/></filter></defs>`
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 2048 2048" font-family="Ubuntu, sans-serif">\n${body}\n</svg>\n`
fs.writeFileSync('ship-texture.svg', svg(defs + `<rect width="2048" height="2048" fill="${WHITE}"/>\n` + paint.join('\n')))
fs.writeFileSync('ship-bump.svg', svg(defs + `<rect width="2048" height="2048" fill="#fff"/>\n<g filter="url(#soft)" stroke="#000" stroke-width="3.2" fill="none">\n` + bump.join('\n') + '\n</g>'))
console.log('ship-texture.svg', (fs.statSync('ship-texture.svg').size / 1024).toFixed(0), 'KB; ship-bump.svg', (fs.statSync('ship-bump.svg').size / 1024).toFixed(0), 'KB')
