// In-world UI mockups: one script, three answers (document.body.dataset.v: a, b or c).
// A mock, not game code. State comes from the address (?sel=iss&menu=1&trade=1&map=1&tools=1&z=1.6&hit=1&card=1)
// and from clicking about.
const V = document.body.dataset.v
const Q = new URLSearchParams(location.search)
const S = {
  sel: Q.get('sel') || 'earth',
  menu: Q.get('menu') !== '0',
  trade: Q.get('trade') === '1',
  zmul: +Q.get('z') || 1,
  map: Q.get('map') === '1',
  tools: Q.get('tools') === '1',
  card: Q.get('card') === '1'
}
const SHIP = '@@SHIP@@'
const MINERVA = '@@MINERVA@@'
const screen = document.getElementById('screen')
if (Q.get('hit') === '1') screen.classList.add('showhit')

// ── the things: Sol, its planets, Earth's station and moon, and three Orbiter 8s docked at the station ──
const O = {
  sol: { name: 'Sol', kind: 'star', cap: 'Star · class G', x: -2600, y: 1100, r: 300, color: '#fff1c4', zoom: 0.12, zoomC: 0.12, kids: ['venus', 'earth', 'mars'] },
  venus: { name: 'Venus', kind: 'planet', cap: 'Planet · Desert', parent: 'sol', x: -1916, y: -779, r: 62, color: '#e5823e', zoom: 1, zoomC: 1, kids: [], pc: ['#ffe0b0', '#e5823e', '#5e2440'] },
  earth: { name: 'Earth', kind: 'planet', cap: 'Planet · Terrestrial', parent: 'sol', x: 0, y: 0, r: 72, color: '#3d9bff', zoom: 1, zoomC: 0.9, kids: ['iss', 'moon'], pc: ['#c9f1ff', '#3d9bff', '#1a2a6e'] },
  mars: { name: 'Mars', kind: 'planet', cap: 'Planet · Ferrous', parent: 'sol', x: 1143, y: 1760, r: 48, color: '#b0623f', zoom: 1.2, zoomC: 1.2, kids: [], pc: ['#f0c2ac', '#a5583c', '#3e1a32'] },
  iss: { name: 'I.S.S.', kind: 'station', cap: 'Space station · Earth', parent: 'earth', x: 250, y: -78, r: 48, color: '#b9a0ff', zoom: 2.2, zoomC: 3.2, kids: ['hauler', 'nomad', 'bright'] },
  moon: { name: 'The Moon', kind: 'moon', cap: 'Moon · Earth', parent: 'earth', x: -150, y: 300, r: 13, color: '#cdbfff', zoom: 3.5, zoomC: 3.5, kids: [] },
  hauler: { name: 'Hauler', kind: 'ship', cap: 'Starship · yours', parent: 'iss', r: 11, color: '#ccff00', zoom: 5, zoomC: 6, kids: [], mine: true, pilot: 'Trader1' },
  nomad: { name: 'Nomad', kind: 'ship', cap: 'Starship', parent: 'iss', r: 11, color: '#e6dcf5', zoom: 5, zoomC: 6, kids: [], pilot: 'Kestrel_9' },
  bright: { name: 'Brightwater', kind: 'ship', cap: 'Starship', parent: 'iss', r: 11, color: '#e6dcf5', zoom: 5, zoomC: 6, kids: [], pilot: 'Oyelaran' }
}
const STATION_TURN = -12
;['hauler', 'nomad', 'bright'].forEach((id, i) => {
  const a = ((i * 120 + STATION_TURN) * Math.PI) / 180
  O[id].x = O.iss.x + 36 * Math.cos(a)
  O[id].y = O.iss.y + 36 * Math.sin(a)
  O[id].turn = i * 120 + STATION_TURN - 90
})
for (const id in O) O[id].id = id

const I = {
  trade: '<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>',
  yards: '<path d="M7 4H4v16h3M17 4h3v16h-3"/><rect x="9.5" y="7" width="5" height="10" rx="2.5"/>',
  armory: '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/><path d="m9 12 2.2 2.2L15 10.500"/>',
  details: '<rect x="6" y="3" width="12" height="18" rx="2.500"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  jump: '<path d="M12 3l7.800 4.500v9L12 21l-7.800-4.500v-9z"/><path d="M9 12h6m-2.500-2.500L15 12l-2.500 2.500"/>',
  recruit: '<circle cx="9" cy="8" r="3"/><path d="M3.500 20v-2a5.500 5.500 0 0 1 11 0v2M16 5.500a3 3 0 0 1 0 5.500M17.500 14.500a5.500 5.500 0 0 1 3 4.500v1"/>',
  claim: '<path d="M6 21V4M6 5h11l-2.500 4L17 13H6"/>',
  pilot: '<circle cx="12" cy="8" r="3.500"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  name: '<path d="M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4"/>',
  ship: '<path d="M12 3c3 2.500 4 6 4 10v5H8v-5c0-4 1-7.500 4-10zM8 15l-3 2v3M16 15l3 2v3"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  open: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.500-2"/>',
  menu: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2" fill="#fff"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  more: '<circle cx="6" cy="12" r="1.300" fill="#fff"/><circle cx="12" cy="12" r="1.300" fill="#fff"/><circle cx="18" cy="12" r="1.300" fill="#fff"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100"/>',
  chat: '<circle cx="12" cy="10" r="1.800" fill="#fff"/><path d="M12 12v8M8.500 13.500a5 5 0 0 1 0-7M15.500 13.500a5 5 0 0 0 0-7M6 16a8.500 8.500 0 0 1 0-12M18 16a8.500 8.500 0 0 0 0-12"/>',
  ranks: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.500 20h7"/>',
  sieges: '<path d="M5 5l14 14M19 5L5 19M5 5v3M5 5h3M19 5v3M19 5h-3"/>',
  help: '<path d="M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400"/><circle cx="12" cy="18" r="0.900" fill="#fff"/>',
  list: '<path d="M5 4v16M5 6h5M5 12h5M5 18h5M14 6h6M14 12h6M14 18h6"/>',
  map: '<path d="M12 3l7.800 4.500v9L12 21l-7.800-4.500v-9z"/>',
  star: '<circle cx="12" cy="12" r="4" fill="#fff"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>'
}
const ic = (n, extra = '') => `<svg class="ic" viewBox="0 0 24 24" ${extra}>${I[n]}</svg>`
const gem = (n, color, extra = '') => `<span class="med" ${color ? `style="--c:${color}"` : ''} ${extra}><i class="wash"></i>${ic(n)}</span>`

