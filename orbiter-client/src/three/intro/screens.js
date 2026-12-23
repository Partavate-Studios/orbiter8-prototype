// Everything in the intro's scene that is a picture: the corporations' adverts (the TV's, and the boards
// across the street), each one's "we need pilots" advert, the TV's first card, Minerva's idle screen,
// the ID reader, the signs outside, and the grime on the walls. All drawn once into canvases.
import { adArt, artDefs, corpLogo } from '../../libs/intro-art.js'
import { svgToCanvas } from '../../libs/raster.js'
import { makeCanvas, stream } from './kit.js'
import { ART_ORIGIN, PARTS } from '../../components/minerva/minerva-parts.js'

const SMOKE = '#d8d4e4'
const LAVENDER = '#b9a0ff'
const SANS = 'Ubuntu, system-ui, sans-serif'
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')

/**
 * Each corporation's "we need pilots" advert, in its own voice (Koda, 2026-12-23: Fable writes them;
 * he'll say if they need changing). `{name}` is the corporation's name.
 */
export const PILOT_ADS = {
  X: {
    band: '{name} PILOT PROGRAM · NOW CONTRACTING',
    head: ['Pilots wanted.', 'Under contract.'],
    body: ['Salary, hull cover and legal counsel,', 'guaranteed in writing.'],
    fine: 'Terms and conditions apply. They always do.'
  },
  Y: {
    band: '{name} · THE PILOT PROGRAM',
    head: ['The family', 'needs pilots.'],
    body: ['Fly for us, and we look after you.', 'And yours. For life.'],
    fine: 'Ask your block steward. We remember who asks.'
  },
  Z: {
    band: '{name} // PILOTS // NOW',
    head: ['we need pilots.', 'like, yesterday.'],
    body: ['no experience? neither had we.', 'the ship’s fuelled. training’s on the way.'],
    fine: 'launch first. fix it in orbit.'
  }
}

/** The pilot advert as SVG, in the same 468 × 300 frame as the corporation's own advert (libs/intro-art.js). */
function pilotArt(p, look) {
  const ad = PILOT_ADS[look.key] ?? PILOT_ADS.X
  const family = look.font ?? SANS
  const say = (s) => esc(s.replace('{name}', look.name))
  const t = (x, y, s, size, o = '', fill = SMOKE) =>
    `<text x="${x}" y="${y}" font-size="${size}" font-family="${family}" fill="${fill}" ${o}>${say(s)}</text>`
  const size = look.key === 'Z' ? 32 : 40
  // a ship leaving, drawn as its trail: the one way out
  const trail = `<path d="M300 292 C 340 230, 388 170, 452 96" stroke="${look.color}" stroke-width="3" fill="none" stroke-dasharray="3 9" opacity="0.8"/>
    <path d="M452 96 l-20 7 l12 11 z" fill="${look.accent ?? look.color}"/>`
  return `<rect width="468" height="300" fill="url(#${p}ad-${look.key})"/>
    <rect width="468" height="300" fill="#000" opacity="0.18"/>
    <rect width="468" height="40" fill="#000" opacity="0.45"/>
    <rect y="40" width="468" height="2" fill="${look.color}" opacity="0.9"/>
    ${t(22, 26, ad.band.replace('{name}', look.name).toUpperCase(), 13, 'letter-spacing="2.2" font-weight="700"', look.color)}
    ${trail}
    ${t(22, 104, ad.head[0], size, 'font-weight="700"')}
    ${t(22, 104 + size * 1.12, ad.head[1], size, 'font-weight="700"')}
    ${t(22, 196, ad.body[0], 17, 'opacity="0.86"')}
    ${t(22, 219, ad.body[1], 17, 'opacity="0.86"')}
    ${t(22, 280, ad.fine, 12, 'opacity="0.6"')}
    ${corpLogo(look.key, 428, 258, 44, look.color)}`
}

const frame = (p, inner, w = 468, h = 300) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 2}" height="${h * 2}">${artDefs(p)}${inner}</svg>`

