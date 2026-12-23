// Body storage, between leaving the unit and waking in the ship: a scene of its own, in cold blues.
// The pod lies in the middle of bay 14 on a round plinth, wires running to it from the racks; you are
// under its glass from the chest up. The vents puff, the glass frosts from blue to white, the readout
// on the wall falls to −196 °C. The camera drifts in toward the glass the whole time. It comes out of
// white and goes back to white (the scene's own veil does both).
// (It replaces an SVG drawing of the same, removed 2026-12-23.)
import * as THREE from 'three'
import { builders, canvasTexture, ease, glow, lerp, makeCanvas, smoother, span, std, stream, textureOf } from './kit.js'
import { puff } from './screens.js'

const START = 36.6
const END = -196
/** The beats, in seconds: out of white, the cold starts, stored, white again, done. */
export const FREEZE = { clear: 1.4, cold: 1.7, stored: 8.6, white: 9.1, done: 10.5 }
const MONO = 'ui-monospace, Menlo, monospace'

export function buildFreeze() {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#05070f')
  scene.fog = new THREE.FogExp2('#0a1226', 0.045)
  const camera = new THREE.PerspectiveCamera(46, 1.6, 0.05, 80)
  const { add, block } = builders(scene)
  const rnd = stream(14)
  const off = { cast: false, receive: false }

  // ---- the bay ----
  const tiles = canvasTexture(
    256,
    256,
    (g) => {
      g.fillStyle = '#b9c0dc'
      g.fillRect(0, 0, 256, 256)
      g.strokeStyle = '#5d6690'
      g.lineWidth = 5
      g.strokeRect(0, 0, 256, 256)
    },
    { repeat: true }
  )
  tiles.repeat.set(10, 9)
  const wall = std('#1a2040', { roughness: 0.7 })
  block(-5, -0.1, -4.5, 10, 0.1, 9, std('#141a36', { roughness: 0.3, metalness: 0.4, map: tiles }))
  block(-5, 0, -4.6, 10, 5, 0.1, wall)
  block(-5.1, 0, -4.5, 0.1, 5, 9, wall)
  block(5, 0, -4.5, 0.1, 5, 9, wall)
  block(-5, 5, -4.5, 10, 0.1, 9, std('#0b0d1e'))
  for (let x = -3.75; x < 5; x += 1.25) block(x - 0.02, 0, -4.5, 0.04, 5, 0.03, std('#262d55'), off)
  const strip = glow('#9fd4ff')
  block(-3.8, 4.6, -4.49, 7.6, 0.09, 0.04, strip, off)

  // ---- the plinth and the pod ----
  const steel = std('#2a2f52', { roughness: 0.4, metalness: 0.6 })
  add(new THREE.CylinderGeometry(1.95, 2.1, 0.3, 48), steel, 0, 0.15, 0)
  add(new THREE.TorusGeometry(1.8, 0.025, 8, 64), glow('#5f8fd8'), 0, 0.31, 0, { ...off, rx: Math.PI / 2 })
  const pod = new THREE.Group()
  pod.position.set(0, 1.12, 0)
  pod.rotation.z = 0.13
  scene.add(pod)
  for (const x of [-0.95, 0.95]) block(x - 0.2, 0.3, -0.45, 0.4, 0.3 + (x > 0 ? 0.24 : 0), 0.9, steel)
  const shell = std('#cfd3e6', { roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide })
  const R = 0.7,
    LIP = 0.98,
    WIDE = 1.32 // (half the lid's arc; the glass is wider, so you show from the side)
  const arc = (r, length, from, sweep) => new THREE.CylinderGeometry(r, r, length, 40, 1, true, from, sweep)
  const along = (mesh, x) => {
    mesh.rotation.z = Math.PI / 2
    mesh.position.x = x
    return mesh
  }
  const inPod = { parent: pod }
  // (round a cylinder laid along x, the top is at a quarter turn: the lid is the arc either side of it)
  along(add(arc(R, 1.45, Math.PI / 2 + LIP, Math.PI * 2 - LIP * 2), shell, 0, 0, 0, inPod), -0.775) // the tub
  along(add(arc(R, 1.55, Math.PI / 2 + WIDE, Math.PI * 2 - WIDE * 2), shell, 0, 0, 0, inPod), 0.725)
  along(add(arc(R, 1.45, Math.PI / 2 - LIP, LIP * 2), shell, 0, 0, 0, inPod), -0.775) // the lid over your legs
  along(add(arc(R, 0.2, Math.PI / 2 - WIDE, WIDE * 2), shell, 0, 0, 0, inPod), 1.4)
  for (const side of [-1, 1]) {
    const cap = add(new THREE.SphereGeometry(R, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), shell, side * 1.5, 0, 0, inPod)
    cap.rotation.z = (-side * Math.PI) / 2
    along(add(new THREE.TorusGeometry(R + 0.012, 0.03, 8, 48), steel, 0, 0, 0, inPod), side * 1.5).rotation.set(
      0,
      Math.PI / 2,
      0
    )
  }
  along(add(new THREE.TorusGeometry(R + 0.012, 0.025, 8, 48), steel, 0, 0, 0, inPod), -0.05).rotation.set(
    0,
    Math.PI / 2,
    0
  )
  // the glass over you, the rime that creeps in from its edges, and the frost that takes it
  const glass = new THREE.MeshStandardMaterial({
    color: '#1f3f8f',
    transparent: true,
    opacity: 0.34,
    roughness: 0.08,
    metalness: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false
  })
  along(add(arc(R - 0.004, 1.35, Math.PI / 2 - WIDE, WIDE * 2), glass, 0, 0, 0, { ...inPod, ...off }), 0.625)
  const rimeMap = textureOf(
    makeCanvas(512, 512, (g, w, h) => {
      const edge = g.createRadialGradient(w / 2, h / 2, w * 0.12, w / 2, h / 2, w * 0.72)
      edge.addColorStop(0, 'rgba(244,248,255,0)')
      edge.addColorStop(0.55, 'rgba(244,248,255,0.45)')
      edge.addColorStop(1, 'rgba(244,248,255,1)')
      g.fillStyle = edge
      g.fillRect(0, 0, w, h)
      g.strokeStyle = 'rgba(255,255,255,0.75)'
      g.lineWidth = 1.6
      for (let i = 0; i < 260; i++) {
        const x = rnd() * w,
          y = rnd() * h,
          s = 5 + rnd() * 13
        g.beginPath()
        g.moveTo(x - s, y - s)
        g.lineTo(x + s, y + s)
        g.moveTo(x + s, y - s)
        g.lineTo(x - s, y + s)
        g.moveTo(x, y - s * 1.3)
        g.lineTo(x, y + s * 1.3)
        g.stroke()
      }
    })
  )
  const rime = new THREE.MeshBasicMaterial({
    map: rimeMap,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    color: '#eaf2ff'
  })
  along(add(arc(R + 0.003, 1.35, Math.PI / 2 - WIDE, WIDE * 2), rime, 0, 0, 0, { ...inPod, ...off }), 0.625)
  // inside: the bed, and you (the pilot figure's proportions: head, shoulder bar, body, arms)
  add(new THREE.BoxGeometry(2.9, 0.12, 1.0), std('#151a33', { roughness: 0.9 }), 0, -0.1, 0, { ...inPod, cast: false })
  const you = std('#7a72a6', { roughness: 0.7 })
  add(new THREE.SphereGeometry(0.15, 28, 18), you, 0.98, 0.17, 0, inPod)
  add(new THREE.CapsuleGeometry(0.085, 0.42, 6, 16), you, 0.74, 0.09, 0, inPod).rotation.x = Math.PI / 2
  add(new THREE.CapsuleGeometry(0.17, 0.42, 6, 18), you, 0.36, 0.07, 0, inPod).rotation.z = Math.PI / 2
  for (const side of [-1, 1])
    add(new THREE.CapsuleGeometry(0.04, 0.36, 4, 10), you, 0.45, 0.03, side * 0.27, inPod).rotation.z = Math.PI / 2
  add(new THREE.SphereGeometry(0.22, 20, 12), std('#e6e9f6', { roughness: 1 }), 1.05, 0.0, 0, {
    ...inPod,
    cast: false
  }).scale.set(1, 0.45, 1.5) // a pillow
  const inner = new THREE.PointLight('#9fc8ff', 1.1, 2.2, 2)
  inner.position.set(0.7, 0.55, 0)
  pod.add(inner)

  // ---- wires to it, racks, tanks, the cart ----
  const cable = std('#0c1022', { roughness: 0.6 })
  for (const [from, to, sag, r] of [
    [[-1.3, 0.7, -0.5], [-4.2, 2.6, -4.3], 0.9, 0.035],
    [[-1.0, 0.75, -0.6], [-2.6, 4.9, -3.2], 1.6, 0.03],
    [[0.2, 0.6, -0.68], [1.2, 1.5, -4.3], 1.0, 0.045],
    [[1.2, 0.8, -0.55], [3.9, 2.2, -4.3], 1.1, 0.03],
    [[1.45, 0.9, 0.3], [4.9, 1.6, 1.2], 1.2, 0.035],
    [[-1.45, 0.6, 0.35], [-4.9, 1.3, 1.8], 1.0, 0.04],
    [[0.4, 1.9, 0], [0.9, 5, -0.6], -0.5, 0.025],
    [[-0.6, 1.75, 0.1], [-1.4, 5, 0.9], -0.6, 0.025]
  ]) {
    const a = new THREE.Vector3(...from),
      b = new THREE.Vector3(...to)
    const mid = a.clone().lerp(b, 0.5)
    mid.y = Math.max(0.06, Math.min(a.y, b.y) - sag)
    const low = a.clone().lerp(b, 0.22)
    low.y = Math.max(0.05, lerp(a.y, mid.y, 0.8))
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, low, mid, b]), 40, r, 7), cable, 0, 0, 0)
  }
  const lamps = []
  for (const x of [-4.4, -3.5, 3.4, 4.3]) {
    block(x - 0.4, 0, -4.45, 0.8, 2.4 + rnd() * 0.5, 0.5, steel)
    for (let i = 0; i < 9; i++) {
      const lamp = glow(rnd() < 0.3 ? '#5fd2a0' : '#5fb8ff')
      block(x - 0.3 + (i % 3) * 0.24, 0.6 + Math.floor(i / 3) * 0.5, -3.945, 0.08, 0.03, 0.01, lamp, off)
      lamps.push({ lamp, rate: 0.6 + rnd() * 3, seed: rnd() * 9 })
    }
  }
  for (const [x, z] of [
    [-4.3, 0.6],
    [-4.3, 1.5],
    [-3.5, 2.6]
  ]) {
    add(new THREE.CylinderGeometry(0.34, 0.34, 1.9, 24), std('#aab2d0', { roughness: 0.3, metalness: 0.7 }), x, 0.95, z)
    add(
      new THREE.SphereGeometry(0.34, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      std('#aab2d0', { roughness: 0.3, metalness: 0.7 }),
      x,
      1.9,
      z
    )
  }
  block(3.0, 0, 1.6, 0.8, 0.9, 0.6, steel)
  block(3.05, 0.9, 1.75, 0.7, 0.55, 0.08, std('#0b0e20'))
  const cartCanvas = makeCanvas(256, 192)
  const cartMap = textureOf(cartCanvas)
  add(new THREE.PlaneGeometry(0.62, 0.46), glow('#ffffff', { map: cartMap }), 3.4, 1.175, 1.832, off)
  // the vents at the plinth's foot
  const VENTS = [
    [-2.0, 1.2],
    [2.0, 1.2],
    [2.25, -0.2],
    [-2.25, -0.3],
    [0, 2.2],
    [1.3, -1.8]
  ]
  for (const [x, z] of VENTS) block(x - 0.16, 0, z - 0.1, 0.32, 0.07, 0.2, std('#0b0e20'), off)

  // ---- the vitals on the back wall ----
  const vitalsCanvas = makeCanvas(780, 380)
  const vitalsMap = textureOf(vitalsCanvas)
  block(-2.07, 1.83, -4.5, 4.14, 2.14, 0.06, std('#080a16', { roughness: 0.4 }))
  add(new THREE.PlaneGeometry(3.9, 1.9), glow('#ffffff', { map: vitalsMap }), 0, 2.9, -4.435, off)

  // ---- light ----
  scene.add(new THREE.HemisphereLight('#6f8fd0', '#0a0f24', 0.55))
  const key = new THREE.SpotLight('#cfe4ff', 60, 12, 0.7, 0.6, 1.6)
  key.position.set(1.2, 4.8, 2.2)
  key.target.position.set(0, 1, 0)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.bias = -0.002
  key.shadow.radius = 4
  const back = new THREE.PointLight('#5f9fff', 14, 14, 2)
  back.position.set(0, 3.4, -3.6)
  scene.add(key, key.target, back)

  // ---- the cold: smoke from the vents, and what settles round the plinth ----
  const smoke = textureOf(puff())
  const puffs = Array.from({ length: 44 }, () => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smoke, transparent: true, opacity: 0, depthWrite: false, color: '#dcecff' })
    )
    sprite.visible = false
    scene.add(sprite)
    return { sprite, age: 0, life: 1, velocity: new THREE.Vector3(), size: 0.3 }
  })
  const settled = Array.from({ length: 9 }, (_, i) => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smoke, transparent: true, opacity: 0, depthWrite: false, color: '#cfe2ff' })
    )
    const turn = (i / 9) * Math.PI * 2
    sprite.position.set(Math.cos(turn) * 2.1, 0.35, Math.sin(turn) * 2.1)
    sprite.scale.set(3.4, 1.3, 1)
    scene.add(sprite)
    return sprite
  })

  const cold = new THREE.Color('#1f3f8f')
  const white = new THREE.Color('#eef4ff')
  const state = { t: 0, running: false, subject: '7-2216', reduced: false, puffNext: 0, vent: 0, drawn: -1 }
  const eye = new THREE.Vector3()
  const look = new THREE.Vector3()

  function drawVitals(progress, stored, t) {
    const g = vitalsCanvas.getContext('2d')
    const w = 780,
      h = 380
    g.fillStyle = '#050915'
    g.fillRect(0, 0, w, h)
    g.textBaseline = 'alphabetic'
    g.textAlign = 'left'
    g.fillStyle = '#8fb8e8'
    g.font = `600 28px ${MONO}`
    g.fillText('CRYO-STORAGE · BAY 14', 36, 58)
    g.textAlign = 'right'
    g.fillStyle = stored ? '#ffffff' : '#9fd4ff'
    g.fillText(stored ? 'STORED' : progress > 0 ? 'COOLING' : 'READY', w - 36, 58)
    g.textAlign = 'left'
    g.fillStyle = '#5f7fb0'
    g.font = `24px ${MONO}`
    g.fillText('SUBJECT · ' + state.subject, 36, 104)
    const temp = lerp(START, END, ease(progress))
    g.fillStyle = '#e6f2ff'
    g.font = `700 92px ${MONO}`
    g.fillText((temp < 0 ? '−' : '') + Math.abs(temp).toFixed(1) + ' °C', 36, 218)
    // the heart: slower as you cool, then a line
    const beat = lerp(1.0, 4.2, progress)
    for (const [target, x0, x1, y, amp, color, width] of [
      [g, 36, w - 36, 286, 26, '#5fb8ff', 5],
      [cartCanvas.getContext('2d'), 12, 244, 100, 34, '#5fd2a0', 4]
    ]) {
      if (target !== g) {
        target.fillStyle = '#07120e'
        target.fillRect(0, 0, 256, 192)
      }
      target.strokeStyle = color
      target.lineWidth = width
      target.lineJoin = 'round'
      target.beginPath()
      for (let x = x0; x <= x1; x += 4) {
        const phase = ((x - x0) / 150 - t / beat) % 1
        const p = phase < 0 ? phase + 1 : phase
        const spike = stored
          ? 0
          : p > 0.42 && p < 0.46
            ? -0.3
            : p >= 0.46 && p < 0.5
              ? 1
              : p >= 0.5 && p < 0.55
                ? -0.7
                : p >= 0.7 && p < 0.8
                  ? 0.16
                  : 0
        if (x === x0) target.moveTo(x, y - spike * amp)
        else target.lineTo(x, y - spike * amp)
      }
      target.stroke()
    }
    g.strokeStyle = '#2c3566'
    g.lineWidth = 3
    g.strokeRect(36, 330, w - 72, 14)
    g.fillStyle = '#9fd4ff'
    g.fillRect(36, 330, (w - 72) * progress, 14)
    vitalsMap.needsUpdate = true
    cartMap.needsUpdate = true
  }

  function pose(t) {
    // a slow push in and round toward the glass: wide on the bay, then close on you
    const k = state.reduced ? 0.55 : smoother(t / FREEZE.done)
    eye.set(lerp(3.4, 2.35, k), lerp(2.3, 2.7, k), lerp(5.4, 3.0, k))
    look.set(lerp(0, 0.45, k), lerp(1.5, 1.3, k), lerp(0, -0.3, k))
    camera.position.copy(eye)
    camera.lookAt(look)
  }
  pose(0)
  drawVitals(0, false, 0)

  return {
    scene,
    camera,
    /** Starts it again from white. */
    start({ subject, reduced } = {}) {
      Object.assign(state, { t: 0, running: true, reduced: !!reduced, drawn: -1, vent: 0 })
      if (subject) state.subject = String(subject).toUpperCase().slice(0, 24)
      for (const one of puffs) one.sprite.visible = false
    },
    /** @returns {{ veil: number, done: boolean }} how white the veil is (1 hides everything), and whether it's over */
    update(dt) {
      if (!state.running) return { veil: 1, done: true }
      const t = (state.t += dt)
      const progress = span(t, FREEZE.cold, FREEZE.stored)
      const stored = t >= FREEZE.stored
      pose(t)
      // the readouts, ten times a second
      const tick = Math.floor(t * 10)
      if (tick !== state.drawn) {
        state.drawn = tick
        drawVitals(progress, stored, t)
      }
      // the glass: rime first, then all of it
      rime.opacity = ease(span(progress, 0.05, 0.6)) * 0.95
      const frost = ease(span(progress, 0.35, 1))
      glass.color.copy(cold).lerp(white, frost)
      glass.opacity = lerp(0.34, 0.97, frost)
      inner.intensity = lerp(1.1, 0.35, frost)
      for (const one of lamps) one.lamp.color.setScalar(Math.sin(t * one.rate + one.seed) > 0 ? 1 : 0.25)
      strip.color.setScalar(0.85 + 0.15 * Math.sin(t * 0.9))
      // the vents
      state.vent += dt * (stored ? 2 : 3 + progress * 9)
      while (state.vent > 1 && !state.reduced) {
        state.vent -= 1
        const one = puffs[state.puffNext++ % puffs.length]
        const [x, z] = VENTS[Math.floor(Math.random() * VENTS.length)]
        one.sprite.position.set(x, 0.12, z)
        one.velocity.set(
          x * 0.12 + (Math.random() - 0.5) * 0.2,
          0.25 + Math.random() * 0.35,
          z * 0.12 + (Math.random() - 0.5) * 0.2
        )
        one.age = 0
        one.life = 1.8 + Math.random() * 1.4
        one.size = 0.25 + Math.random() * 0.2
        one.sprite.visible = true
      }
      for (const one of puffs) {
        if (!one.sprite.visible) continue
        one.age += dt
        const k = one.age / one.life
        if (k >= 1) {
          one.sprite.visible = false
          continue
        }
        one.sprite.position.addScaledVector(one.velocity, dt)
        one.velocity.y *= 1 - dt * 0.9
        one.sprite.scale.setScalar(one.size + k * 1.5)
        one.sprite.material.opacity = 0.42 * Math.min(1, k * 6) * (1 - k)
      }
      const fog = Math.min(0.5, progress * 0.6)
      settled.forEach((sprite, i) => (sprite.material.opacity = fog * (0.7 + 0.3 * Math.sin(t * 0.5 + i))))
      const veil = Math.max(1 - ease(t / FREEZE.clear), ease(span(t, FREEZE.white, FREEZE.done - 0.15)))
      const done = t >= FREEZE.done
      if (done) state.running = false
      return { veil, done }
    }
  }
}