const ACTS = {
  star: [['jump', 'Jump', 'main'], ['details', 'Details'], ['name', 'Name']],
  planet: [['claim', 'Claim', 'main'], ['details', 'Details']],
  earth: [['recruit', 'Recruit', 'main'], ['details', 'Details']],
  station: [['trade', 'Trade', 'main'], ['yards', 'Yards'], ['armory', 'Armory'], ['details', 'Details']],
  moon: [['details', 'Details']],
  mine: [['ship', 'Your ship', 'main'], ['jump', 'Jump'], ['details', 'Details']],
  ship: [['pilot', 'Pilot'], ['details', 'Details']]
}
const actsOf = (o) => ACTS[o.mine ? 'mine' : o.id === 'earth' ? 'earth' : o.kind]

// ── small pictures ──
const STATION_SVG = (dark = '#1b1531') => `<svg viewBox="-34 -34 68 68"><g transform="rotate(${STATION_TURN})"><circle r="24" fill="none" stroke="#f4eefc" stroke-width="5" stroke-dasharray="5.200 3.200"/><circle r="21" fill="#f4eefc"/><circle r="12.500" fill="${dark}"/><path d="M-8.400 -8.400 L8.400 8.400 M-8.400 8.400 L8.400 -8.400" stroke="#f4eefc" stroke-width="4.200" stroke-linecap="round"/></g></svg>`
function sp(id, size) {
  const o = O[id]
  const box = `width:${size}px;height:${size}px;`
  if (o.kind === 'star') return `<span class="sp" style="${box}background:radial-gradient(circle at 35% 30%,#fff,#fff1c4 60%);box-shadow:0 0 ${size / 2.5}px #fff1c4aa"></span>`
  if (o.kind === 'planet') return `<span class="sp" style="${box}background:radial-gradient(circle at 35% 30%,${o.pc[0]},${o.pc[1]} 55%,${o.pc[2]})"></span>`
  if (o.kind === 'moon') return `<span class="sp" style="${box}background:radial-gradient(circle at 35% 30%,#fff,#cdbfff 50%,#5a4c8c)"></span>`
  if (o.kind === 'station') return `<span class="sp" style="${box}">${STATION_SVG()}</span>`
  return `<span class="sp ${o.mine ? 'mine' : ''}" style="${box}"><img src="${SHIP}" alt="" style="object-fit:contain;transform:rotate(40deg) scale(0.82)"></span>`
}

// ── the world ──
const NS = 'http://www.w3.org/2000/svg'
const world = document.getElementById('world')
const ov = document.getElementById('ov')
const mEl = document.getElementById('m')
const corners = document.getElementById('corners')
function rnd(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647) }
function buildWorld() {
  const r = rnd(7)
  let stars = ''
  for (let i = 0; i < 300; i++) {
    const c = ['#ffffff', '#ffffff', '#d9ccff', '#b9a0ff', '#9db4ff'][Math.floor(r() * 5)]
    stars += `<circle cx="${(r() * 100).toFixed(2)}%" cy="${(r() * 100).toFixed(2)}%" r="${[0.5, 0.6, 0.7, 0.9, 1.2][Math.floor(r() * 5)]}" fill="${c}" opacity="${(0.25 + r() * 0.65).toFixed(2)}"/>`
  }
  const planet = (o, marks) => `<g transform="translate(${o.x} ${o.y})"><circle r="${o.r * 1.6}" fill="url(#halo-${o.id})"/><circle r="${o.r}" fill="url(#g-${o.id})"/>${marks || ''}</g>`
  const grad = (o) => `<radialGradient id="g-${o.id}" cx="34%" cy="30%" r="80%"><stop offset="0" stop-color="${o.pc[0]}"/><stop offset="0.35" stop-color="${o.pc[1]}"/><stop offset="0.85" stop-color="${o.pc[2]}"/></radialGradient><radialGradient id="halo-${o.id}"><stop offset="0.55" stop-color="${o.pc[1]}" stop-opacity="0.45"/><stop offset="0.75" stop-color="${o.pc[1]}" stop-opacity="0.12"/><stop offset="1" stop-color="${o.pc[1]}" stop-opacity="0"/></radialGradient>`
  const orbit = (cx, cy, rad, dash, op) => `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="none" stroke="#b9a0ff" stroke-width="5" opacity="${op * 0.16}" vector-effect="non-scaling-stroke"/><circle cx="${cx}" cy="${cy}" r="${rad}" fill="none" stroke="#e2d8ff" stroke-width="1.200" ${dash ? `stroke-dasharray="${dash}"` : ''} opacity="${op}" vector-effect="non-scaling-stroke"/>`
  const ships = ['hauler', 'nomad', 'bright'].map((id) => {
    const o = O[id]
    return `<g transform="translate(${o.x} ${o.y}) rotate(${o.turn})">${o.mine ? '<circle r="13" fill="#ccff00" opacity="0.12"/><circle r="13" fill="none" stroke="#ccff00" stroke-width="1" stroke-dasharray="2 3" vector-effect="non-scaling-stroke"/>' : ''}<image href="${SHIP}" x="-9.500" y="-7.300" width="19" height="14.600"/></g>`
  }).join('')
  world.innerHTML = `<defs>${grad(O.earth)}${grad(O.venus)}${grad(O.mars)}
    <radialGradient id="g-moon" cx="34%" cy="30%" r="80%"><stop offset="0" stop-color="#fff"/><stop offset="0.5" stop-color="#cdbfff"/><stop offset="1" stop-color="#5a4c8c"/></radialGradient>
    <radialGradient id="sun"><stop offset="0" stop-color="#fff"/><stop offset="0.24" stop-color="#fff8dc"/><stop offset="0.3" stop-color="#fff1c4" stop-opacity="0.55"/><stop offset="0.6" stop-color="#fff1c4" stop-opacity="0.1"/><stop offset="1" stop-color="#fff1c4" stop-opacity="0"/></radialGradient>
    <clipPath id="disc"><circle r="72"/></clipPath></defs>
    <g>${stars}</g>
    <g id="w">
      ${orbit(O.sol.x, O.sol.y, 2000, '', 0.3)}${orbit(O.sol.x, O.sol.y, 2823.100, '', 0.42)}${orbit(O.sol.x, O.sol.y, 3800, '', 0.3)}
      <circle cx="${O.sol.x}" cy="${O.sol.y}" r="1200" fill="url(#sun)"/>
      ${planet(O.venus)}${planet(O.mars)}
      ${orbit(0, 0, 261.900, '6 9', 0.75)}${orbit(0, 0, 335.400, '3 8', 0.4)}
      ${planet(O.earth, '<g clip-path="url(#disc)" fill="#5fd27e" opacity="0.72"><rect x="-75" y="-33" width="78" height="13" rx="6.500"/><rect x="-21" y="-12" width="90" height="13" rx="6.500"/><rect x="-66" y="10" width="72" height="13" rx="6.500"/><rect x="-9" y="31" width="66" height="13" rx="6.500"/><rect x="-45" y="-54" width="60" height="12" rx="6"/></g><path d="M-51 -51 A72 72 0 0 1 30 -65.400" fill="none" stroke="#fff" stroke-width="2" opacity="0.8" stroke-linecap="round"/>')}
      <circle cx="${O.moon.x}" cy="${O.moon.y}" r="13" fill="url(#g-moon)"/>
      <g transform="translate(${O.iss.x} ${O.iss.y}) scale(0.8) rotate(${STATION_TURN})">
        <circle r="24" fill="none" stroke="#f4eefc" stroke-width="5" stroke-dasharray="5.200 3.200"/><circle r="21" fill="#f4eefc"/><circle r="12.500" fill="#1b1531"/>
        <path d="M-8.400 -8.400 L8.400 8.400 M-8.400 8.400 L8.400 -8.400" stroke="#f4eefc" stroke-width="4.200" stroke-linecap="round"/>
        <g transform="scale(1.18)">@@PORTS@@</g>
      </g>
      ${ships}
    </g>`
}