/**
 * Draws the corporations' pictures.
 * @param {object[]} corps  libs/intro corporation(1..3)
 * @returns {Promise<{ ads: Record<number, { brand: HTMLCanvasElement, pilots: HTMLCanvasElement }>, logos: Record<number, HTMLCanvasElement> }>}
 */
export async function loadCorpArt(corps) {
  const ads = {}
  const logos = {}
  await Promise.all(
    corps.map(async (look) => {
      const p = `i3-${look.key}-`
      const [brand, pilots, logo] = await Promise.all([
        svgToCanvas(frame(p, adArt(p, look.key, look)), 936, 600),
        svgToCanvas(frame(p + 'p-', pilotArt(p + 'p-', look)), 936, 600),
        svgToCanvas(frame(p + 'l-', corpLogo(look.key, 50, 50, 78, look.color), 100, 100), 200, 200)
      ])
      ads[look.id] = { brand, pilots }
      logos[look.id] = logo
    })
  )
  return { ads, logos }
}

/** Minerva's mark: her owl emblem (the same eight parts as her face, Koda: "Minerva on it, not a W"), a soft glow behind. */
function minervaMark(g, cx, cy, s, color = '#e6dcf5') {
  const halo = g.createRadialGradient(cx, cy, s * 0.05, cx, cy, s * 1.6)
  halo.addColorStop(0, 'rgba(185,160,255,0.5)')
  halo.addColorStop(1, 'rgba(185,160,255,0)')
  g.fillStyle = halo
  g.fillRect(cx - s * 1.7, cy - s * 1.7, s * 3.4, s * 3.4)
  // the owl is about 178 units wide: 2s across
  const k = (2 * s) / 178
  g.save()
  g.translate(cx, cy)
  g.scale(k, k)
  g.translate(-ART_ORIGIN, -ART_ORIGIN)
  g.fillStyle = color
  for (const part of PARTS) g.fill(new Path2D(part.d))
  g.restore()
}
function scanlines(g, w, h, alpha = 0.16) {
  g.fillStyle = `rgba(0,0,0,${alpha})`
  for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.4)
}

/** The TV's first picture: "please choose your corporate sponsor" (Koda's fourth round). */
export function sponsorCard(unit = '7-2216') {
  return makeCanvas(936, 600, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h)
    bg.addColorStop(0, '#1a1438')
    bg.addColorStop(1, '#0b0916')
    g.fillStyle = bg
    g.fillRect(0, 0, w, h)
    minervaMark(g, w / 2, 150, 84)
    g.textAlign = 'center'
    g.fillStyle = LAVENDER
    g.font = `600 24px ${SANS}`
    g.fillText('M I N E R V A   H O U S I N G', w / 2, 262)
    g.fillStyle = '#f1eefa'
    g.font = `700 62px ${SANS}`
    g.fillText('Please choose your', w / 2, 358)
    g.fillText('corporate sponsor', w / 2, 430)
    g.fillStyle = '#bdb5d4'
    g.font = `26px ${SANS}`
    g.fillText(`Unit ${unit} · utilities are guaranteed for 24 hours`, w / 2, 500)
    g.fillStyle = '#9088aa'
    g.font = `20px ${SANS}`
    g.fillText('Use the housing terminal to compare sponsors', w / 2, 544)
    scanlines(g, w, h)
  })
}

