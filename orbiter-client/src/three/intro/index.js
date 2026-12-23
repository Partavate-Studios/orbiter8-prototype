// The intro in 3D, first person (Koda, 2026-12-23; docs/mockups/intro-3d/README.md is the brief and
// build-plan.md the contract this file keeps). You stand in places ("stops") and the camera pans slowly
// between them; you never walk freely. The scene owns the render loop, loading and the fade in from
// black, the pointer (hover, click, a drag to look around, the mouse shifting the view a little), the
// TV's pictures, the lamps, the signs outside and the drizzle. The story (components/intro/
// intro-screen.vue) owns when to move, what's usable, every word and every overlay.
//
//   room.js    the unit, its balcony, the hallway         city.js    everything outside
//   hand.js    your hand, the vape, the card, the vapor   freeze.js  body storage, a scene of its own
//   screens.js every picture (adverts, the TV's card, signs, grime)
import * as THREE from 'three'
import { CORP_LOOKS, ENTERTAINMENT_CREDITS, FILMS, corporation } from '../../libs/intro.js'
import { YELLOW } from '../../libs/palette.js'
import { disposeTree, ease, lerp, makeCanvas, rad, smoother, span, textureOf } from './kit.js'
import { filmGuide, loadCorpArt, paintConsole, paintSlide, paintStatic, sponsorCard } from './screens.js'
import { buildRoom } from './room.js'
import { buildCity } from './city.js'
import { buildHand } from './hand.js'
import { buildFreeze } from './freeze.js'

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const FOV = 58
const EXPOSURE = 1.15
const FADE_IN = 1.1
const TV_EVERY = 7
const TV_STATIC = 0.22

/** A standing place: where your eyes are, what you face, how far a drag may turn you (degrees), what you hold. */
function stop(from, at, limits, hand = null) {
  const [dx, dy, dz] = [at[0] - from[0], at[1] - from[1], at[2] - from[2]]
  return {
    pos: v(...from),
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(dy, Math.hypot(dx, dz)),
    yawLimit: limits.yaw.map(rad),
    pitchLimit: limits.pitch.map(rad),
    hand
  }
}
// (yaw turns left as it grows: 0 faces the back wall, a quarter turn faces outside)
export const STOPS = {
  hall: stop([3.6, 1.6, 4.72], [3.6, 1.42, 3.3], { yaw: [-80, 75], pitch: [-25, 20] }),
  door: stop([3.45, 1.6, 1.85], [3.45, 1.38, 3.2], { yaw: [-170, 170], pitch: [-30, 25] }),
  room: stop([3.7, 1.6, 2.85], [1.6, 1.1, 0.6], { yaw: [-60, 150], pitch: [-35, 30] }),
  console: stop([3.1, 1.14, 0.88], [3.1, 1.03, 0.19], { yaw: [-25, 25], pitch: [-12, 14] }),
  tv: stop([1.8, 0.92, 1.42], [1.8, 0.82, 0.22], { yaw: [-45, 45], pitch: [-15, 25] }),
  bed: stop([0.5, 0.94, 1.5], [1.8, 0.55, 0.25], { yaw: [-70, 110], pitch: [-30, 35] }, 'vape'),
  lying: {
    pos: v(0.62, 0.46, 0.62),
    yaw: Math.PI,
    pitch: rad(80),
    yawLimit: [-25, 25].map(rad),
    pitchLimit: [-28, 8].map(rad),
    hand: null
  },
  window: stop([0.62, 1.62, 0.75], [-10, -0.6, 0.75], { yaw: [-55, 55], pitch: [-50, 40] }),
  balcony: stop([-0.62, 1.6, 2.35], [-24, -1.6, 1.6], { yaw: [-175, 175], pitch: [-78, 62] }, 'vape')
}
/** Things in the order a keyboard or gamepad steps through them. */
export const THINGS = [
  'reader',
  'door',
  'slot',
  'console',
  'switch',
  'tv',
  'bed',
  'vape',
  'pillow',
  'window',
  'glass',
  'rail-console',
  'inside'
]
/** Just inside the open glass: the pan to the balcony passes here, looking down a little, then up and out. */
const THRESHOLD = {
  out: { pos: v(0.8, 1.6, 2.56), yaw: rad(90), pitch: rad(-24) },
  in: { pos: v(0.6, 1.6, 2.5), yaw: rad(-75), pitch: rad(-10) }
}
const OUTSIDE = (name) => name === 'balcony'

const short = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle))
/** The tube's start: a second of failing to catch (Koda: "takes a second to come on"). */
const STRIKE = [
  [0.12, 0],
  [0.18, 0.6],
  [0.42, 0],
  [0.5, 0.85],
  [0.62, 0.12],
  [0.72, 1],
  [0.86, 0.3],
  [1, 0.9]
]
const strike = (t) => (t >= 1 ? 1 : STRIKE.find(([until]) => t < until)[1])

const VEIL = {
  vertex: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragment: /* glsl */ `
    uniform vec3 color;
    uniform float opacity;
    uniform float lid;
    varying vec2 vUv;
    void main() {
      // eyelids: two soft dark arcs that meet a little below the middle
      float y = abs(vUv.y - 0.46) * 2.0 + 0.12 * (vUv.x - 0.5) * (vUv.x - 0.5);
      float shut = smoothstep(1.25 - lid * 1.35, 1.6 - lid * 1.35, y) * step(0.001, lid);
      gl_FragColor = vec4(mix(color, vec3(0.0), shut), max(opacity, shut));
    }`
}