// ── layout ──
let W, H, phone, F, z, R, sel
const zf = () => (phone ? 0.72 : 1)
function measure() {
  W = innerWidth; H = innerHeight; phone = W < 700
  document.body.classList.toggle('phone-on', phone)
  sel = O[S.sel]
  z = (V === 'c' ? sel.zoomC : sel.zoom) * zf() * (V === 'c' ? 1 : S.zmul)
  if (phone && V === 'c') z *= 0.82
  if (phone && S.trade) z *= V === 'c' ? 0.42 : 0.55
  R = Math.max(sel.r * z + 14, 44)
  if (V === 'a') F = phone ? { x: W / 2, y: H * 0.4 } : { x: S.trade ? 270 : W * 0.5, y: H * 0.47 }
  if (V === 'b') F = phone ? { x: W / 2, y: H * 0.27 } : { x: S.trade ? W * 0.12 : W * 0.34, y: H * 0.5 }
  if (V === 'c') F = phone ? { x: W / 2, y: H * 0.41 } : { x: W / 2, y: H * 0.45 }
  if (phone && S.trade) F = { x: W * 0.4, y: 128 }
  if (V === 'b' && !phone) R = Math.min(R, 190)
}
const at = (o) => ({ x: F.x + (o.x - sel.x) * z, y: F.y + (o.y - sel.y) * z })
const pathOf = (o) => (o.parent ? [...pathOf(O[o.parent]), o] : [o])
const sibs = (o, d) => { if (!o.parent) return null; const k = O[o.parent].kids; return O[k[(k.indexOf(o.id) + d + k.length) % k.length]] }
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild }
const put = (html, x, y) => { const e = el(html); e.style.left = x + 'px'; e.style.top = y + 'px'; if (!e.style.position) e.style.position = 'absolute'; e.classList.add('pop'); mEl.appendChild(e); return e }
const kidNote = (k) => (k.kind === 'station' ? `${k.kids.length} docked` : k.kind === 'ship' ? (k.mine ? 'yours' : k.pilot) : k.kind === 'moon' ? 'moon' : k.kids.length ? `${k.kids.length} around it` : k.kind)

function render() {
  measure()
  screen.classList.toggle('trading', S.trade)
  document.getElementById('w').style.transform = `translate(${F.x}px,${F.y}px) scale(${z}) translate(${-sel.x}px,${-sel.y}px)`
  mEl.innerHTML = ''
  corners.querySelector('#card')?.remove()
  let svg = '<defs><linearGradient id="bm" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cdbfff" stop-opacity="0.55"/><stop offset="1" stop-color="#cdbfff" stop-opacity="0.12"/></linearGradient></defs>'
  svg += ring()
  svg += hits()
  ov.innerHTML = svg
  if (!(phone && S.trade)) {
    if (V === 'a') menuA()
    if (V === 'b') menuB()
    if (V === 'c') menuC()
  }
  renderCorners()
  if (S.trade) trade()
}