/** The TV's film guide: what's on, and what it costs (entertainment credits you don't have). */
export function filmGuide(films, credits = 0) {
  return makeCanvas(936, 600, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h)
    bg.addColorStop(0, '#16112e')
    bg.addColorStop(1, '#09070f')
    g.fillStyle = bg
    g.fillRect(0, 0, w, h)
    g.textAlign = 'left'
    g.fillStyle = LAVENDER
    g.font = `600 22px ${SANS}`
    g.fillText('O N   D E M A N D', 56, 70)
    g.fillStyle = '#f1eefa'
    g.font = `700 44px ${SANS}`
    g.fillText('Tonight’s films', 56, 124)
    films.slice(0, 6).forEach((film, i) => {
      const y = 186 + i * 58
      g.fillStyle = '#f1eefa'
      g.font = `600 28px ${SANS}`
      g.fillText(film.title, 56, y)
      g.fillStyle = '#9088aa'
      g.font = `20px ${SANS}`
      g.fillText(film.kind, 56, y + 24)
      g.textAlign = 'right'
      g.fillStyle = '#cfc6ea'
      g.font = `600 24px ${SANS}`
      g.fillText(`${film.credits} credits`, w - 56, y)
      g.textAlign = 'left'
    })
    g.fillStyle = 'rgba(0,0,0,0.45)'
    g.fillRect(0, h - 62, w, 62)
    g.fillStyle = '#ff8ab8'
    g.font = `600 22px ${SANS}`
    g.fillText(`Entertainment credits: ${credits}. Try getting a job.`, 56, h - 23)
    scanlines(g, w, h)
  })
}

/** Paints one TV slide into the TV's canvas, with the set's own scan lines and a channel bug. */
export function paintSlide(g, slide, label) {
  const { width: w, height: h } = g.canvas
  g.globalAlpha = 1
  g.drawImage(slide, 0, 0, w, h)
  if (label) {
    g.fillStyle = 'rgba(0,0,0,0.5)'
    g.fillRect(w - 236, 18, 218, 34)
    g.fillStyle = SMOKE
    g.font = `600 17px ${SANS}`
    g.textAlign = 'right'
    g.fillText(label, w - 30, 41)
    scanlines(g, w, h, 0.12)
  }
}
/** A frame of static, between channels. */
export function paintStatic(g, random) {
  const { width: w, height: h } = g.canvas
  g.fillStyle = '#15121f'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 90; i++) {
    const v = Math.floor(60 + random() * 160)
    g.fillStyle = `rgba(${v},${v},${v + 20},${0.25 + random() * 0.5})`
    g.fillRect(0, random() * h, w, 2 + random() * 14)
  }
}

/** Minerva's screen as it stands in the room (her real screens are HTML, laid over it when you sit down). */
export function paintConsole(g, { look = null, logo = null } = {}) {
  const { width: w, height: h } = g.canvas
  g.fillStyle = '#0c0a14'
  g.fillRect(0, 0, w, h)
  if (look) {
    g.fillStyle = look.band ?? '#181c2c'
    g.fillRect(0, 0, w, 46)
    g.fillStyle = look.color
    g.fillRect(0, 46, w, 2)
    g.font = `600 17px ${SANS}`
    g.textAlign = 'left'
    g.fillText(look.name.toUpperCase() + ' · SPONSORED HOUSING', 18, 30)
    if (logo) g.drawImage(logo, w - 86, h - 86, 70, 70)
  }
  minervaMark(g, w / 2, h * 0.45, 70)
  g.fillStyle = LAVENDER
  g.font = `700 22px ${SANS}`
  g.textAlign = 'center'
  g.fillText('M I N E R V A', w / 2, h * 0.8)
  g.fillStyle = '#9088aa'
  g.font = `15px ${SANS}`
  g.fillText('housing terminal · unit 7-2216', w / 2, h * 0.8 + 26)
  scanlines(g, w, h, 0.14)
}

/** The ID reader's face: a ring to hold the card to. */
export function readerFace() {
  return makeCanvas(128, 200, (g, w, h) => {
    g.fillStyle = '#0c0a14'
    g.fillRect(0, 0, w, h)
    const halo = g.createRadialGradient(w / 2, 84, 4, w / 2, 84, 62)
    halo.addColorStop(0, 'rgba(230,220,245,0.9)')
    halo.addColorStop(0.5, 'rgba(185,160,255,0.35)')
    halo.addColorStop(1, 'rgba(185,160,255,0)')
    g.fillStyle = halo
    g.fillRect(0, 0, w, h)
    g.strokeStyle = '#f1eefa'
    g.lineWidth = 5
    g.beginPath()
    g.arc(w / 2, 84, 34, 0, Math.PI * 2)
    g.stroke()
    g.fillStyle = '#f1eefa'
    g.font = `700 22px ${SANS}`
    g.textAlign = 'center'
    g.fillText('ID', w / 2, 92)
    g.fillStyle = LAVENDER
    g.font = `600 15px ${SANS}`
    g.fillText('HOLD CARD', w / 2, 170)
  })
}

