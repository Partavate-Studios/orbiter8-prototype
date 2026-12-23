// Unit 7-2216, its balcony and the hallway outside its door. Metres, y up.
//
// The room is 4.2 wide (x) by 3.2 deep (z), 2.5 high. Everything you use is on the back wall (z = 0) or
// the outside wall (x = 0), so no turn between them is far: from the left, the mattress under the high
// window, the TV, the light switch, Minerva's terminal on its desk. The sliding glass to the balcony is
// on the outside wall, nearer the door. The door is in the wall behind you (z = 3.2), opposite the
// terminal, so from the hallway the open door frames her screen: the only light in the dark room.
// The hallway runs along +x from a dead end beside the unit.
import * as THREE from 'three'
import { builders, canvasTexture, glow, std, textureOf, stream } from './kit.js'
import { cardFace, grime, paper, plate, rainGlass, readerFace } from './screens.js'

export const ROOM = { W: 4.2, D: 3.2, H: 2.5 }
const { W, D, H } = ROOM
export const GLASS = { z0: 1.55, mid: 2.2, z1: 2.85, top: 2.25 }
export const WINDOW = { z0: 0.3, z1: 1.2, y0: 1.15, y1: 2.0 }
export const DOOR = { x0: 3.0, x1: 3.9, top: 2.05 }
export const BALCONY = { x0: -1.5, z0: 1.2, z1: 3.05 }
export const HALL = { z1: 4.95, x0: 0.3, x1: 20, h: 2.4 }

/**
 * Builds the unit into a group.
 * @returns everything the scene moves or lights afterwards
 */