// The ring frames the thing at any zoom: its radius is the thing's own size on screen plus a margin,
// and never under 44 px, so a far-off speck still has a ring a finger can find.
function ring() {
  const c = sel.mine ? '#ccff00' : sel.color
  const { x, y } = F
  if (V === 'b') { // the old targeting ring: a full circle, a second arc, three ticks across it
    const tick = (a) => { const s = Math.sin((a * Math.PI) / 180), k = Math.cos((a * Math.PI) / 180); return `M${x + (R - 9) * k} ${y + (R - 9) * s}L${x + (R + 15) * k} ${y + (R + 15) * s}` }
    return `<circle cx="${x}" cy="${y}" r="${R}" fill="none" stroke="${c}" stroke-width="7" opacity="0.13"/><circle cx="${x}" cy="${y}" r="${R}" fill="none" stroke="#f1eefa" stroke-width="2"/>
      <path d="M${x + (R + 8) * Math.cos(-1.2)} ${y + (R + 8) * Math.sin(-1.2)}A${R + 8} ${R + 8} 0 0 1 ${x + (R + 8) * Math.cos(1.35)} ${y + (R + 8) * Math.sin(1.35)}" fill="none" stroke="${c}" stroke-width="2.500" opacity="0.7"/>
      <path d="${tick(-48)}${tick(138)}${tick(58)}" stroke="#f1eefa" stroke-width="2" fill="none"/>`
  }
  const dash = V === 'c' ? 'stroke-dasharray="2.500 5"' : ''
  let s = `<circle cx="${x}" cy="${y}" r="${R}" fill="none" stroke="${c}" stroke-width="7" opacity="0.14"/><circle cx="${x}" cy="${y}" r="${R}" fill="none" stroke="color-mix(in srgb, ${c} 45%, #fff)" stroke-width="1.600" ${dash}/>`
  if (V === 'a') {
    s += `<circle cx="${x}" cy="${y}" r="${R + 6}" fill="none" stroke="${c}" stroke-width="1" opacity="0.4"/>`
    for (const a of [45, 135, 225, 315]) { const k = (a * Math.PI) / 180; s += `<path d="M0 -5l4 5l-4 5l-4 -5z" fill="#fff" transform="translate(${x + R * Math.cos(k)} ${y + R * Math.sin(k)}) rotate(${a + 90})"/>` }
  }
  return s
}

// What a click picks. Inside the ring a click is always the selected thing, so nothing tiny has to be hit:
// its children are picked from the menu. Outside it, everything has a disc of at least 44 px across.
function hits() {
  let s = ''
  const want = V === 'c' ? sel.kids.map((k) => O[k]) : Object.values(O).filter((o) => o !== sel)
  for (const o of want) {
    const p = at(o)
    if (p.x < -60 || p.y < -60 || p.x > W + 60 || p.y > H + 60) continue
    if (V !== 'c' && Math.hypot(p.x - F.x, p.y - F.y) < R) continue
    if (V !== 'c' && o.parent && O[o.parent] !== sel && o.kind === 'ship') continue // a docked ship belongs to its station until the station is chosen
    s += `<circle class="hit" data-go="${o.id}" cx="${p.x}" cy="${p.y}" r="${Math.max(o.r * z + 8, 24)}"/>`
  }
  s += `<circle class="hit" data-toggle="1" cx="${F.x}" cy="${F.y}" r="${R}"/>`
  return s
}

// ── A: the ring is the menu. Up is out (the parent), down is in (the children), right is do (the actions). ──
function crumbs(withToggle) {
  const chain = pathOf(sel)
  const ups = chain.slice(0, -1).map((o) => `<a class="step" data-go="${o.id}" title="Up to ${o.name}">${sp(o.id, 18)}<span class="n">${o.name}</span></a><span class="sep">›</span>`).join('')
  const side = sel.parent && O[sel.parent].kids.length > 1
  const tog = withToggle ? `<a class="tog" data-toggle="1" title="${S.menu ? 'Close the menu to zoom' : 'Open the menu'}">${ic(S.menu ? 'lock' : 'menu')}<span>${S.menu ? 'Zoom held' : 'Menu'}</span></a>` : ''
  return `<div class="fr crumb" style="--c:${sel.color}"><i class="edge"></i>${side ? `<a class="sib" data-go="${sibs(sel, -1).id}" title="${sibs(sel, -1).name}">‹</a>` : ''}${ups}<span class="me">${sp(sel.id, 24)}<span><b>${sel.name}</b><span class="cap" style="--c:${sel.mine ? '#ebff99' : '#bdb5d4'}">${sel.cap}</span></span></span>${side ? `<a class="sib" data-go="${sibs(sel, 1).id}" title="${sibs(sel, 1).name}">›</a>` : ''}${tog}</div>`
}
function menuA() {
  put(crumbs(!S.trade), F.x, Math.max(F.y - R - (phone ? 64 : 40), phone ? 100 : 30))
  if (!S.menu || S.trade) { cardCorner(); return }
  const kids = sel.kids.map((k) => O[k])
  const rk = R + 42
  const stepK = Math.asin(Math.min(1, (phone ? 76 : 92) / rk))
  const midK = phone ? 2.0 : Math.PI / 2
  let lines = ''
  kids.forEach((k, i) => {
    const a = midK + (i - (kids.length - 1) / 2) * -stepK
    const x = F.x + rk * Math.cos(a), y = F.y + rk * Math.sin(a)
    lines += `<path d="M${F.x + (R + 2) * Math.cos(a)} ${F.y + (R + 2) * Math.sin(a)}L${F.x + (rk - 24) * Math.cos(a)} ${F.y + (rk - 24) * Math.sin(a)}" stroke="#cdbfff" stroke-width="1.200" opacity="0.7"/><circle cx="${F.x + R * Math.cos(a)}" cy="${F.y + R * Math.sin(a)}" r="3.500" fill="#fff"/>`
    put(`<a class="kid ${k.mine ? 'mine' : ''}" data-go="${k.id}" title="Down to ${k.name}"><span class="med" style="--c:${k.mine ? '#ccff00' : k.color}"><i class="wash"></i>${sp(k.id, 28)}</span>${k.kids.length ? `<b class="count">${k.kids.length}</b>` : ''}<span>${k.name}<small>${kidNote(k)}</small></span></a>`, x, y)
  })
  ov.insertAdjacentHTML('beforeend', lines)
  const acts = actsOf(sel)
  const ra = R + (phone ? 44 : 30)
  const stepA = Math.asin(Math.min(1, (phone ? 76 : 58) / ra))
  const midA = 0
  acts.forEach(([icon, label, main], i) => {
    const a = midA + (i - (acts.length - 1) / 2) * stepA
    const x = F.x + ra * Math.cos(a), y = F.y + ra * Math.sin(a)
    const body = main ? `<span class="main">${ic(icon)}<span>${label}</span><i class="sheen"></i></span>` : `${gem(icon)}`
    put(`<a class="act ${phone ? 'col' : ''}" data-act="${icon}">${body}${main && !phone ? '' : `<span>${label}</span>`}</a>`, x, y)
  })
  cardCorner()
}