/** A small plate: the unit's number by its door, the others' along the hall. */
export function plate(words, o = {}) {
  return makeCanvas(256, 96, (g, w, h) => {
    g.fillStyle = o.fill ?? '#15121f'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = o.ink ?? '#5a4c8c'
    g.lineWidth = 4
    g.strokeRect(4, 4, w - 8, h - 8)
    g.fillStyle = o.ink ?? '#cfc6ea'
    g.font = `700 46px ui-monospace, monospace`
    g.textAlign = 'center'
    g.fillText(words, w / 2, 64)
  })
}

/** The ID card in your hand. */
export function cardFace() {
  return makeCanvas(344, 216, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, w, h)
    bg.addColorStop(0, '#d9d4ea')
    bg.addColorStop(1, '#9d93c4')
    g.fillStyle = bg
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#2a2247'
    g.fillRect(0, 0, w, 46)
    g.fillStyle = '#e6dcf5'
    g.font = `700 20px ${SANS}`
    g.fillText('MINERVA · RESIDENT ID', 16, 31)
    g.fillStyle = '#3d3466'
    g.fillRect(18, 66, 92, 116)
    g.fillStyle = '#8f85b8'
    g.beginPath()
    g.arc(64, 108, 22, 0, Math.PI * 2)
    g.fill()
    g.fillRect(34, 138, 60, 44)
    g.fillStyle = '#2a2247'
    for (const [y, len] of [
      [84, 170],
      [110, 130],
      [136, 150]
    ])
      g.fillRect(132, y, len, 10)
    g.font = '700 22px ui-monospace, monospace'
    g.fillText('7-2216', 132, 182)
  })
}

/** A vertical sign, its letters stacked: white on clear, so the sign's lamp colour tints it. */
export function bladeSign(word) {
  const letters = [...word]
  return makeCanvas(256, 256 * letters.length, (g, w) => {
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `800 200px ${SANS}`
    letters.forEach((letter, i) => {
      g.shadowColor = '#ffffff'
      g.shadowBlur = 26
      g.fillStyle = '#ffffff'
      g.fillText(letter, w / 2, i * 256 + 136)
    })
  })
}

/** A plain garish board, two words. */
export function wordBoard(a, b, color) {
  return makeCanvas(512, 256, (g, w, h) => {
    g.fillStyle = color
    g.fillRect(0, 0, w, h)
    g.fillStyle = 'rgba(0,0,0,0.25)'
    g.fillRect(0, h * 0.6, w, h * 0.4)
    g.fillStyle = '#ffffff'
    g.font = `800 84px ${SANS}`
    g.fillText(a, 26, 104)
    g.font = `800 62px ${SANS}`
    g.fillText(b, 26, 208)
  })
}

/** The towers' windows: one tile of eight by eight, most dark. */
export function windowsTile(seed = 72216) {
  const rnd = stream(seed)
  return makeCanvas(256, 256, (g) => {
    g.fillStyle = '#000'
    g.fillRect(0, 0, 256, 256)
    for (let r = 0; r < 8; r++)
      for (let c = 0; c < 8; c++) {
        const lit = rnd()
        if (lit < 0.58) continue
        g.fillStyle = lit < 0.8 ? '#2a2456' : lit < 0.92 ? '#ffd9a0' : lit < 0.97 ? '#a99bff' : '#7fe0ff'
        g.globalAlpha = lit < 0.8 ? 1 : 0.4 + rnd() * 0.6
        g.fillRect(c * 32 + 7, r * 32 + 8, 18, 17)
      }
  })
}

