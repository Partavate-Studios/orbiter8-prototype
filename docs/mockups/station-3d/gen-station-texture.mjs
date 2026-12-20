// node gen-station-texture.mjs  → station-plating.svg, station-plating-bump.svg, station-plates.svg, station-plates-bump.svg
// The station's painted skin: hull plates with seams, hatches, vents and rivets, as a picture and as
// its grooves (a height picture: mid grey is the surface, darker is cut in).
//
//   station-plating   2048 × 1024: the third of the ring a building plates over, unrolled. Across is
//                     the way round (120°); down is from the opening outward. station-parts-build.mjs
//                     reads the same LAYOUT, so seams fall on the terraces' and panels' own edges.
//   station-plates    1024 × 1024, repeating: plain plating for the buildings' blocks and the towers.
//
// Colours: the game's white, in a few near-whites and lavender greys; the only accent is the purple
// of the game's buttons. (No yellow or pink: those mean "you" and "needs attention".)
import fs from 'node:fs'

let seed = 31
const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
const pick = (list) => list[Math.floor(random() * list.length)]
const TONES = ['#f5f2f9', '#f5f2f9', '#efebf5', '#efebf5', '#e8e3f0', '#e0daea', '#faf8fd']
const SEAM = '#7b7193', DEEP = '#3b3352', TRIM = '#c9c1da', PURPLE = '#7a68b4'

/** The ring sheet's rows, in pixels down the sheet. The top band's rows follow the ring's outline. */
export const LAYOUT = {
  width: 2048, height: 1024,
  // [from, to] down the sheet, for each stretch of the outline from the opening outward
  lip: [0, 44], wall0: [44, 58], terrace0: [58, 230], wall1: [230, 250], terrace1: [250, 422], wall2: [422, 442], terrace2: [442, 602], bevel: [602, 622],
  plain: 631, // a row of nothing but hull colour (for the arc's end caps)
  outerWall: [640, 816], innerWall: [816, 1024],
  panels: [4, 6, 8] // panels across, on the three terraces (they step at these edges)
}

function sheet(width, height) {
  return { width, height, color: [`<rect width="${width}" height="${height}" fill="${TONES[0]}"/>`], bump: [`<rect width="${width}" height="${height}" fill="#808080"/>`] }
}
const n = (v) => +v.toFixed(1)
const rect = (x, y, w, h, attrs) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" ${attrs}/>`