/**
 * The intro's scene.
 * @param {HTMLCanvasElement} canvas  fills the screen
 * @param {{
 *   reduced?: boolean,                 // prefers-reduced-motion: cuts instead of pans, no flicker, no drift
 *   corps?: object[],                  // libs/intro corporation(1..3)
 *   onUse?: (key: string) => void,     // a usable thing was clicked, or chosen with useFocused()
 *   onHover?: (key: string | null) => void,   // null when the pointer (or the focus) is on nothing
 *   onMiss?: () => void,               // a click on nothing (not the end of a drag)
 *   hand?: 'outline' | 'ink' | 'solid',  how the hand is drawn (outline unless asked) (three/intro/hand.js LOOKS)
 *   onFlyby?: (pass: { distance: number, pan: number, sweep: number, speed: number, in: number }) => void,
 *                                      // a flying car passes within earshot (metres; pan and sweep -1 left to 1 right;
 *                                      // sweep is the way it crosses). Rate-limited; never with reduced motion
 *   parallax?: number                  // how much the mouse shifts the view: 1 as designed, 0 off, negative the other way
 * }} options
 */
export function createIntroScene(canvas, options = {}) {
  const rightward = new THREE.Vector3()
  /** A flying car passing close, as the listener hears it: where it is (pan) and which way it crosses (sweep). */
  function flyby({ distance, dx, dy, way, speed, in: soon }) {
    rightward.setFromMatrixColumn(camera.matrixWorld, 0)
    options.onFlyby({
      distance,
      pan: (dx * rightward.x + dy * rightward.y) / Math.max(1, distance),
      sweep: way * rightward.z,
      speed,
      in: soon
    })
  }
  const reduced = !!options.reduced
  const corps = options.corps?.length ? options.corps : CORP_LOOKS.map((_, i) => corporation(i + 1))
  const parallax = options.parallax ?? 1

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor('#000000', 1)
  renderer.autoClear = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = EXPOSURE
  canvas.style.opacity = '0'
  canvas.style.touchAction = 'none'

  const world = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 1.6, 0.03, 720)
  camera.rotation.order = 'YXZ'
  world.add(camera)

  // the veil over everything: white (leaving, the freeze), and the eyelids
  const veil = { color: new THREE.Color('#ffffff'), opacity: 0, lid: 0 }
  const veilMaterial = new THREE.ShaderMaterial({
    vertexShader: VEIL.vertex,
    fragmentShader: VEIL.fragment,
    uniforms: { color: { value: veil.color }, opacity: { value: 0 }, lid: { value: 0 } },
    transparent: true,
    depthTest: false,
    depthWrite: false
  })
  const veilScene = new THREE.Scene()
  const veilQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), veilMaterial)
  veilQuad.frustumCulled = false
  veilScene.add(veilQuad)
  const veilCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

  // ---- what the story sets ----
  const state = {
    power: false,
    fluorescent: false,
    tv: 'off',
    corp: null,
    hand: null,
    doorOpen: false,
    channel: 0,
    subject: ''
  }
  // ---- what the scene keeps ----
  const now = { t: 0, stop: 'hall', mode: 'world', disposed: false, started: false }
  const pose = { pos: STOPS.hall.pos.clone(), yaw: STOPS.hall.yaw, pitch: STOPS.hall.pitch }
  const look = { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0 } // the drag, within the stop's limits
  const mouse = { x: 0, y: 0, toX: 0, toY: 0, inside: false, px: 0, py: 0 }
  const levels = {
    door: 0,
    glass: 0,
    glassTo: 0,
    warm: 0,
    warmTo: 0,
    tube: 0,
    tubeAt: -1,
    blinkAt: 0,
    blink: 0,
    hall: 1,
    hallTo: 1,
    glare: 0,
    locked: false,
    tv: 0,
    doorHeld: null
  }
  let motion = null // the pan or the moment in progress: { t, T, step, done }
  let moment = null // a timeline that isn't the camera's: { t, T, step, done }
  let room = null,
    city = null,
    hand = null,
    freeze = null,
    tv = null,
    consoleScreen = null
  const hulls = {}
  let usableKeys = []
  let hover = null
  let focus = null
  const raycaster = new THREE.Raycaster()
  raycaster.far = 40
  const pointerNdc = new THREE.Vector2()

  // ------------------------------------------------------------------ building
  async function build() {
    const art = await loadCorpArt(corps)
    if (now.disposed) return
    // the TV: one canvas, repainted when the picture changes
    const tvCanvas = makeCanvas(936, 600, (g, w, h) => {
      g.fillStyle = '#000'
      g.fillRect(0, 0, w, h)
    })
    const tone = (picture) => {
      const g = makeCanvas(1, 1).getContext('2d')
      g.drawImage(picture, 0, 0, 1, 1)
      const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
      const color = new THREE.Color().setRGB(r / 255, gr / 255, b / 255, THREE.SRGBColorSpace)
      const hsl = color.getHSL({})
      return color.setHSL(hsl.h, Math.min(1, hsl.s * 1.6 + 0.15), 0.6)
    }
    const slide = (picture, label) => ({ picture, label, tone: tone(picture) })
    const sponsor = slide(sponsorCard(), '')
    const adsOf = (corp) => [
      slide(art.ads[corp.id].brand, 'SPONSORED · ' + corp.name.toUpperCase()),
      slide(art.ads[corp.id].pilots, 'SPONSORED · ' + corp.name.toUpperCase())
    ]
    // (the film guide comes round between the adverts, on every channel list)
    const films = slide(filmGuide(FILMS, ENTERTAINMENT_CREDITS), 'ON DEMAND')
    const perCorp = Object.fromEntries(corps.map((corp) => [corp.id, [...adsOf(corp), films]]))
    const everyone = [...[0, 1].flatMap((which) => corps.map((corp) => adsOf(corp)[which])), films]
    tv = {
      canvas: tvCanvas,
      context: tvCanvas.getContext('2d'),
      texture: textureOf(tvCanvas),
      sponsor,
      perCorp,
      everyone,
      index: 0,
      since: 0,
      static: 0,
      showing: null,
      light: new THREE.Color('#6f8bff')
    }
    const consoleCanvas = makeCanvas(512, 340)
    consoleScreen = { canvas: consoleCanvas, texture: textureOf(consoleCanvas), logos: art.logos }
    paintConsole(consoleCanvas.getContext('2d'))

    room = buildRoom({ tvTexture: tv.texture, consoleTexture: consoleScreen.texture })
    city = buildCity({ corps, ads: art.ads })
    hand = buildHand({ look: options.hand })
    room.things.vape = hand.vapeThing
    freeze = buildFreeze()
    world.add(room.root, city.root, hand.vapor)
    camera.add(hand.rig)
    world.fog = city.fog
    world.background = city.background

    // what lights up under the pointer: a yellow rim round each usable thing (yellow: for you)
    const rim = new THREE.MeshBasicMaterial({ color: YELLOW, side: THREE.BackSide, fog: false, toneMapped: false })
    for (const thing of Object.values(room.things)) {
      for (const mesh of thing.hit) (mesh.userData.keys ??= []).push(thing.key)
      hulls[thing.key] = thing.outline.map((mesh) => {
        mesh.geometry.computeBoundingBox()
        const hull = new THREE.Mesh(mesh.geometry, rim)
        hull.userData.size = mesh.geometry.boundingBox.getSize(v())
        hull.visible = false
        hull.raycast = () => {}
        mesh.add(hull)
        return hull
      })
    }

    resize()
    applyPose(0)
    // (every shader is made now, while the canvas is still dark: nothing pops in later)
    renderer.compile(world, camera)
    renderer.compile(freeze.scene, freeze.camera)
    frame(performance.now())
    now.started = true
    canvas.style.transition = `opacity ${reduced ? 0.01 : FADE_IN}s ease-out`
    requestAnimationFrame(() => {
      if (!now.disposed) canvas.style.opacity = '1'
    })
  }

  // ------------------------------------------------------------------ the camera
  let size = ''
  function resize() {
    const width = canvas.clientWidth || 1,
      height = canvas.clientHeight || 1
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const key = `${width}x${height}@${dpr}`
    if (key === size) return
    size = key
    renderer.setPixelRatio(dpr)
    renderer.setSize(width, height, false)
    // (the field of view is up and down; narrower than 3:2 it opens up, so the sides aren't lost)
    const aspect = width / height
    const fov = aspect >= 1.5 ? FOV : THREE.MathUtils.radToDeg(2 * Math.atan((Math.tan(rad(FOV / 2)) * 1.5) / aspect))
    for (const one of [camera, freeze?.camera]) {
      if (!one) continue
      one.aspect = aspect
      if (one === camera) one.fov = Math.min(fov, 96)
      one.updateProjectionMatrix()
    }
  }

  const right = v(),
    forward = v()
  /** How much the mouse sways the view at each stop (Koda: the hallway's is right; lots on the balcony). */
  const SWAY = { balcony: { turn: 14, shift: 2 } }
  const sway = { turn: 1, shift: 1 }
  function applyPose(dt) {
    // the pointer near the left or right edge turns you that way (within the stop's limits): how you find
    // what's behind you without knowing to drag. Not while something is open over the scene (nothing usable).
    const edge = Math.abs(pointerNdc.x)
    if (mouse.inside && !drag.active && !motion && usableKeys.length && edge > 0.82)
      turnBy(-Math.sign(pointerNdc.x) * ((edge - 0.82) / 0.18) * 1.3 * dt, 0)
    // the drag eases to where it was pulled; the mouse's shift eases to the pointer
    const pull = 1 - Math.exp(-dt * 9)
    look.yaw += (look.toYaw - look.yaw) * pull
    look.pitch += (look.toPitch - look.pitch) * pull
    const follow = reduced ? 1 : 1 - Math.exp(-dt * 3.5)
    mouse.x += (mouse.toX - mouse.x) * follow
    mouse.y += (mouse.toY - mouse.y) * follow
    // (eased, so arriving at a stop doesn't jolt)
    const want = SWAY[now.stop] ?? { turn: 1, shift: 1 }
    const ease1 = 1 - Math.exp(-dt * 1.5)
    sway.turn += (want.turn - sway.turn) * ease1
    sway.shift += (want.shift - sway.shift) * ease1
    const turn = parallax * sway.turn
    const shift = parallax * sway.shift
    // (the view turns toward the pointer: right looks right, up looks up, Koda; yaw grows to the left)
    const yaw = pose.yaw + look.yaw - mouse.x * 0.012 * turn
    const pitch = THREE.MathUtils.clamp(pose.pitch + look.pitch - mouse.y * 0.008 * turn, -1.5, 1.5)
    camera.rotation.set(pitch, yaw, 0)
    forward.set(-Math.sin(yaw), 0, -Math.cos(yaw))
    right.set(Math.cos(yaw), 0, -Math.sin(yaw))
    camera.position.copy(pose.pos).addScaledVector(right, -mouse.x * 0.045 * shift)
    camera.position.y += mouse.y * 0.025 * shift
    // breathing, while you stand still
    if (!reduced && !motion) camera.position.y += Math.sin(now.t * 0.9) * 0.004
    camera.updateMatrixWorld()
  }

  /** Where you are looking from right now, the drag folded in (so a pan starts from what you see). */
  function settle() {
    pose.yaw = short(pose.yaw + look.yaw)
    pose.pitch += look.pitch
    look.yaw = look.pitch = look.toYaw = look.toPitch = 0
    return { pos: pose.pos.clone(), yaw: pose.yaw, pitch: pose.pitch }
  }
  function between(a, b, k, out = pose) {
    out.pos.lerpVectors(a.pos, b.pos, k)
    out.yaw = a.yaw + short(b.yaw - a.yaw) * k
    out.pitch = lerp(a.pitch, b.pitch, k)
    return out
  }
  /** Runs a timeline on the camera; a new one ends the old where it stands. */
  function run(T, step) {
    if (motion) {
      const old = motion
      motion = null
      old.done()
    }
    return new Promise((resolve) => {
      motion = { t: 0, T, step, done: resolve }
      step(0)
    })
  }
  function alongside(T, step) {
    if (moment) {
      const old = moment
      moment = null
      old.step(old.T)
      old.done()
    }
    return new Promise((resolve) => (moment = { t: 0, T, step, done: resolve }))
  }

  function arrive(name) {
    now.stop = name
    now.holdBack = false
    levels.glassTo = OUTSIDE(name) ? 1 : 0
    levels.hallTo = name === 'hall' ? 1 : 0
    if (name !== 'hall') levels.locked = !state.doorOpen
  }

  function goTo(name, { instant = false } = {}) {
    const to = STOPS[name]
    if (!to || !room) return Promise.resolve()
    if (now.mode !== 'world') {
      now.mode = 'world'
      veil.opacity = 0
      veil.lid = 0
    }
    const from = settle()
    const leaving = now.stop
    const crossing = OUTSIDE(leaving) !== OUTSIDE(name)
    if (instant || reduced) {
      if (motion) {
        const old = motion
        motion = null
        old.done()
      }
      between(to, to, 1)
      arrive(name)
      if (instant) {
        levels.glass = levels.glassTo
        levels.hall = levels.hallTo
      }
      return Promise.resolve()
    }
    const turn = Math.abs(short(to.yaw - from.yaw)) + Math.abs(to.pitch - from.pitch)
    const far = from.pos.distanceTo(to.pos)
    if (far < 0.01 && turn < 0.01) {
      arrive(name)
      return Promise.resolve()
    }
    if (!crossing) {
      now.stop = name
      levels.hallTo = name === 'hall' ? 1 : 0
      const T = THREE.MathUtils.clamp(1.2 + far * 0.5 + turn * 0.7, 1.6, 4.2)
      // (a stop's own hand, the vape at the bed, comes up only as you arrive, Koda)
      now.holdBack = Boolean(to.hand)
      return run(T, (t) => {
        if (t > T * 0.85) now.holdBack = false
        between(from, to, smoother(t / T))
        if (t >= T) arrive(name)
      })
    }
    // through the glass: the longest move. Out: down a little as it slides open, then up and out to the rail.
    const out = OUTSIDE(name)
    const via = out ? THRESHOLD.out : THRESHOLD.in
    const T = out ? 5.6 : 4.4
    const mid = { pos: v(), yaw: 0, pitch: 0 }
    now.stop = name
    levels.glassTo = 1
    // (going out, the vape comes up only as you reach the rail, Koda)
    now.holdBack = out
    return run(T, (t) => {
      if (t > T * 0.72) now.holdBack = false
      between(from, via, smoother(span(t, 0, T * 0.6)), mid)
      between(mid, to, smoother(span(t, T * 0.36, T)))
      if (!out && t > T * 0.7) levels.glassTo = 0
      if (t >= T) arrive(name)
    })
  }

  // ------------------------------------------------------------------ moments
  const MOMENTS = {
    /** The door opens on the dark room; you step in and turn in one motion to see it close and lock. */
    arrive() {
      const from = { ...STOPS.hall, pos: STOPS.hall.pos.clone() }
      const to = STOPS.door
      if (reduced) {
        between(to, to, 1)
        arrive('door')
        levels.door = 0
        levels.locked = true
        return Promise.resolve()
      }
      if (now.stop !== 'hall') between(from, from, 1)
      settle()
      now.stop = 'door'
      levels.hallTo = 1
      const T = 6.4
      return run(T, (t) => {
        levels.doorHeld = t < 4.5 ? ease(t / 1.2) : 1 - ease((t - 4.5) / 1.2)
        const walk = smoother(span(t, 0.9, 4.4))
        pose.pos.lerpVectors(from.pos, to.pos, walk)
        // (the turn is to the left, across the room: the glass and the signs' light pass by)
        pose.yaw = from.yaw + Math.PI * smoother(span(t, 2.0, 5.2))
        pose.pitch = lerp(from.pitch, to.pitch, smoother(span(t, 2.0, 5.2)))
        if (t > 5.0) levels.hallTo = 0
        if (t >= 5.9) levels.locked = true
        if (t >= T) {
          levels.doorHeld = null
          state.doorOpen = false
          levels.door = 0
          pose.yaw = short(pose.yaw)
          arrive('door')
        }
      })
    },
    /** The lamps come up one after the other, then the TV. */
    powerOn() {
      state.power = true
      if (state.tv === 'off') state.tv = 'sponsor'
      if (reduced) {
        levels.warm = levels.warmTo = 1
        return Promise.resolve()
      }
      levels.warmTo = 1
      return alongside(2.6, () => {})
    },
    /** The vape to the mouth, then the exhale as the arm lowers. */
    hit() {
      if ((state.hand ?? STOPS[now.stop].hand) !== 'vape') state.hand = 'vape'
      hand.hold('vape')
      return hand.hit()
    },
    /** A blink. Slight: the story has its own full-screen one, which also covers its overlays. */
    blink({ onShut } = {}) {
      const T = reduced ? 0.3 : 0.62
      let told = false
      return alongside(T, (t) => {
        const k = t / T
        veil.lid = reduced ? 0 : 0.8 * (k < 0.4 ? ease(k / 0.4) : 1 - ease((k - 0.5) / 0.5))
        if (!told && k >= 0.45) {
          told = true
          onShut?.()
        }
        if (t >= T) veil.lid = 0
      })
    },
    /** The door slides open on a bright hallway, and everything goes white. */
    leave() {
      const from = settle()
      const to = STOPS.door
      const near = { pos: to.pos.clone().add(v(0, 0, 0.55)), yaw: to.yaw, pitch: rad(-2) }
      now.stop = 'door'
      veil.color.set('#ffffff')
      const T = reduced ? 1.2 : 4.6
      return run(T, (t) => {
        const k = t / T
        if (!reduced) {
          between(from, to, smoother(span(k, 0, 0.5)))
          const drift = { pos: pose.pos.clone(), yaw: pose.yaw, pitch: pose.pitch }
          between(drift, near, smoother(span(k, 0.35, 1)))
        } else between(to, to, 1)
        levels.doorHeld = ease(span(k, 0.28, 0.6))
        levels.locked = k < 0.25
        levels.glare = ease(span(k, 0.28, 0.75))
        veil.opacity = ease(span(k, 0.62, 0.98))
        if (t >= T) {
          veil.opacity = 1
          now.mode = 'blank'
          levels.doorHeld = null
          levels.glare = 0
        }
      })
    },
    /** Body storage: out of white, the cold, white again. Leaves the canvas white. */
    freeze() {
      if (motion) {
        const old = motion
        motion = null
        old.done()
      }
      now.mode = 'freeze'
      veil.color.set('#ffffff')
      veil.opacity = 1
      freeze.start({ subject: state.subject || 'UNIT 7-2216', reduced })
      return new Promise((resolve) => (now.freezeDone = resolve))
    }
  }

  // ------------------------------------------------------------------ the TV
  function tvSlides() {
    if (state.tv === 'sponsor') return [tv.sponsor]
    if (state.tv === 'ads') return (state.corp != null && tv.perCorp[state.corp]) || tv.everyone
    return []
  }
  function updateTv(dt) {
    const on = state.power && state.tv !== 'off'
    levels.tv += Math.sign((on ? 1 : 0) - levels.tv) * Math.min(Math.abs((on ? 1 : 0) - levels.tv), dt / 0.35)
    const slides = on ? tvSlides() : []
    if (slides.length) {
      tv.since += dt
      if (slides.length > 1 && tv.since > TV_EVERY) {
        tv.index++
        tv.since = 0
      }
      const wanted = slides[tv.index % slides.length]
      if (wanted !== tv.showing) {
        // a moment of static between pictures, then the picture, painted once
        if (!tv.changing) {
          tv.changing = true
          tv.static = reduced || !tv.showing ? 0 : TV_STATIC
        }
        tv.static -= dt
        if (tv.static > 0) paintStatic(tv.context, Math.random)
        else {
          paintSlide(tv.context, wanted.picture, wanted.label)
          tv.showing = wanted
          tv.changing = false
        }
        tv.texture.needsUpdate = true
      }
      tv.light.lerp(wanted.tone, 1 - Math.exp(-dt * 4))
    } else tv.showing = null
    const flicker = reduced ? 1 : 0.94 + 0.06 * Math.sin(now.t * 13) * Math.sin(now.t * 3.1)
    room.tvScreen.material.color.setScalar(levels.tv * (tv.static > 0 ? 0.7 : 1) * flicker)
    room.lights.tv.color.copy(tv.light)
    room.lights.tv.intensity = 1.5 * levels.tv * flicker
  }
  function nextPicture(index) {
    tv.index = Math.max(0, Math.floor(index))
    tv.since = 0
  }

  // ------------------------------------------------------------------ the lamps
  const vaporLight = new THREE.Color()
  function updateLight(dt) {
    const { lights, glows } = room
    // the warm lamps: the desk's first, then the one over the pillow, each catching with a flutter
    levels.warm += Math.sign(levels.warmTo - levels.warm) * Math.min(Math.abs(levels.warmTo - levels.warm), dt / 2.2)
    const catchOn = (from) => {
      const k = span(levels.warm, from, from + 0.4)
      return reduced || k >= 1 || k <= 0 ? k : k * (0.75 + 0.25 * Math.sin(now.t * 40 + from * 9))
    }
    const desk = catchOn(0.05),
      bedside = catchOn(0.38)
    lights.desk.intensity = 2.1 * desk
    lights.bedside.intensity = 1.5 * bedside
    lights.bounce.intensity = 0.75 * (desk + bedside)
    glows.lampOn.color.setRGB(
      0.1 + 2.2 * Math.max(desk, bedside),
      0.08 + 1.25 * Math.max(desk, bedside),
      0.06 + 0.5 * Math.max(desk, bedside)
    )
    glows.radioDial.color.setRGB(1.2 * levels.warm, 0.7 * levels.warm, 0.4 * levels.warm)

    // the tube: a second of failing to catch, then cold and flat, and now and then a blink
    const wantTube = state.fluorescent && state.power
    if (wantTube && levels.tubeAt < 0) {
      levels.tubeAt = now.t
      levels.blinkAt = now.t + 4 + Math.random() * 5
    }
    if (!wantTube) levels.tubeAt = -1
    let tube = 0
    if (wantTube) {
      tube = reduced ? ease((now.t - levels.tubeAt) / 0.6) : strike((now.t - levels.tubeAt) / 1.15)
      if (!reduced && now.t > levels.blinkAt) {
        const since = now.t - levels.blinkAt
        const twice = levels.blink > 0.5
        tube *= since < 0.07 || (twice && since > 0.16 && since < 0.22) ? 0.3 : 1
        if (since > 0.3) {
          levels.blinkAt = now.t + 3 + Math.random() * 8
          levels.blink = Math.random()
        }
      }
    }
    levels.tube += (tube - levels.tube) * (tube > levels.tube ? 1 : 1 - Math.exp(-dt * 22))
    lights.tube.intensity = 15 * levels.tube
    glows.tube.color.setRGB(0.08 + 2.6 * levels.tube, 0.07 + 2.9 * levels.tube, 0.11 + 3.2 * levels.tube)
    renderer.toneMappingExposure = EXPOSURE * (1 + 0.42 * levels.tube)
    room.rocker.rotation.x = state.fluorescent ? 0.22 : -0.22

    // what's left when all of it is off: the sky's glow, Minerva's screen, the signs
    lights.sky.intensity = 0.16 + 0.2 * levels.warm + 1.25 * levels.tube
    lights.sky.color.set('#5a4d9a').lerp(vaporLight.set('#dfeaff'), levels.tube)
    lights.console.intensity = 0.55 * (reduced ? 1 : 0.9 + 0.1 * Math.sin(now.t * 1.3))
    room.consoleScreen.material.color.setScalar(reduced ? 1 : 0.92 + 0.08 * Math.sin(now.t * 1.3))
    city.neon.intensity = 34

    // the hallway: dim and green-grey when you stand in it, blazing when you leave
    levels.hall += (levels.hallTo - levels.hall) * (1 - Math.exp(-dt * 3))
    lights.hall.intensity = 7 * levels.hall + 60 * levels.glare
    glows.strips.color.setRGB(1.1 + 3 * levels.glare, 1.15 + 3 * levels.glare, 0.95 + 3 * levels.glare)
    glows.glare.opacity = levels.glare
    room.glareSheet.visible = levels.glare > 0.002
    glows.lockLight.color.set(levels.locked ? '#ff3344' : '#3ddc84')
    room.slotCard.visible = state.power
    glows.readerLight.color
      .set(now.stop === 'hall' && !motion ? '#b9a0ff' : '#3ddc84')
      .multiplyScalar(reduced ? 1 : 0.7 + 0.3 * Math.sin(now.t * 2.4))
    glows.detector.color.setScalar(reduced || now.t % 3.2 < 0.12 ? 1 : 0.1)

    // the door and the glass
    const doorTo = levels.doorHeld ?? (state.doorOpen ? 1 : 0)
    levels.door =
      levels.doorHeld != null
        ? doorTo
        : levels.door + Math.sign(doorTo - levels.door) * Math.min(Math.abs(doorTo - levels.door), dt / 1.1)
    room.door.position.x = room.doorHome + room.doorTravel * (levels.doorHeld != null ? levels.door : ease(levels.door))
    levels.glass +=
      Math.sign(levels.glassTo - levels.glass) * Math.min(Math.abs(levels.glassTo - levels.glass), dt / 1.5)
    room.slider.position.z = room.sliderHome + room.sliderTravel * ease(levels.glass)

    vaporLight
      .setRGB(0.5, 0.48, 0.6)
      .multiplyScalar(0.22 + 0.35 * levels.warm + 1.1 * levels.tube)
      .lerp(city.neon.color, 0.12)
  }

  // ------------------------------------------------------------------ the pointer
  function showRim(key, on) {
    for (const hull of hulls[key] ?? []) {
      hull.visible = on
      if (!on) continue
      // (about four pixels wide, whatever the distance)
      const parent = hull.parent
      const scale = parent.getWorldScale(v())
      const margin = 0.0042 * Math.max(0.4, camera.position.distanceTo(parent.getWorldPosition(v())))
      const { size } = hull.userData
      hull.scale.set(
        1 + (2 * margin) / Math.max(size.x * scale.x, 0.004),
        1 + (2 * margin) / Math.max(size.y * scale.y, 0.004),
        1 + (2 * margin) / Math.max(size.z * scale.z, 0.004)
      )
    }
  }
  function setHover(key) {
    if (key === hover) return
    if (hover) showRim(hover, false)
    hover = key
    canvas.style.cursor = key ? 'pointer' : drag.active ? 'grabbing' : ''
    options.onHover?.(key)
  }
  function pick() {
    if (!room || now.mode !== 'world' || !mouse.inside || drag.active || !usableKeys.length) return null
    const targets = usableKeys.flatMap((key) => room.things[key]?.hit ?? [])
    raycaster.setFromCamera(pointerNdc, camera)
    const hits = raycaster.intersectObjects(targets, false)
    return hits.length ? (hits[0].object.userData.keys.find((key) => usableKeys.includes(key)) ?? null) : null
  }
  const drag = { active: false, down: false, x: 0, y: 0, id: null }
  function place(event) {
    const box = canvas.getBoundingClientRect()
    mouse.px = event.clientX - box.left
    mouse.py = event.clientY - box.top
    pointerNdc.set((mouse.px / box.width) * 2 - 1, -(mouse.py / box.height) * 2 + 1)
    mouse.toX = THREE.MathUtils.clamp(pointerNdc.x, -1, 1)
    mouse.toY = THREE.MathUtils.clamp(-pointerNdc.y, -1, 1)
    mouse.inside = true
  }
  function turnBy(yaw, pitch) {
    const limits = STOPS[now.stop]
    look.toYaw = THREE.MathUtils.clamp(look.toYaw + yaw, limits.yawLimit[0], limits.yawLimit[1])
    look.toPitch = THREE.MathUtils.clamp(look.toPitch + pitch, limits.pitchLimit[0], limits.pitchLimit[1])
  }
  const on = {
    pointermove(event) {
      place(event)
      if (drag.down && !drag.active && Math.hypot(event.clientX - drag.x0, event.clientY - drag.y0) > 6) {
        drag.active = true
        setHover(null)
        canvas.style.cursor = 'grabbing'
      }
      if (drag.active) {
        // (you pull the world: dragging right turns you left)
        if (!motion && now.mode === 'world')
          turnBy((event.clientX - drag.x) * 0.0032, (event.clientY - drag.y) * 0.0032)
        drag.x = event.clientX
        drag.y = event.clientY
      } else if (focus && (Math.abs(event.movementX) > 0 || Math.abs(event.movementY) > 0)) focus = null
    },
    pointerdown(event) {
      if (event.button !== 0) return
      place(event)
      Object.assign(drag, {
        down: true,
        active: false,
        x: event.clientX,
        y: event.clientY,
        x0: event.clientX,
        y0: event.clientY,
        id: event.pointerId
      })
      canvas.setPointerCapture?.(event.pointerId)
    },
    pointerup(event) {
      if (!drag.down) return
      const dragged = drag.active
      drag.down = drag.active = false
      canvas.releasePointerCapture?.(event.pointerId)
      canvas.style.cursor = hover ? 'pointer' : ''
      if (dragged || now.mode !== 'world') return
      place(event)
      focus = null
      const key = pick()
      setHover(key)
      if (key) options.onUse?.(key)
      else options.onMiss?.()
    },
    pointercancel() {
      drag.down = drag.active = false
    },
    pointerleave() {
      mouse.inside = false
      mouse.toX = mouse.toY = 0
      if (!focus) setHover(null)
    }
  }
  for (const [type, handler] of Object.entries(on)) canvas.addEventListener(type, handler)

  // ------------------------------------------------------------------ the loop
  let last = 0
  let raf = 0
  const projected = v()
  function frame(time) {
    if (now.disposed) return
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.1, Math.max(0, last ? (time - last) / 1000 : 0))
    last = time
    now.t += dt
    resize()
    renderer.clear()

    if (now.mode === 'freeze') {
      const { veil: white, done } = freeze.update(dt)
      veil.opacity = white
      renderer.toneMappingExposure = EXPOSURE
      renderer.render(freeze.scene, freeze.camera)
      if (done) {
        now.mode = 'blank'
        veil.opacity = 1
        now.freezeDone?.()
        now.freezeDone = null
      }
    } else if (now.mode === 'world') {
      if (motion) {
        const m = motion
        m.t = Math.min(m.T, m.t + dt)
        m.step(m.t)
        if (m.t >= m.T && motion === m) {
          motion = null
          m.done()
        }
      }
      if (moment) {
        const m = moment
        m.t = Math.min(m.T, m.t + dt)
        m.step(m.t)
        if (m.t >= m.T && moment === m) {
          moment = null
          m.done()
        }
      }
      applyPose(dt)
      updateTv(dt)
      updateLight(dt)
      city.update(now.t, {
        reduced,
        pixels: canvas.clientHeight || 900,
        eye: camera.position,
        onFlyby: options.onFlyby && now.mode === 'world' ? flyby : undefined
      })
      const held = now.holdBack ? null : (state.hand ?? STOPS[now.stop].hand)
      hand.hold(held)
      hand.update(dt, { camera, reduced, light: vaporLight })
      room.vape.visible = hand.holding() !== 'vape'
      // what's under the pointer (the view moves under a still pointer, so every frame)
      if (!focus) setHover(pick())
      else if (!usableKeys.includes(focus)) {
        focus = null
        setHover(null)
      }
      for (const key of Object.keys(hulls)) showRim(key, key === hover)
      renderer.render(world, camera)
    }
    veilMaterial.uniforms.opacity.value = veil.opacity
    veilMaterial.uniforms.lid.value = veil.lid
    if (veil.opacity > 0.001 || veil.lid > 0.001 || now.mode === 'blank') {
      if (now.mode === 'blank') veilMaterial.uniforms.opacity.value = 1
      renderer.render(veilScene, veilCamera)
    }
  }

  const ready = build()

  /** Applies whatever the story set, once the scene exists. */
  function apply(changes) {
    if ('corp' in changes && changes.corp !== state.corp) {
      state.corp = changes.corp ?? null
      const lookOf = corps.find((corp) => corp.id === state.corp) ?? null
      paintConsole(consoleScreen.canvas.getContext('2d'), {
        look: lookOf,
        logo: lookOf && consoleScreen.logos[lookOf.id]
      })
      consoleScreen.texture.needsUpdate = true
      nextPicture(0)
    }
    if ('tv' in changes && changes.tv !== state.tv) {
      state.tv = changes.tv ?? 'off'
      nextPicture(0)
    }
    if ('channel' in changes && changes.channel !== state.channel) {
      state.channel = changes.channel
      nextPicture(changes.channel)
    }
    if ('power' in changes) {
      state.power = !!changes.power
      levels.warmTo = state.power ? 1 : 0
      // (set, not played: the lamps are simply on, as when you come back to the room)
      if (!moment) levels.warm = levels.warmTo
    }
    if ('fluorescent' in changes) state.fluorescent = !!changes.fluorescent
    if ('hand' in changes) state.hand = changes.hand ?? null
    if ('doorOpen' in changes) {
      state.doorOpen = !!changes.doorOpen
      if (now.stop !== 'hall') levels.locked = !state.doorOpen
    }
    if ('subject' in changes) state.subject = changes.subject ?? ''
    if ('lying' in changes) {
      if (changes.lying && now.stop !== 'lying') goTo('lying')
      else if (!changes.lying && now.stop === 'lying') goTo('bed')
    }
  }

  return {
    ready,
    /** A pan to a standing place; resolves on arrival. */
    goTo: (name, o) => ready.then(() => (now.disposed ? undefined : goTo(name, o))),
    /** The only things that answer the pointer now. */
    usable(keys) {
      usableKeys = THINGS.filter((key) => (keys ?? []).includes(key))
      if (focus && !usableKeys.includes(focus)) focus = null
      if (room && !focus) setHover(pick())
    },
    /** Any of: power, fluorescent, tv, corp, channel, hand, lying, doorOpen, subject (the name on the freeze's readout). */
    set(changes) {
      ready.then(() => {
        if (!now.disposed) apply(changes)
      })
    },
    /** 'arrive', 'powerOn', 'hit', 'blink', 'leave', 'freeze'. Resolves when it's over. */
    play: (name, o) => ready.then(() => (now.disposed || !MOMENTS[name] ? undefined : MOMENTS[name](o))),
    /** A thing's place on screen (CSS px in the viewport), or null when it's behind you. */
    anchor(key) {
      const mesh = room?.things[key]?.hit[0]
      if (!mesh) return null
      mesh.getWorldPosition(projected).project(camera)
      if (projected.z > 1 || projected.z < -1) return null
      const box = canvas.getBoundingClientRect()
      return { x: box.left + ((projected.x + 1) / 2) * box.width, y: box.top + ((1 - projected.y) / 2) * box.height }
    },
    // ---- beyond the contract: for the keyboard and the gamepad ----
    /** Where you stand now. */
    stop: () => now.stop,
    /** The usable things in front of you, in stepping order. */
    inView() {
      return usableKeys.filter((key) => {
        const mesh = room?.things[key]?.hit[0]
        if (!mesh) return false
        mesh.getWorldPosition(projected).project(camera)
        return projected.z < 1 && Math.abs(projected.x) < 1.05 && Math.abs(projected.y) < 1.05
      })
    },
    /** Moves the highlight to the next usable thing in view (step -1: the one before). Returns its key, or null. */
    focusNext(step = 1) {
      const keys = this.inView()
      const list = keys.length ? keys : usableKeys
      if (!list.length) {
        focus = null
        setHover(null)
        return null
      }
      const at = list.indexOf(focus ?? hover)
      focus = at < 0 ? (step < 0 ? list[list.length - 1] : list[0]) : list[(at + step + list.length) % list.length]
      setHover(focus)
      return focus
    },
    /** Uses the highlighted thing, as a click would. Returns whether there was one. */
    useFocused() {
      if (!hover) return false
      options.onUse?.(hover)
      return true
    },
    /** Looks around, as a drag does (radians: left and up are positive), within the stop's limits. */
    turn(yaw, pitch) {
      if (!motion && now.mode === 'world') turnBy(yaw, pitch)
    },
    dispose() {
      now.disposed = true
      cancelAnimationFrame(raf)
      for (const [type, handler] of Object.entries(on)) canvas.removeEventListener(type, handler)
      if (motion) motion.done()
      if (moment) moment.done()
      now.freezeDone?.()
      motion = moment = null
      canvas.style.cursor = ''
      for (const root of [world, freeze?.scene, veilScene]) if (root) disposeTree(root)
      tv?.texture.dispose()
      consoleScreen?.texture.dispose()
      renderer.dispose()
    }
  }
}

export { PILOT_ADS } from './screens.js'