/** Grime for the walls: near white, with blotches and runs, multiplied into the wall's colour. */
export function grime(seed = 7) {
  const rnd = stream(seed)
  return makeCanvas(512, 512, (g, w, h) => {
    g.fillStyle = '#e9e6f0'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 70; i++) {
      const x = rnd() * w,
        y = rnd() * h,
        r = 20 + rnd() * 90
      const blot = g.createRadialGradient(x, y, 0, x, y, r)
      const dark = rnd() < 0.7
      blot.addColorStop(0, dark ? `rgba(40,30,60,${0.06 + rnd() * 0.12})` : `rgba(255,255,255,${0.05 + rnd() * 0.08})`)
      blot.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = blot
      g.fillRect(x - r, y - r, r * 2, r * 2)
    }
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w,
        y = rnd() * h * 0.5,
        len = 60 + rnd() * 260
      const run = g.createLinearGradient(0, y, 0, y + len)
      run.addColorStop(0, `rgba(30,22,48,${0.1 + rnd() * 0.14})`)
      run.addColorStop(1, 'rgba(30,22,48,0)')
      g.fillStyle = run
      g.fillRect(x, y, 2 + rnd() * 7, len)
    }
    // the seams between wall panels
    g.fillStyle = 'rgba(20,14,36,0.35)'
    for (let x = 0; x < w; x += 128) g.fillRect(x, 0, 2, h)
  })
}

/** Rain on the glass: beads and a few runs, white on clear. */
export function rainGlass(seed = 11) {
  const rnd = stream(seed)
  return makeCanvas(512, 512, (g, w, h) => {
    for (let i = 0; i < 520; i++) {
      const x = rnd() * w,
        y = rnd() * h,
        r = 0.8 + rnd() * 2.2
      g.fillStyle = `rgba(220,215,255,${0.12 + rnd() * 0.3})`
      g.beginPath()
      g.ellipse(x, y, r, r * (1 + rnd() * 1.5), 0, 0, Math.PI * 2)
      g.fill()
    }
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w,
        y = rnd() * h,
        len = 30 + rnd() * 150
      const run = g.createLinearGradient(0, y, 0, y + len)
      run.addColorStop(0, 'rgba(220,215,255,0)')
      run.addColorStop(1, `rgba(220,215,255,${0.16 + rnd() * 0.2})`)
      g.fillStyle = run
      g.fillRect(x, y, 1.6, len)
    }
  })
}

/** A soft round puff, for vapor and cold smoke. */
export function puff() {
  return makeCanvas(96, 96, (g, w) => {
    const blot = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2)
    blot.addColorStop(0, 'rgba(255,255,255,0.9)')
    blot.addColorStop(0.45, 'rgba(255,255,255,0.35)')
    blot.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = blot
    g.fillRect(0, 0, w, w)
  })
}

/** A notice taped inside the door, and a faded poster: paper, so the room has something at eye level. */
export function paper(kind) {
  return makeCanvas(256, 340, (g, w, h) => {
    if (kind === 'poster') {
      const sky = g.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#1b1840')
      sky.addColorStop(1, '#5a4a86')
      g.fillStyle = sky
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#c9b98a'
      g.beginPath()
      g.arc(w * 0.68, h * 0.36, 54, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = 'rgba(240,235,255,0.7)'
      g.lineWidth = 3
      g.beginPath()
      g.ellipse(w * 0.68, h * 0.36, 92, 16, -0.3, 0, Math.PI * 2)
      g.stroke()
      g.fillStyle = '#efe8ff'
      g.font = `800 34px ${SANS}`
      g.fillText('SEE THE', 18, h - 78)
      g.fillText('COLONIES', 18, h - 40)
      g.font = `14px ${SANS}`
      g.fillText('citizens only', 18, h - 16)
    } else {
      g.fillStyle = '#cfc9dc'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#3a2f5c'
      g.font = `800 26px ${SANS}`
      g.fillText('CURFEW', 18, 44)
      g.font = `700 20px ${SANS}`
      g.fillText('22:00 – 05:00', 18, 74)
      g.fillStyle = '#6a6088'
      for (let y = 104; y < h - 30; y += 20) g.fillRect(18, y, 120 + ((y * 37) % 90), 6)
    }
  })
}