/** One plate, and now and then something on it. */
function plate(s, x, y, w, h, tones = TONES) {
  const level = 122 + Math.floor(random() * 14)
  s.color.push(rect(x, y, w, h, `fill="${pick(tones)}" stroke="${SEAM}" stroke-width="1.6"`))
  s.bump.push(rect(x, y, w, h, `fill="rgb(${level},${level},${level})" stroke="#2a2a2a" stroke-width="3"`))
  const roll = random()
  if (roll < 0.1 && w > 70 && h > 56) {
    // a hatch: a rounded door with two handles
    const hw = Math.min(w - 24, 40 + random() * 30), hh = Math.min(h - 20, 30 + random() * 22), hx = x + 12 + random() * (w - hw - 24), hy = y + 10 + random() * (h - hh - 20)
    s.color.push(rect(hx, hy, hw, hh, `rx="5" fill="#e4deed" stroke="${SEAM}" stroke-width="1.8"`), rect(hx + 6, hy + hh / 2 - 2, 9, 4, `fill="${SEAM}"`), rect(hx + hw - 15, hy + hh / 2 - 2, 9, 4, `fill="${SEAM}"`))
    s.bump.push(rect(hx, hy, hw, hh, `rx="5" fill="#909090" stroke="#202020" stroke-width="3"`))
  } else if (roll < 0.2 && w > 60 && h > 44) {
    // a vent: a few dark slots in a frame
    const slots = 4 + Math.floor(random() * 3), vw = slots * 7 + 5, vh = Math.min(h - 16, 26), vx = x + 8 + random() * (w - vw - 16), vy = y + 8 + random() * (h - vh - 16)
    s.color.push(rect(vx, vy, vw, vh, `fill="#d6cfe2" stroke="${SEAM}" stroke-width="1.2"`))
    s.bump.push(rect(vx, vy, vw, vh, `fill="#707070"`))
    for (let i = 0; i < slots; i++) { s.color.push(rect(vx + 4 + i * 7, vy + 4, 3.2, vh - 8, `fill="${DEEP}"`)); s.bump.push(rect(vx + 4 + i * 7, vy + 4, 3.2, vh - 8, `fill="#202020"`)) }
  } else if (roll < 0.42 && w > 40 && h > 30) {
    // rivets along one edge
    const along = random() < 0.5, far = random() < 0.5, count = Math.floor(((along ? w : h) - 12) / 15)
    for (let i = 0; i < count; i++) {
      const cx = along ? x + 10 + i * 15 : far ? x + w - 7 : x + 7, cy = along ? (far ? y + h - 7 : y + 7) : y + 10 + i * 15
      s.color.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="1.7" fill="#9d94b3"/>`); s.bump.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="2.2" fill="#b8b8b8"/>`)
    }
  } else if (roll < 0.47 && w > 50 && h > 40) {
    // an access port: a small dark square
    const px = x + 10 + random() * (w - 34), py = y + 10 + random() * (h - 30)
    s.color.push(rect(px, py, 14, 10, `fill="${DEEP}" stroke="${SEAM}" stroke-width="1"`)); s.bump.push(rect(px, py, 14, 10, `fill="#303030"`))
  } else if (roll < 0.52 && w > 60 && h > 30) {
    // a painted band across one end
    s.color.push(rect(x + 5, y + 5, 9, h - 10, `fill="${PURPLE}" opacity="0.85"`))
  }
}
/** Cut a rectangle into plates: split the longer way, about in the middle, until they're small. */
function plates(s, x, y, w, h, small, tones) {
  const longWay = w / h > 1.25 ? true : h / w > 1.25 ? false : random() < 0.5
  const length = longWay ? w : h
  if (length < small * 1.6 || (length < small * 3.2 && random() < 0.3)) return plate(s, x, y, w, h, tones)
  const cut = Math.round(length * (0.36 + 0.28 * random()))
  if (longWay) { plates(s, x, y, cut, h, small, tones); plates(s, x + cut, y, w - cut, h, small, tones) } else { plates(s, x, y, w, cut, small, tones); plates(s, x, y + cut, w, h - cut, small, tones) }
}
/** A plain strip: one tone, a seam along each long edge. */
function strip(s, [from, to], fill, level) {
  s.color.push(rect(0, from, s.width, to - from, `fill="${fill}"`), rect(0, from - 0.8, s.width, 1.6, `fill="${SEAM}"`), rect(0, to - 0.8, s.width, 1.6, `fill="${SEAM}"`))
  s.bump.push(rect(0, from, s.width, to - from, `fill="rgb(${level},${level},${level})"`), rect(0, from - 1.5, s.width, 3, `fill="#2a2a2a"`), rect(0, to - 1.5, s.width, 3, `fill="#2a2a2a"`))
}
const write = (name, s) => {
  for (const [kind, body] of [['', s.color], ['-bump', s.bump]]) fs.writeFileSync(`${name}${kind}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${s.width}" height="${s.height}" viewBox="0 0 ${s.width} ${s.height}">\n${body.join('\n')}\n</svg>\n`)
  console.log(name, (fs.statSync(name + '.svg').size / 1024).toFixed(0), 'KB;', (fs.statSync(name + '-bump.svg').size / 1024).toFixed(0), 'KB (grooves)')
}

// ---- the ring ----
{
  const L = LAYOUT, s = sheet(L.width, L.height)
  // the lip round the opening: a row of narrow plates
  for (let i = 0; i < 24; i++) plate(s, (i * L.width) / 24, L.lip[0], L.width / 24, L.lip[1] - L.lip[0], [TRIM, '#d3ccdf', '#dcd6e7'])
  // the three terraces: each panel (they stand at slightly different heights) cut into its own plates
  ;['terrace0', 'terrace1', 'terrace2'].forEach((row, k) => {
    const [from, to] = L[row], wide = L.width / L.panels[k]
    for (let i = 0; i < L.panels[k]; i++) plates(s, i * wide, from, wide, to - from, [58, 50, 44][k])
  })
  // the steps between them, and the bevel at the outer edge
  strip(s, L.wall0, '#d9d2e5', 110); strip(s, L.wall1, '#d9d2e5', 110); strip(s, L.wall2, '#d9d2e5', 110)
  strip(s, L.bevel, TRIM, 120)
  // the outer wall: a panel under each outer panel, a purple line along it
  { const [from, to] = L.outerWall, wide = L.width / 8; for (let i = 0; i < 8; i++) plates(s, i * wide, from, wide, to - from, 64, ['#efebf5', '#e8e3f0', '#e0daea']); s.color.push(rect(0, from + 20, L.width, 7, `fill="${PURPLE}" opacity="0.8"`)) }
  // the opening's wall: tall panels with a rib between
  { const [from, to] = L.innerWall, wide = L.width / 12; for (let i = 0; i < 12; i++) { plates(s, i * wide, from, wide, to - from, 70, ['#e8e3f0', '#e0daea', '#d9d2e5']); s.color.push(rect(i * wide - 4, from, 8, to - from, `fill="${TRIM}" stroke="${SEAM}" stroke-width="1.2"`)); s.bump.push(rect(i * wide - 4, from, 8, to - from, `fill="#b0b0b0"`)) } }
  write('station-plating', s)
}
// ---- plain plating, repeating ----
{
  const s = sheet(1024, 1024)
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) plates(s, i * 512, j * 512, 512, 512, 84)
  write('station-plates', s)
}