// ── the card ──
function cardFace(o, artH, small) {
  const rows = {
    star: [['Class', 'G · yellow'], ['Planets', '9'], ['Ports', '6'], ['Keeper', 'None yet']],
    planet: [['Orbit', o.id === 'earth' ? '3 of 9' : o.id === 'venus' ? '2 of 9' : '4 of 9'], ['Port', o.id === 'earth' ? '<span class="codes">-BBBSBSS</span>' : 'None'], ['Station', o.id === 'earth' ? 'I.S.S.' : 'None'], ['Moons', o.id === 'earth' ? 'The Moon' : 'None']],
    station: [['Trades', '<span class="codes">-BBBSBSS</span>'], ['Also', 'Yards · Armory'], ['Docked', '3 ships']],
    moon: [['Orbits', 'Earth'], ['Works', 'None yet']],
    ship: [['Captain', o.pilot], ['Holds', o.mine ? '5 of 7 used' : '4'], ['At', 'I.S.S., Earth']]
  }[o.kind]
  const owner = o.mine ? '<span class="yours" style="font-weight:700">Yours</span>' : o.kind === 'ship' ? `<span style="color:var(--lav);font-weight:700">${o.pilot}</span>` : o.kind === 'star' ? '' : '<span style="color:var(--lav);font-weight:700">Minerva</span>'
  return {
    banner: `<div class="banner"><span>${o.name}</span>${o.kind === 'planet' ? `<span class="fact" title="Size">${o.id === 'earth' ? 12 : 9}</span>` : ''}<i class="sheen late"></i></div>`,
    art: `<div class="art" ${artH ? `style="height:${artH}px"` : ''}>${sp(o.id, (o.kind === 'ship' ? 70 : o.kind === 'moon' ? 56 : 84) * (small ? 0.5 : 1))}<i class="foil"></i></div>`,
    type: `<div class="typeline"><span class="cap">${o.cap.split(' · ')[0]}${o.kind === 'planet' ? ' · ' + o.cap.split(' · ')[1] : ''}</span>${owner}</div>`,
    well: `<div class="well"><dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>`,
    foot: `<div class="foot"><span>SOL${o.kind === 'star' ? '' : ' · ' + (o.kind === 'ship' ? 'SHIP' : '3 / 9')}</span><span>ORBITER 8</span></div>`,
    badge: o.mine ? '<b class="badge">★</b>' : ''
  }
}
const cardColor = (o) => (o.mine ? '#b9a0ff' : o.kind === 'station' || o.kind === 'moon' ? O.earth.color : o.kind === 'ship' ? '#b9a0ff' : o.kind === 'star' ? '#e8d48a' : o.color)
function cardCorner() {
  const c = cardFace(sel, 0, phone)
  if (phone) {
    const first = c.well.match(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/)
    corners.insertAdjacentHTML('beforeend', `<div class="fr pcard lying" id="card" style="--c:${cardColor(sel)}">${c.art}<div class="facts">${c.banner}<div class="line"><span class="cap">${sel.cap}</span><span>${first[1]} <b style="color:#fff">${first[2]}</b></span></div></div>${c.badge}</div>`)
    return
  }
  corners.insertAdjacentHTML('beforeend', `<div class="fr pcard br ${V === 'c' ? 'tuck' + (S.card ? ' open' : '') : ''}" id="card" style="--c:${cardColor(sel)}"><i class="edge"></i><i class="jewel"></i><i class="edge b"></i>${c.badge}${c.banner}${c.art}${c.type}${c.well}${c.foot}</div>`)
}
const actRow = (o) => `<div class="arow">${actsOf(o).map(([icon, label, main]) => (main ? `<a class="main" data-act="${icon}">${ic(icon)}<span>${label}</span><i class="sheen"></i></a>` : `<a class="wellb" data-act="${icon}">${gem(icon)}${label}</a>`)).join('')}</div>`

// ── B: beside it. The card sits by the thing, on one side; its family comes out of the card's near edge ──
function menuB() {
  const c = cardFace(sel, phone ? 0 : 96, false)
  if (!S.menu) {
    put(`<a class="fr nplate" data-toggle="1" style="--c:${sel.color}">${sp(sel.id, 26)}<b style="font-weight:500">${sel.name}</b><span style="color:var(--text3);font-size:11px">open its card</span></a>`, F.x + R + 26, F.y)
    return
  }
  const fam = [sel.parent && O[sel.parent], sel, ...sel.kids.map((k) => O[k])].filter(Boolean)
  const pills = fam.map((o) => {
    const cls = o === sel ? 'on' : o.id === sel.parent ? 'up' : ''
    return `<a class="fpill ${cls} ${o.mine ? 'mine' : ''}" ${o === sel ? '' : `data-go="${o.id}"`} style="--c:${o.color}">${sp(o.id, o.id === sel.parent ? 16 : 20)}<span class="n">${o.name}</span><span class="k">${o.id === sel.parent ? '▲' : o === sel ? '' : kidNote(o)}</span></a>`
  }).join('')
  if (phone) {
    const e = el(`<div class="clu flat" style="left:8px;right:8px;bottom:72px"><div class="fam">${pills}</div><div class="fr pcard" style="--c:${cardColor(sel)};--k:26px;padding:9px 10px 10px"><i class="edge"></i>${c.badge}${c.banner}<div class="lie">${c.art}${c.well}</div>${actRow(sel)}</div></div>`)
    e.classList.add('pop'); mEl.appendChild(e); return
  }
  const x0 = F.x + R + 196
  const e = el(`<div class="clu" id="clu"><div class="fam">${pills}</div><div class="fr pcard" style="--c:${cardColor(sel)};padding-bottom:12px;width:276px"><i class="edge"></i><i class="jewel"></i>${c.badge}${c.banner}${c.art}${c.type}${c.well}${S.trade ? '' : actRow(sel)}</div><a class="med down" data-toggle="1" title="Put the card down">${ic('down')}</a></div>`)
  e.style.left = x0 + 'px'
  mEl.appendChild(e)
  e.style.top = Math.max(86, F.y - e.offsetHeight / 2) + 'px'
  e.classList.add('pop')
  // the leader, from the ring to the chosen pill
  const on = e.querySelector('.fpill.on').getBoundingClientRect()
  const py = on.top + on.height / 2
  ov.insertAdjacentHTML('beforeend', `<path d="M${F.x + R + 9} ${F.y}h10L${on.left - 16} ${py}H${on.left - 3}" fill="none" stroke="#cdbfff" stroke-width="1.300" stroke-dasharray="2 4"/>`)
}