export function buildRoom({ tvTexture, consoleTexture }) {
  const root = new THREE.Group()
  const { add, block } = builders(root)
  const rnd = stream(2216)
  const things = {}
  /** Registers a usable thing: what the pointer hits, and what lights up. */
  const thing = (key, outline, hit = outline) =>
    (things[key] = { key, outline: [].concat(outline), hit: [].concat(hit) })
  const unseen = new THREE.MeshBasicMaterial({ visible: false })
  const proxy = (x, y, z, w, h, d) => block(x, y, z, w, h, d, unseen, { cast: false, receive: false })

  const dirt = textureOf(grime(), { repeat: true })
  const wall = std('#2a2340', { map: dirt })
  const wallDark = std('#1d182c', { map: dirt })
  const floor = std('#17131f', { roughness: 0.55, map: dirt })
  const frame = std('#3a3352', { roughness: 0.5, metalness: 0.3 })
  const dark = std('#0f0c18', { roughness: 0.5 })
  const plastic = std('#16131f', { roughness: 0.45 })
  const cloth = std('#2e2746', { roughness: 1 })

  // ---- the shell ----
  block(0, -0.05, 0, W, 0.05, D, floor)
  block(-0.1, H, -0.1, W + 0.2, 0.08, D + 0.2, wallDark)
  block(0, 0, -0.1, W, H, 0.1, wall) // the back wall
  block(W, 0, -0.1, 0.1, H, D + 0.2, wall) // the right wall
  // the outside wall, round the high window and the sliding glass
  for (const [z, d, y, h] of [
    [-0.1, WINDOW.z0 + 0.1, 0, H],
    [WINDOW.z0, WINDOW.z1 - WINDOW.z0, 0, WINDOW.y0],
    [WINDOW.z0, WINDOW.z1 - WINDOW.z0, WINDOW.y1, H - WINDOW.y1],
    [WINDOW.z1, GLASS.z0 - WINDOW.z1, 0, H],
    [GLASS.z0, GLASS.z1 - GLASS.z0, GLASS.top, H - GLASS.top],
    [GLASS.z1, D + 0.1 - GLASS.z1, 0, H]
  ])
    block(-0.1, y, z, 0.1, h, d, wall)
  // the wall the door is in; it carries on down the hallway
  block(-0.1, 0, D, DOOR.x0 + 0.1, H, 0.1, wall)
  block(DOOR.x1, 0, D, HALL.x1 - DOOR.x1, H, 0.1, wall)
  block(DOOR.x0, DOOR.top, D, DOOR.x1 - DOOR.x0, H - DOOR.top, 0.1, wall)
  // skirting, and pipes along the top of the back wall
  block(0, 0, 0, W, 0.07, 0.015, dark, { cast: false })
  block(W - 0.015, 0, 0, 0.015, 0.07, D, dark, { cast: false })
  for (const [y, z, r] of [
    [2.36, 0.07, 0.035],
    [2.27, 0.05, 0.02]
  ])
    add(new THREE.CylinderGeometry(r, r, W, 10), frame, W / 2, y, z, { rz: Math.PI / 2 })
  block(W - 0.012, 2.05, 2.2, 0.012, 0.22, 0.42, dark, { cast: false }) // a vent

  // ---- the door (it slides into the wall toward the outside corner), its lock light, the notice on it ----
  const door = new THREE.Group()
  door.position.set((DOOR.x0 + DOOR.x1) / 2, DOOR.top / 2, D + 0.05)
  root.add(door)
  const slab = add(
    new THREE.BoxGeometry(DOOR.x1 - DOOR.x0, DOOR.top, 0.045),
    std('#2a2538', { roughness: 0.75, metalness: 0.1 }),
    0,
    0,
    0,
    { parent: door }
  )
  for (const y of [-0.55, 0.25])
    add(new THREE.BoxGeometry(0.7, 0.6, 0.05), std('#221d30', { roughness: 0.7, metalness: 0.1 }), 0, y, 0, {
      parent: door,
      cast: false
    })
  const notice = add(
    new THREE.PlaneGeometry(0.21, 0.28),
    std('#ffffff', { map: textureOf(paper('notice')), roughness: 1 }),
    0.05,
    0.42,
    -0.027,
    { parent: door, cast: false, ry: Math.PI, rz: 0.04 }
  )
  notice.receiveShadow = false
  const doorFrame = [
    block(DOOR.x0 - 0.05, 0, D - 0.012, 0.05, DOOR.top + 0.05, 0.124, frame),
    block(DOOR.x1, 0, D - 0.012, 0.05, DOOR.top + 0.05, 0.124, frame),
    block(DOOR.x0, DOOR.top, D - 0.012, DOOR.x1 - DOOR.x0, 0.05, 0.124, frame)
  ]
  const lockLight = glow('#3ddc84')
  block(4.0, 1.28, D - 0.02, 0.05, 0.08, 0.02, dark, { cast: false })
  block(4.015, 1.325, D - 0.024, 0.02, 0.02, 0.006, lockLight, { cast: false, receive: false })
  // the card slot under it, as in a hotel: your ID card in it keeps the power on (Koda)
  // (a soft glow of its own, so you find it in the dark, Koda)
  const slotPanel = block(
    3.975,
    1.02,
    D - 0.04,
    0.1,
    0.16,
    0.04,
    std('#4a4270', { roughness: 0.5, metalness: 0.3, emissive: '#3b2f78', emissiveIntensity: 0.9 })
  )
  const slotGlow = glow('#c9b6ff')
  block(3.99, 1.16, D - 0.042, 0.07, 0.008, 0.004, slotGlow, { cast: false, receive: false })
  const slotLight = new THREE.PointLight('#b9a0ff', 0.25, 0.9, 2)
  slotLight.position.set(4.025, 1.12, D - 0.15)
  root.add(slotLight)
  const slotCard = block(3.997, 1.14, D - 0.032, 0.056, 0.085, 0.004, std('#cfc8ea', { roughness: 0.6 }), { cast: false })
  slotCard.visible = false
  thing('slot', slotPanel, [slotPanel, proxy(3.92, 0.95, D - 0.12, 0.21, 0.32, 0.12)])
  thing('door', doorFrame, [slab, proxy(DOOR.x0, 0, D, DOOR.x1 - DOOR.x0, DOOR.top, 0.1)])

  // ---- the high window, its broken blind, and the sliding glass ----
  const pane = new THREE.MeshStandardMaterial({
    color: '#7d72c8',
    transparent: true,
    opacity: 0.1,
    roughness: 0.05,
    metalness: 0.3,
    depthWrite: false,
    side: THREE.DoubleSide
  })
  const beadsMap = textureOf(rainGlass(), { repeat: true })
  beadsMap.repeat.set(2, 3)
  const beads = new THREE.MeshBasicMaterial({
    map: beadsMap,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    side: THREE.DoubleSide,
    color: '#b9b0e8'
  })
  /** A glazed frame in the outside wall, from z0 to z1 and y0 to y1, at depth x. */
  function glazing(z0, z1, y0, y1, x, parent) {
    const group = new THREE.Group()
    group.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2)
    parent.add(group)
    const w = z1 - z0,
      h = y1 - y0,
      bar = 0.035
    const options = { parent: group, cast: false, receive: false }
    add(new THREE.PlaneGeometry(w, h), pane, 0, 0, 0, { ...options, ry: Math.PI / 2 })
    add(new THREE.PlaneGeometry(w, h), beads, -0.004, 0, 0, { ...options, ry: Math.PI / 2 })
    const bars = [
      add(new THREE.BoxGeometry(0.03, bar, w), frame, 0, h / 2 - bar / 2, 0, { parent: group }),
      add(new THREE.BoxGeometry(0.03, bar, w), frame, 0, -h / 2 + bar / 2, 0, { parent: group }),
      add(new THREE.BoxGeometry(0.03, h, bar), frame, 0, 0, w / 2 - bar / 2, { parent: group }),
      add(new THREE.BoxGeometry(0.03, h, bar), frame, 0, 0, -w / 2 + bar / 2, { parent: group })
    ]
    const hit = add(new THREE.BoxGeometry(0.03, h, w), unseen, 0, 0, 0, options)
    return { group, bars, hit }
  }
  const windowGlass = glazing(WINDOW.z0, WINDOW.z1, WINDOW.y0, WINDOW.y1, -0.05, root)
  thing('window', windowGlass.bars, windowGlass.hit)
  // (the blind: a few slats left, two hanging crooked; the signs outside throw their stripes on the wall)
  for (let i = 0; i < 9; i++) {
    if (i === 3 || i === 6) continue
    const slat = block(
      -0.035,
      WINDOW.y1 - 0.06 - i * 0.07,
      WINDOW.z0 + 0.02,
      0.006,
      0.045,
      WINDOW.z1 - WINDOW.z0 - 0.04,
      cloth
    )
    if (i === 4) slat.rotation.x = 0.09
    if (i === 7) {
      slat.rotation.x = -0.14
      slat.position.y -= 0.03
    }
  }
  const fixedGlass = glazing(GLASS.z0, GLASS.mid, 0, GLASS.top, -0.07, root)
  const slider = glazing(GLASS.mid - 0.03, GLASS.z1, 0, GLASS.top, -0.035, root)
  const sliderHome = slider.group.position.z
  // (what "out to the balcony" and "back inside" light up: the whole glass, from either side)
  const glassHit = proxy(-0.09, 0, GLASS.z0, 0.07, GLASS.top, GLASS.z1 - GLASS.z0)
  thing('glass', [...fixedGlass.bars, ...slider.bars], glassHit)
  thing('inside', [...fixedGlass.bars, ...slider.bars], glassHit)

  // ---- the mattress, the pillow, the vape lying on it ----
  const mattress = block(0.15, 0, 0.12, 0.95, 0.2, 1.83, std('#2a2440', { roughness: 1 }))
  const blanket = block(0.15, 0.2, 0.8, 0.95, 0.05, 1.15, std('#3a3155', { roughness: 1 }))
  block(0.2, 0.25, 1.35, 0.6, 0.035, 0.5, std('#3f3660', { roughness: 1 })).rotation.y = 0.12
  const pillow = add(new THREE.SphereGeometry(0.5, 24, 14), std('#4a416a', { roughness: 1 }), 0.62, 0.25, 0.38)
  pillow.scale.set(0.76, 0.13, 0.4)
  thing('pillow', pillow)
  const vape = new THREE.Group()
  vape.position.set(0.86, 0.268, 1.2)
  vape.rotation.set(0, 0.6, Math.PI / 2)
  root.add(vape)
  const vapeBody = add(
    new THREE.CapsuleGeometry(0.012, 0.1, 4, 12),
    std('#8f86b8', { roughness: 0.35, metalness: 0.6 }),
    0,
    0,
    0,
    { parent: vape }
  )
  add(new THREE.SphereGeometry(0.008, 8, 6), glow('#e6dcf5'), 0, -0.065, 0, { parent: vape, cast: false })
  thing('bed', [blanket, vapeBody], [mattress, blanket])

  // ---- the TV on its stand, a cushion to sit on, the poster over it ----
  block(1.35, 0, 0.1, 0.9, 0.42, 0.4, plastic)
  block(1.42, 0.08, 0.5, 0.76, 0.3, 0.004, dark, { cast: false })
  const tv = block(1.3, 0.48, 0.17, 1.0, 0.64, 0.05, std('#0c0a12', { roughness: 0.35 }))
  block(1.74, 0.42, 0.16, 0.12, 0.06, 0.07, dark)
  const tvScreen = add(new THREE.PlaneGeometry(0.93, 0.57), glow('#000000', { map: tvTexture }), 1.8, 0.8, 0.2215, {
    cast: false,
    receive: false
  })
  thing('tv', tv)
  add(new THREE.CylinderGeometry(0.27, 0.29, 0.1, 24), cloth, 1.8, 0.05, 1.42)
  add(
    new THREE.PlaneGeometry(0.5, 0.66),
    std('#b9b0cf', { map: textureOf(paper('poster')), roughness: 1 }),
    1.8,
    1.72,
    0.004,
    { cast: false, rz: -0.02 }
  )
  block(2.32, 0, 0.12, 0.2, 0.2, 0.26, std('#2a2540'))

  // ---- the light switch, between the TV and the desk ----
  const switchPlate = block(2.39, 1.25, 0, 0.075, 0.115, 0.012, std('#bdb5d4', { roughness: 0.6 }))
  const rocker = block(2.412, 1.285, 0.012, 0.03, 0.045, 0.008, std('#e6dcf5', { roughness: 0.5 }), { cast: false })
  thing('switch', switchPlate, proxy(2.33, 1.18, 0, 0.2, 0.26, 0.03))

  // ---- the desk and Minerva's terminal ----
  const deskTop = std('#1c1826', { roughness: 0.5 })
  block(2.6, 0.72, 0.03, 1.0, 0.04, 0.58, deskTop)
  for (const [x, z] of [
    [2.62, 0.05],
    [3.55, 0.05],
    [2.62, 0.55],
    [3.55, 0.55]
  ])
    block(x, 0, z, 0.035, 0.72, 0.035, dark)
  const terminal = block(2.77, 0.8, 0.12, 0.66, 0.46, 0.07, std('#0e0c15', { roughness: 0.4 }))
  block(2.87, 0.76, 0.1, 0.46, 0.05, 0.16, plastic)
  block(3.05, 0.79, 0.07, 0.1, 0.2, 0.06, plastic)
  const consoleScreen = add(
    new THREE.PlaneGeometry(0.58, 0.385),
    glow('#ffffff', { map: consoleTexture }),
    3.1,
    1.03,
    0.1915,
    { cast: false, receive: false }
  )
  block(2.86, 0.76, 0.36, 0.42, 0.016, 0.14, plastic) // the keyboard
  for (let i = 0; i < 3; i++) block(2.875, 0.776, 0.372 + i * 0.042, 0.39, 0.005, 0.03, std('#2a2540'), { cast: false })
  thing('console', terminal, [terminal, proxy(2.75, 0.74, 0.1, 0.7, 0.54, 0.42)])
  // (a noodle cup with its sticks, a mug)
  add(new THREE.CylinderGeometry(0.045, 0.035, 0.09, 16), std('#c9b98a', { roughness: 0.9 }), 2.72, 0.805, 0.42)
  for (const lean of [0.35, 0.5])
    add(new THREE.CylinderGeometry(0.003, 0.003, 0.2, 5), std('#8d7a5a'), 2.74, 0.88, 0.42, { rz: -lean, cast: false })
  add(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 14), std('#3f3660'), 3.42, 0.8, 0.44)
  // the shelf above it: the radio, a few things
  block(2.7, 1.58, 0, 0.95, 0.025, 0.2, deskTop)
  block(2.76, 1.605, 0.04, 0.24, 0.13, 0.1, std('#2c2638', { roughness: 0.6 }))
  const radioDial = glow('#ffb46a')
  block(2.79, 1.69, 0.141, 0.1, 0.02, 0.002, radioDial, { cast: false, receive: false })
  for (const [x, w, h, color] of [
    [3.1, 0.035, 0.2, '#3d3466'],
    [3.14, 0.045, 0.23, '#2f3f5a'],
    [3.19, 0.03, 0.18, '#4a3550'],
    [3.3, 0.16, 0.07, '#2a2540']
  ])
    block(x, 1.605, 0.03, w, h, 0.13, std(color))
  // the desk lamp
  const lampOn = glow('#1a1410')
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.015, 16), dark, 3.5, 0.768, 0.18)
  add(new THREE.CylinderGeometry(0.007, 0.007, 0.3, 6), dark, 3.5, 0.92, 0.18, { cast: false })
  add(
    new THREE.CylinderGeometry(0.045, 0.085, 0.1, 18, 1, true),
    std('#3a3046', { side: THREE.DoubleSide, roughness: 0.7 }),
    3.5,
    1.1,
    0.18,
    { cast: false }
  )
  add(new THREE.SphereGeometry(0.03, 12, 8), lampOn, 3.5, 1.08, 0.18, { cast: false, receive: false })
  // the reading lamp on the wall over the pillow
  block(0.54, 1.16, 0.012, 0.16, 0.075, 0.05, lampOn, { cast: false, receive: false })
  block(0.53, 1.14, 0, 0.18, 0.02, 0.07, dark, { cast: false })

  // ---- the rest of a life: a fridge with a hotplate, clothes, crates, a plant that gave up ----
  block(3.68, 0, 1.0, 0.5, 0.85, 0.5, std('#221d30', { roughness: 0.4, metalness: 0.3 }))
  block(3.675, 0.5, 1.02, 0.006, 0.02, 0.46, frame, { cast: false })
  block(3.76, 0.85, 1.08, 0.34, 0.03, 0.34, dark)
  add(
    new THREE.CylinderGeometry(0.07, 0.08, 0.13, 16),
    std('#5a5470', { roughness: 0.3, metalness: 0.7 }),
    3.93,
    0.945,
    1.25
  )
  for (let i = 0; i < 5; i++) {
    const heap = add(
      new THREE.SphereGeometry(0.2, 12, 8),
      std(['#2e2746', '#3a3155', '#26303f'][i % 3], { roughness: 1 }),
      3.8 + (rnd() - 0.5) * 0.4,
      0.05 + rnd() * 0.06,
      2.05 + (rnd() - 0.5) * 0.4
    )
    heap.scale.set(1, 0.32, 0.8)
    heap.rotation.y = rnd() * 3
  }
  add(new THREE.CylinderGeometry(0.11, 0.085, 0.24, 16), std('#2a2540'), 0.42, 0.12, 2.98)
  for (let i = 0; i < 5; i++)
    add(
      new THREE.CylinderGeometry(0.004, 0.006, 0.3 + rnd() * 0.25, 5),
      std('#4a4030'),
      0.42 + (rnd() - 0.5) * 0.08,
      0.4,
      2.98 + (rnd() - 0.5) * 0.08,
      { rz: (rnd() - 0.5) * 0.9, rx: (rnd() - 0.5) * 0.7, cast: false }
    )

  // ---- the ceiling: the tube, a smoke detector, a stain ----
  block(1.5, H - 0.05, 1.42, 1.25, 0.05, 0.16, std('#3a3550', { roughness: 0.5 }), { cast: false })
  const tube = glow('#14121c')
  add(new THREE.CylinderGeometry(0.018, 0.018, 1.15, 10), tube, 2.125, H - 0.07, 1.5, {
    rz: Math.PI / 2,
    cast: false,
    receive: false
  })
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 16), std('#bdb5d4'), 1.0, H - 0.015, 2.3, { cast: false })
  const detector = glow('#ff3030')
  add(new THREE.SphereGeometry(0.006, 6, 4), detector, 1.03, H - 0.032, 2.3, { cast: false, receive: false })
  const stain = canvasTexture(128, 128, (g) => {
    const blot = g.createRadialGradient(60, 66, 6, 64, 64, 62)
    blot.addColorStop(0, 'rgba(60,46,30,0.5)')
    blot.addColorStop(0.7, 'rgba(60,46,30,0.28)')
    blot.addColorStop(0.78, 'rgba(40,30,20,0.5)')
    blot.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = blot
    g.fillRect(0, 0, 128, 128)
  })
  add(
    new THREE.PlaneGeometry(0.9, 0.7),
    new THREE.MeshBasicMaterial({ map: stain, transparent: true, opacity: 0.5, depthWrite: false, color: '#6a6080' }),
    0.75,
    H - 0.002,
    0.9,
    { rx: Math.PI / 2, cast: false, receive: false }
  )

  // ---- the balcony ----
  const concrete = std('#1c1829', { map: dirt })
  block(BALCONY.x0, -0.2, BALCONY.z0, -0.1 - BALCONY.x0, 0.2, BALCONY.z1 - BALCONY.z0, concrete)
  block(BALCONY.x0 - 0.02, 1.0, BALCONY.z0, 0.06, 0.05, BALCONY.z1 - BALCONY.z0, frame)
  block(BALCONY.x0 - 0.01, 0.06, BALCONY.z0, 0.04, 0.03, BALCONY.z1 - BALCONY.z0, frame)
  for (let z = BALCONY.z0 + 0.02; z < BALCONY.z1; z += 0.13) block(BALCONY.x0, 0, z, 0.022, 1.0, 0.022, frame)
  for (const z of [BALCONY.z0, BALCONY.z1 - 0.03]) {
    block(BALCONY.x0, 1.0, z, -0.1 - BALCONY.x0, 0.05, 0.04, frame)
    for (let x = BALCONY.x0 + 0.2; x < -0.15; x += 0.2) block(x, 0, z + 0.008, 0.022, 1.0, 0.022, frame)
  }
  // (an air conditioner that drips, an upturned crate)
  block(-0.48, 0, 1.24, 0.36, 0.5, 0.26, std('#2a2638', { roughness: 0.5, metalness: 0.3 }))
  add(new THREE.CylinderGeometry(0.16, 0.16, 0.01, 20), dark, -0.3, 0.26, 1.505, { rx: Math.PI / 2, cast: false })
  block(-1.36, 0, 1.3, 0.34, 0.28, 0.34, std('#2a2540'))
  // Minerva's screen out here, clamped to the rail
  const railConsole = new THREE.Group()
  railConsole.position.set(-1.38, 1.21, 2.89)
  root.add(railConsole)
  railConsole.lookAt(-0.62, 1.62, 2.35)
  const railBody = add(new THREE.BoxGeometry(0.3, 0.21, 0.025), std('#0e0c15', { roughness: 0.4 }), 0, 0, 0, {
    parent: railConsole
  })
  add(new THREE.PlaneGeometry(0.27, 0.18), glow('#ffffff', { map: consoleTexture }), 0, 0, 0.0135, {
    parent: railConsole,
    cast: false,
    receive: false
  })
  block(-1.47, 1.02, 2.875, 0.03, 0.12, 0.03, dark)
  thing('rail-console', railBody)

  // ---- the hallway: a dead end beside the unit, doors down its length ----
  const hall = new THREE.Group()
  root.add(hall)
  const hb = builders(hall)
  const hallWall = std('#55545f', { map: dirt })
  const lino = std('#2c2b33', { roughness: 0.4, map: dirt })
  hb.block(HALL.x0 - 0.1, -0.05, D + 0.1, HALL.x1 - HALL.x0 + 0.2, 0.05, HALL.z1 - D - 0.1, lino)
  hb.block(HALL.x0 - 0.1, HALL.h, D + 0.1, HALL.x1 - HALL.x0 + 0.2, 0.1, HALL.z1 - D - 0.1, hallWall)
  hb.block(HALL.x0 - 0.1, 0, HALL.z1, HALL.x1 - HALL.x0 + 0.2, H, 0.1, hallWall)
  hb.block(HALL.x0 - 0.1, 0, D + 0.1, 0.1, H, HALL.z1 - D - 0.1, hallWall)
  hb.block(HALL.x1, 0, D + 0.1, 0.1, H, HALL.z1 - D - 0.1, hallWall)
  hb.block(HALL.x0, 0, D + 0.1, HALL.x1 - HALL.x0, 0.09, 0.012, dark, { cast: false })
  hb.block(HALL.x0, 0, HALL.z1 - 0.012, HALL.x1 - HALL.x0, 0.09, 0.012, dark, { cast: false })
  hb.block(HALL.x0, 0.95, HALL.z1 - 0.03, HALL.x1 - HALL.x0, 0.05, 0.03, frame, { cast: false }) // a scuffed rail
  for (const [y, z] of [
    [2.32, 4.86],
    [2.25, 4.78]
  ])
    hb.add(new THREE.CylinderGeometry(0.03, 0.03, HALL.x1 - HALL.x0, 8), frame, (HALL.x0 + HALL.x1) / 2, y, z, {
      rz: Math.PI / 2,
      cast: false
    })
  // the others' doors, and their numbers
  const otherDoor = std('#2a2733', { roughness: 0.7, metalness: 0.1 })
  const numbers = [
    ['7-2215', 7.85, 0],
    ['7-2214', 12.25, 0],
    ['7-2213', 16.65, 0],
    ['7-2217', 1.5, 1],
    ['7-2218', 5.9, 1],
    ['7-2219', 10.3, 1],
    ['7-2220', 14.7, 1],
    ['7-2221', 19.1, 1]
  ]
  for (const [number, x, far] of numbers) {
    const z = far ? HALL.z1 - 0.02 : D + 0.1
    hb.block(x - 0.45, 0, z, 0.9, DOOR.top, 0.02, otherDoor, { cast: false })
    hb.block(x - 0.5, 0, z - 0.004, 1.0, DOOR.top + 0.05, 0.012, frame, { cast: false })
    hb.add(
      new THREE.PlaneGeometry(0.24, 0.09),
      glow('#8f88a8', { map: textureOf(plate(number)) }),
      x + 0.72,
      1.72,
      far ? z - 0.002 : z + 0.022,
      { ry: far ? Math.PI : 0, cast: false, receive: false }
    )
  }
  // strip lights down the ceiling; the far ones are what you see of the hallway's length
  const strips = glow('#55584c')
  for (let x = 3.45; x < HALL.x1; x += 3.3)
    hb.block(x - 0.45, HALL.h - 0.02, 4.02, 0.9, 0.02, 0.14, strips, { cast: false, receive: false })
  // an exit sign at the dead end, for nobody
  hb.add(
    new THREE.PlaneGeometry(0.34, 0.13),
    glow('#2f8f5a', { map: textureOf(plate('NO EXIT', { fill: '#0c1f14', ink: '#7dffb0' })) }),
    HALL.x0 + 0.002,
    2.12,
    4.12,
    { ry: Math.PI / 2, cast: false, receive: false }
  )
  // our number, and the reader
  hb.add(
    new THREE.PlaneGeometry(0.3, 0.112),
    glow('#d8d0f0', { map: textureOf(plate('7-2216')) }),
    2.72,
    1.74,
    D + 0.102,
    { cast: false, receive: false }
  )
  const reader = hb.block(4.02, 1.2, D + 0.1, 0.15, 0.24, 0.035, std('#15121f', { roughness: 0.4, metalness: 0.4 }))
  const readerScreen = glow('#ffffff', { map: textureOf(readerFace()) })
  hb.add(new THREE.PlaneGeometry(0.125, 0.195), readerScreen, 4.095, 1.32, D + 0.1362, { cast: false, receive: false })
  const readerLight = glow('#b9a0ff')
  hb.block(4.08, 1.455, D + 0.1, 0.03, 0.012, 0.02, readerLight, { cast: false, receive: false })
  thing('reader', reader, [reader, proxy(3.97, 1.14, D + 0.1, 0.25, 0.36, 0.06)])
  // (the bright hallway the door opens on when you leave: a sheet of light just outside it)
  const glare = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })
  const glareSheet = hb.add(new THREE.PlaneGeometry(1.6, 2.4), glare, 3.45, 1.2, D + 0.6, {
    ry: Math.PI,
    cast: false,
    receive: false
  })
  glareSheet.visible = false

  // ---- lamps ----
  const lights = {
    // what little comes from the sky and the street when everything is off
    sky: new THREE.HemisphereLight('#5a4d9a', '#1a1430', 0.16),
    console: new THREE.PointLight('#b9a0ff', 0.55, 4.5, 2),
    tv: new THREE.PointLight('#6f8bff', 0, 4.5, 2),
    desk: new THREE.PointLight('#ffb070', 0, 6, 2),
    bedside: new THREE.PointLight('#ffa860', 0, 6, 2),
    // (what the lamps' light does after the walls: a faint warm fill from the middle of the room)
    bounce: new THREE.PointLight('#ffb890', 0, 7, 1.2),
    tube: new THREE.PointLight('#dceaff', 0, 0, 2),
    hall: new THREE.PointLight('#d8dcc4', 0, 14, 1.6)
  }
  lights.console.position.set(3.1, 1.05, 0.5)
  lights.tv.position.set(1.8, 0.85, 0.6)
  lights.desk.position.set(3.46, 1.02, 0.3)
  lights.bedside.position.set(0.62, 1.2, 0.3)
  lights.bounce.position.set(2.3, 1.9, 1.7)
  lights.tube.position.set(2.1, H - 0.22, 1.5)
  lights.tube.castShadow = true
  lights.tube.shadow.mapSize.set(1024, 1024)
  lights.tube.shadow.bias = -0.003
  lights.tube.shadow.radius = 3
  lights.tube.shadow.camera.near = 0.1
  lights.tube.shadow.camera.far = 8
  lights.hall.position.set(3.9, 2.2, D + 1.0)
  for (const light of Object.values(lights)) root.add(light)

  return {
    root,
    things,
    lights,
    door,
    doorHome: door.position.x,
    doorTravel: -(DOOR.x1 - DOOR.x0) + 0.04,
    slider: slider.group,
    sliderHome,
    sliderTravel: -(GLASS.z1 - GLASS.mid) + 0.05,
    fixedGlass,
    tvScreen,
    consoleScreen,
    vape,
    rocker,
    slotCard,
    glows: { lampOn, tube, strips, lockLight, readerLight, detector, radioDial, glare, readerScreen },
    glareSheet,
    cardTexture: () => textureOf(cardFace())
  }
}