// ── C: stops. Zoom is the way in and out: each thing has a framing where its children are big and apart. ──
function menuC() {
  const chain = pathOf(sel)
  const hex = '<svg class="hex ic" viewBox="0 0 24 24"><path d="M12 3l7.800 4.500v9L12 21l-7.800-4.500v-9z"/></svg>'
  const stops = chain.map((o) => `<span class="sep">›</span><a class="stop ${o === sel ? 'on' : ''}" ${o === sel ? '' : `data-go="${o.id}"`} style="--c:${o.color}">${sp(o.id, 20)}<span class="n">${o.name}</span></a>`).join('')
  const next = sel.kids.length ? `<span class="sep">›</span><span class="stop next">pick one of ${sel.kids.length}</span>` : ''
  const d = el(`<div class="fr depth"><i class="edge b"></i><a class="stop" title="The galaxy map">${hex}<span class="n">Galaxy</span></a>${stops}${next}</div>`)
  mEl.appendChild(d)
  if (S.trade) { cardCorner(); return }
  put(`<div class="nlabel"><b>${sel.name}</b><span class="cap" style="--c:${sel.mine ? '#ebff99' : '#bdb5d4'}">${sel.cap}</span></div>`, F.x, F.y - R - (phone ? 16 : 8))
  for (const id of sel.kids) {
    const k = O[id], p = at(k)
    const hr = Math.max(k.r * z + 8, 24)
    let dx = p.x - F.x, dy = p.y - F.y
    const len = Math.hypot(dx, dy) || 1
    dx /= len; dy /= len
    const left = dx < -0.25
    let ax = p.x + (left ? -1 : 1) * (Math.abs(dx) * hr + 10) * (Math.abs(dx) < 0.3 ? 0.2 : 1) + (Math.abs(dx) < 0.3 ? (left ? -hr - 6 : hr + 6) : 0)
    let ay = p.y + dy * hr * 0.55
    let cls = left ? 'l' : ''
    if (phone) { cls = dy < 0.3 ? 'up' : 'dn'; ax = Math.min(W - 92, Math.max(92, p.x)); ay = p.y + (dy < 0.3 ? -hr - 5 : hr + 5) } // a phone has no room beside: over or under
    ov.insertAdjacentHTML('beforeend', `<circle cx="${p.x}" cy="${p.y}" r="${hr}" fill="none" stroke="${k.mine ? '#ccff00' : '#cdbfff'}" stroke-width="1.200" stroke-dasharray="2 4" opacity="0.85"/>`)
    put(`<a class="tag ${cls} ${k.mine ? 'mine' : ''}" data-go="${k.id}">${sp(k.id, 22)}<span>${k.name} <small>${kidNote(k)}</small></span><span class="in">›</span></a>`, ax, ay)
  }
  const side = sel.parent && O[sel.parent].kids.length > 1
  const acts = actsOf(sel).map(([icon, label, main]) => (main ? `<a class="main" data-act="${icon}" style="height:44px;padding:0 18px 0 13px;font-size:15.500px;border-radius:22px;gap:8px">${ic(icon, 'style="width:20px;height:20px"')}<span>${label}</span><i class="sheen"></i></a>` : `<a class="wellb" data-act="${icon}">${gem(icon)}${label}</a>`)).join('')
  put(`<div class="fr tray" style="--c:${sel.color}"><i class="edge"></i>${side ? `<a class="sibs" data-go="${sibs(sel, -1).id}" title="${sibs(sel, -1).name}">‹</a>` : ''}${acts}${side ? `<a class="sibs" data-go="${sibs(sel, 1).id}" title="${sibs(sel, 1).name}">›</a>` : ''}</div>`, F.x, Math.min(F.y + R + 22, H - (phone ? 150 : 150)))
  cardCorner()
}

// ── corners ──
const MINIMAP = `<svg viewBox="-90 -90 180 180"><g fill="none" stroke="#6d5fa8" stroke-width="0.700"><circle r="14"/><circle r="25"/><circle r="36"/><circle r="48"/><circle r="61"/><circle r="74"/><circle r="86"/></g>
  <circle r="6" fill="#fff1c4"/><circle r="11" fill="#fff1c4" opacity="0.25"/><circle cx="14" r="2.200" fill="#cdbfff"/><circle cx="-18" cy="18" r="2.600" fill="#e5823e"/>
  <rect x="14" y="14" width="34" height="22" rx="5" fill="#b9a0ff" opacity="0.14" stroke="#e2d8ff" stroke-width="1"/>
  <circle cx="25" cy="25" r="3.200" fill="#3d9bff"/><circle cx="33" cy="22" r="4.500" fill="none" stroke="#fff" stroke-width="1.200"/><circle cx="33" cy="22" r="2" fill="#ccff00"/>
  <circle cx="-40" cy="-27" r="2.600" fill="#a5583c"/><circle r="61" fill="none" stroke="#cdbb9c" stroke-width="2.500" stroke-dasharray="1 4" opacity="0.6"/><circle cx="-54" cy="50" r="3.200" fill="#e58fb5"/><circle cx="72" cy="-46" r="3.200" fill="#e58fb5"/><circle cx="-10" cy="-47" r="2.400" fill="#9adfff"/></svg>`
const HEXES = '<svg viewBox="-50 -48 100 96" style="width:76%;height:76%"><g fill="#7b4fe688" stroke="#e2d8ff" stroke-width="5" stroke-linejoin="round"><path d="M0 -22 L19 -11 L19 11 L0 22 L-19 11 L-19 -11 Z" transform="translate(0 -19)"/><path d="M0 -22 L19 -11 L19 11 L0 22 L-19 11 L-19 -11 Z" transform="translate(-20.500 16.500)"/><path d="M0 -22 L19 -11 L19 11 L0 22 L-19 11 L-19 -11 Z" transform="translate(20.500 16.500)"/></g><circle cx="-20.500" cy="16.500" r="6" fill="#ccff00"/></svg>'
function renderCorners() {
  const keepCard = corners.querySelector('#card')
  corners.innerHTML = ''
  const plate = `<div class="fr plate" data-go="hauler" title="Your ship"><i class="edge b"></i><i class="jewel b"></i>
    <span class="med" style="--c:#8b5cf6"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="7" r="3.200" fill="#fff"/><path d="M6 21v-6a6 6 0 0 1 12 0v6z" fill="#fff"/></svg></span>
    <span class="who"><b>Trader1</b><small>Hauler</small></span>
    <span class="cell"><svg class="gem" viewBox="0 0 24 24"><path d="M12 2 20 8 12 22 4 8z" fill="#ebff99"/><path d="M12 2 20 8H4z" fill="#fff" opacity="0.85"/><path d="M12 22 8 8h8z" fill="#ccff00" opacity="0.9"/></svg><span><b class="lit" style="--c:#ccff00">545¢</b><span class="cap" style="--c:#bdb5d4">Credits</span></span></span>
    <span class="cell"><span><b>5<small style="font-size:11px;color:var(--text2)"> / 7</small></b><span class="pips"><i style="background:#a9b3c1;box-shadow:none"></i><i style="background:#a9b3c1;box-shadow:none"></i><i style="background:#a9b3c1;box-shadow:none"></i><i style="background:#6f8cff;box-shadow:none"></i><i style="background:#6f8cff;box-shadow:none"></i><i class="e"></i><i class="e"></i></span></span></span></div>`
  const says = S.trade ? ['Trading at the I.S.S.', 'Your turn at berth 1.'] : ['Docked at the I.S.S.', 'Port, yards and armory are open.']
  const minerva = V === 'c'
    ? `<div class="fr emit"><i class="lens"></i><img src="${MINERVA}" alt=""><span><b>${says[0]}</b> ${says[1]}</span></div>`
    : `<div class="fr minerva2"><img src="${MINERVA}" alt=""><span><b>${says[0]}</b></span></div>`
  const tools = [['help', 'Help', '#7fd4ff', 2], ['sieges', 'Sieges', '#ff8a5c'], ['ranks', 'Ranks', '#ffc94d'], ['chat', 'Chat', '#4fe0d0'], ['settings', 'Settings', '#a59fb3']]
  const pos = V === 'b' ? 'bl' : 'tr'
  const fold = `<div class="fold ${pos} ${S.tools ? 'open' : ''}"><a title="Everyone else, and the game">${gem('more')}<i class="more-dot"></i>More</a><div class="fan">${tools.map(([n, l, c, count], i) => `<a style="--i:${i}">${gem(n, c)}${count ? `<b class="count">${count}</b>` : ''}${l}</a>`).join('')}</div></div>`
  const mpos = V === 'b' ? 'tr' : 'bl'
  const held = V === 'a' && S.menu
  const rail = V === 'c' ? '' : `<span class="rail ${held ? 'held' : ''}" title="${held ? 'Close the menu to zoom' : 'Zoom'}"><span>+</span><i></i><span>−</span></span>`
  const map = `<div class="fr mm ${mpos} ${S.map ? 'open' : ''}"><div class="map">${MINIMAP}</div><span class="sys">Sol</span>${rail}
    <div class="outs"><a style="--i:0" title="The galaxy map"><span class="med">${HEXES}</span>Galaxy</a><a style="--i:1" data-go="sol"><span class="med" style="--c:#fff1c4">${sp('sol', 15)}</span>Sol</a><a style="--i:2" data-go="hauler"><span class="med" style="--c:#ccff00"><img src="${SHIP}" alt="" style="object-fit:contain"></span>My ship</a></div></div>`
  if (phone) {
    const tabs = [['ship', 'My ship', '#ebff99'], ['list', 'Objects'], ['map', 'Map'], ['chat', 'Chat'], ['more', 'More']]
    corners.innerHTML = plate + map + `<div class="dock2">${tabs.map(([n, l, c]) => `<a>${gem(n, c)}${l}</a>`).join('')}</div>`
  } else corners.innerHTML = plate + minerva + fold + map
  if (keepCard) corners.appendChild(keepCard)
}

// ── the hologram: the trade menu, projected ──
const GOODS = [
  ['ICE', 'Water ice', '#7fddf0', null], ['MET', 'Metals', '#a9b3c1', 'B', 119, 3, -3], ['RAR', 'Rare elements', '#d9e1ec', 'B', 259, 0, 0], ['HE3', 'Helium-3', '#6f8cff', 'B', 197, 2, 0],
  ['ORG', 'Organics', '#74cf84', 'S', 56, 0, 0], ['SIL', 'Silicon', '#7a90a6', 'B', 88, 0, 0], ['EQP', 'Equipment', '#e08a4f', 'S', 190, 0, 2], ['ELC', 'Electronics', '#3cc7a8', 'S', 247, 0, 0]
]
function trade() {
  const rows = GOODS.map(([code, name, g, side, price, have, move]) => {
    if (!side) return `<div class="hrow off" style="--g:${g}"><i class="gm"></i><span class="code">${code}</span><span class="nm2">${name}</span><span class="deal">Not traded</span><span class="sl"><i></i></span><span class="ab"></span><span class="cr"></span></div>`
    const wants = side === 'B' && have > 0
    const fill = move < 0 ? `<u style="left:${50 + move * 12}%;width:${-move * 12}%"></u><i style="left:${50 + move * 12}%"></i>` : move > 0 ? `<u style="left:50%;width:${move * 12}%"></u><i style="left:${50 + move * 12}%"></i>` : '<i></i>'
    const credit = move ? (move < 0 ? `+${-move * price}¢` : `−${move * price}¢`) : ''
    return `<div class="hrow ${move ? 'on' : ''}" style="--g:${g}"><i class="gm"></i><span class="code">${code}</span><span class="nm2">${name}</span><span class="deal ${wants ? 'wants' : ''}">${side === 'B' ? 'Buys' : 'Sells'} · <b>${price}¢</b></span><span class="sl">${fill}</span><span class="ab">${have}${move ? ' → ' + (have + move) : ''} aboard</span><span class="cr ${move < 0 ? 'gain' : ''}">${credit}</span></div>`
  }).join('')
  const lock = V === 'c' ? '' : `<span class="lock">${ic('lock')}<span>View held while you trade</span></span>`
  const html = `<div class="holo" id="holo">
    <div class="head"><span class="med" style="width:46px;height:46px">${STATION_SVG('#2a2060')}</span><span><span class="nm">I.S.S.</span><small>Port of Trade · <span class="codes" style="color:var(--text);font-weight:700">-BBBSBSS</span></small></span>${lock}<a class="med x" data-close="1" title="Close">${ic('close')}</a></div>
    <div class="pair"><div class="fr tile" style="--c:#ccff00"><span class="words"><span class="cap">Your credits</span><b>545¢ <small style="color:var(--text2);font-size:12px;font-weight:400">→ 522¢</small></b></span></div><div class="fr tile"><span class="words"><span class="cap">Holds</span><b>5 of 7 <small style="color:var(--text2);font-size:12px;font-weight:400">→ 4 of 7</small></b></span></div></div>
    <div class="hrows"><div class="hrow ends"><i></i><i></i><i></i><i></i><span class="sl2"><span>◂ port</span><span>ship ▸</span></span><i></i><i></i></div>${rows}</div>
    <div class="foot2"><a class="main">${ic('trade', 'style="width:22px;height:22px"')}<span>Make Trade</span><i class="sheen"></i></a><p>Sell <b>3 Metals</b>, buy <b>2 Equipment</b>. <b>−23¢</b> in all.</p></div>
  </div>`
  const e = el(html)
  let box, from
  if (phone) box = { l: 8, t: 196, w: W - 16 }
  else if (V === 'a') { const l = F.x + R + 84; box = { l, t: 0, w: Math.min(660, W - 16 - 252 - 26 - l) } }
  else if (V === 'b') { const c = document.getElementById('clu').getBoundingClientRect(); box = { l: c.right + 44, t: 0, w: Math.min(680, W - 20 - c.right - 44) } }
  else { const w = Math.min(720, W - 40); box = { l: (W - w) / 2, t: 0, w } }
  e.style.left = box.l + 'px'; e.style.width = box.w + 'px'
  mEl.appendChild(e)
  const h = e.offsetHeight
  const t = phone ? box.t : V === 'c' ? Math.max(76, (H - 70 - h) / 2 + 20) : Math.max(84, (H - h) / 2)
  e.style.top = t + 'px'
  if (phone) return // as the title prototype does on a small screen: no beams
  // where the light comes from: the station itself (A), the card it was opened from (B), Minerva's projector (C)
  if (V === 'a') from = { x: F.x + R * 0.5, y: F.y }
  if (V === 'b') { const c = document.getElementById('clu').getBoundingClientRect(); from = { x: c.right - 6, y: c.top + c.height / 2 } }
  if (V === 'c') from = { x: W / 2, y: H - 62 }
  const cs = [[box.l, t], [box.l + box.w, t], [box.l, t + h], [box.l + box.w, t + h]]
  e.style.setProperty('--ox', ((from.x - box.l) / box.w) * 100 + '%')
  e.style.setProperty('--oy', ((from.y - t) / h) * 100 + '%')
  const far = cs.reduce((a, c) => (Math.hypot(c[0] - from.x, c[1] - from.y) > Math.hypot(a[0] - from.x, a[1] - from.y) ? c : a))
  const g = ov.querySelector('#bm')
  g.setAttribute('x1', from.x); g.setAttribute('y1', from.y); g.setAttribute('x2', far[0]); g.setAttribute('y2', far[1])
  const cone = V === 'c' ? [cs[2], cs[3]] : [cs[0], cs[2]]
  ov.insertAdjacentHTML('beforeend', `<path class="cone" d="M${from.x} ${from.y}L${cone[0][0]} ${cone[0][1]}L${cone[1][0]} ${cone[1][1]}Z" fill="#cdbfff"/><path class="beam" stroke="url(#bm)" d="${cs.map(([x, y]) => `M${from.x} ${from.y}L${x} ${y}`).join('')}"/><circle cx="${from.x}" cy="${from.y}" r="3.500" fill="#fff"/><circle cx="${from.x}" cy="${from.y}" r="9" fill="#cdbfff" opacity="0.35"/>`)
}

// ── clicking about ──
function go(id) { S.sel = id; S.trade = false; if (V !== 'b') S.menu = true; S.zmul = 1; render() }
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-go],[data-act],[data-toggle],[data-close]')
  if (!t) return
  if (t.dataset.go) go(t.dataset.go)
  else if (t.dataset.close) { S.trade = false; render() }
  else if (t.dataset.toggle) { if (V !== 'c') { S.menu = !S.menu; S.trade = false; render() } }
  else if (t.dataset.act === 'trade') { S.trade = true; S.menu = true; render() }
})
addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { if (S.trade) S.trade = false; else if (sel.parent) S.sel = sel.parent; render() } })
addEventListener('wheel', (ev) => {
  if (S.trade) return
  if (V === 'c') { if (ev.deltaY > 0 && sel.parent) go(sel.parent); return } // out is a step up; in needs a choice
  if (V === 'a' && S.menu) { const t = document.querySelector('.crumb .tog'); if (t) { t.classList.remove('nudge'); void t.offsetWidth; t.classList.add('nudge') } return }
  S.zmul = Math.min(3, Math.max(0.3, S.zmul * (ev.deltaY < 0 ? 1.12 : 0.89)))
  document.getElementById('w').style.transition = 'none'
  render()
}, { passive: true })
addEventListener('resize', render)
buildWorld()
render()
