// The reel (Koda, 2026-12-20): about 1 min 45 s of the game's own 3D bodies in one continuous take,
// shot with a free, hand-held camera. Not part of the game: a page of its own
// (http://localhost:8080/dev/reel/index.html with `npm run local` running). How to preview and render
// it, how the take runs, and Koda's calls on it: README.md beside this file.
//
// Everything on screen is a function of the time alone, so the same page previews in the browser
// (play, scrub, step) and is rendered frame by frame into a video with no hiccups (shoot.mjs).
//
//   ?size=1920x1080   the picture's size (the preview's default is 1280x720)
//   ?t=12.5           open at this second
//   ?bare             no controls (shoot.mjs uses it)
//   ?music=off        no music, the effects alone
//
// Units: the station art's (a station 14.5 across, the Orbiter 8 7.5 long). The star is at the origin
// and lights everything from there; +z is "up" out of the orbital plane, as the game's map sees it.
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { SHIP_LENGTH } from '@/libs/sprite-types'
import { DOCK_3D } from '@/libs/three-mode'
import { STAR_CLASSES, SPACE } from '@/libs/palette'
import { starTraits, rnd } from '@orbiter8/sdk/traits'
import { disc, position as cellPlace, toIndex } from '@orbiter8/sdk/hex'
import logoFile from '@/components/assets/Orbiter8Logo.svg.vue?raw'
import { NIGHT } from '@/three/stage.js'
import { createSpots } from '@/three/spots.js'
import { createPlanet } from '@/three/bodies/planet.js'
import { createMoon } from '@/three/bodies/moon.js'
import { createStation } from '@/three/bodies/station.js'
import { createShip } from '@/three/bodies/ship.js'
import { SHAPE } from '@/three/ship-fittings.js'
import deckFile from '@/assets/art/observation-deck-frame.svg'
import { soundtrack, wav } from './sound.js'
import { createTown, createCraft } from './town.js'

const params = new URLSearchParams(location.search)
const [WIDTH, HEIGHT] = (params.get('size') ?? '1280x720').split('x').map(Number)
const FPS = 60
const MUSIC = {
  jump: '/audio/music/jumping/BeyondTheSkies.mp3',
  map: '/audio/music/starmap/UnderwaterWorld.mp3',
  discovery: '/audio/music/discovery/ReflectionsInTheWind.mp3'
}

// ---------------------------------------------------------------- small maths

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const clamp01 = (x) => Math.min(1, Math.max(0, x))
const mix = (a, b, t) => a + (b - a) * t
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t) }
const span = (x, from, to) => smooth((x - from) / (to - from))
const easeOut = (x) => 1 - (1 - clamp01(x)) ** 3
const easeIn = (x) => clamp01(x) ** 3
/** 0 to 1 and a little past it before settling: a hand that overshoots what it reaches for. */
const spring = (seconds, quick = 9, bounce = 13) => (seconds <= 0 ? 0 : 1 - Math.exp(-quick * seconds) * Math.cos(bounce * seconds))
/** A handheld camera's wander: smooth, never repeating in twenty seconds, the same every run. */
/** A moment: 1 at `at`, gone `wide` either side. */
const bump = (x, at, wide) => Math.exp(-(((x - at) / wide) ** 2))
const wander = (t, seed) => Math.sin(t * 2.3 + seed) * 0.5 + Math.sin(t * 3.7 + seed * 2.1) * 0.3 + Math.sin(t * 7.9 + seed * 0.7) * 0.2
const Z = v(0, 0, 1)
const polar = (far, turn, z = 0) => v(Math.cos(turn) * far, Math.sin(turn) * far, z)

// ---------------------------------------------------------------- the stage

const canvas = document.getElementById('canvas')
// The picture takes the shape asked for (16:9, or wider): the camera's field of view is up and down,
// so a wider picture sees more to each side. The logos keep their size against its height.
document.documentElement.style.setProperty('--shape', `${WIDTH} / ${HEIGHT}`)
document.documentElement.style.setProperty('--narrow', String((16 / 9) / (WIDTH / HEIGHT)))
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(1)
renderer.setSize(WIDTH, HEIGHT, false)
renderer.setClearColor(0x000000, 1)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
const scene = new THREE.Scene()
scene.background = new THREE.Color(SPACE)
const camera = new THREE.PerspectiveCamera(40, WIDTH / HEIGHT, 0.5, 40000)
const starLight = new THREE.PointLight(0xffffff, 3.2, 0, 0)
const night = new THREE.AmbientLight(NIGHT.color, 0.36)
scene.add(starLight, night, camera)
const spots = createSpots(scene, 3, 4)

const actors = {} // by key
const objects = {} // the game's objects, as the bodies read them (sdk/system.js)
const sprites = {}
const stage = { bodyOf: (key) => actors[key]?.body ?? null, shine: spots.shine, world: scene }

/** One of the game's bodies, placed by the shots. */
function actor(key, object, create) {
  objects[key] = object
  const body = create(object, { objects, stage })
  const sprite = { key, type: object.type, object, orbiting: object.orbiting, position: { x: 0, y: 0 }, telemetry: { rotation: 0 } }
  sprites[key] = sprite
  body.group.visible = false
  scene.add(body.group)
  return (actors[key] = {
    key,
    body,
    sprite,
    scale: 1,
    /** Shows it this frame, at a place (a Vector3), a size (world units per art unit) and a turn about z. */
    put(at, scale = 1, turn = 0) {
      body.group.visible = true
      body.group.position.copy(at)
      body.group.rotation.set(0, 0, turn)
      body.group.scale.setScalar(scale)
      sprite.position.x = at.x
      sprite.position.y = -at.y
      this.scale = scale
    }
  })
}

const SHIP = 7.5 / SHIP_LENGTH
/** A ship, free to point anywhere: `rig` carries the game's ship body, its nose along the rig's -y, its back +z. */
function shipActor(key, fitted) {
  const object = { type: 'ship', fitted }
  const body = createShip(object)
  const rig = new THREE.Group()
  body.group.scale.setScalar(SHIP)
  rig.add(body.group)
  rig.visible = false
  scene.add(rig)
  const side = v()
  const back = v()
  const top = v()
  const basis = new THREE.Matrix4()
  const sprite = { key, object, transit: true, power: 1, spin: 0 }
  return {
    rig,
    body,
    sprite,
    /** Shows it: where, which way its nose points, which way its back faces, and its engines (0 idle to 1 flight). */
    put(at, forward, up = Z, burn = 1) {
      back.copy(forward).normalize().negate()
      side.crossVectors(back, up).normalize()
      top.crossVectors(side, back)
      rig.quaternion.setFromRotationMatrix(basis.makeBasis(side, back, top))
      rig.position.copy(at)
      rig.visible = true
      sprite.transit = burn > 0.5
      sprite.power = burn > 0.5 ? burn : burn > 0 ? 1 : 0
    }
  }
}

// The cast. Classes: 0 Terrestrial, 4 Ice, 6 Gaseous (libs/palette.js PLANET_COLORS).
const earth = actor('earth', { type: 'planet', id: 2, class: 0, size: 12, rings: 0, orbiting: 'star', orbit: { radius: 3000 } }, createPlanet)
const moon = actor('moon', { type: 'moon', id: 21, key: 'moon', size: 6, orbitalPosition: 0, orbiting: 'earth', orbit: { radius: 600 } }, createMoon)
const frost = actor('frost', { type: 'planet', id: 31, class: 4, size: 9, rings: 2, orbiting: 'star', orbit: { radius: 900 } }, createPlanet)
const ember = actor('ember', { type: 'planet', id: 41, class: 5, size: 6, rings: 0, orbiting: 'star', orbit: { radius: 1450 } }, createPlanet)
const dune = actor('dune', { type: 'planet', id: 43, class: 3, size: 8, rings: 0, orbiting: 'star', orbit: { radius: 4300 } }, createPlanet)
const giant = actor('giant', { type: 'planet', id: 44, class: 6, size: 15, rings: 3, orbiting: 'star', orbit: { radius: 6400 } }, createPlanet)
const haven = actor('haven', { type: 'station', id: 31, orbiting: 'frost', yard: true, armory: false, autofactory: true }, createStation)
const station = actor('station', { type: 'station', id: 2, orbiting: 'earth', yard: true, armory: true, autofactory: true }, createStation)
const hero = shipActor('hero', null)
const veteran = shipActor('veteran', { range: 3, rangeLost: 1, baysLost: 1, loadout: { armor: 3, railguns: 2, missiles: 2, pointDefense: 4 } })
const trucker = shipActor('trucker', { range: 2, loadout: { armor: 2, pointDefense: 2 } })
const docked = shipActor('docked', { range: 2, loadout: { armor: 1 } })

// The star itself: a bright ball, its glow and its rays.
const RAYS = 11 // how far across the rays' sheet is, in the star's radii
const sun = (() => {
  const group = new THREE.Group()
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.MeshBasicMaterial({ color: 0xffffff }))
  const sheet = Object.assign(document.createElement('canvas'), { width: 256, height: 256 })
  const ctx = sheet.getContext('2d')
  const fade = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  fade.addColorStop(0, 'rgba(255,255,255,1)')
  fade.addColorStop(0.12, 'rgba(255,255,255,0.85)')
  fade.addColorStop(0.3, 'rgba(255,255,255,0.22)')
  fade.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 256, 256)
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(sheet), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }))
  // Its rays, as the title screen's sun has them (components/title/title-scene.vue): thin spokes painted
  // once on two sheets that face the camera and turn slowly against each other. No cost to speak of.
  const spokes = (lengths, turned) => {
    const SIZE = 1024
    const page = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE })
    const pen = page.getContext('2d')
    pen.translate(SIZE / 2, SIZE / 2)
    pen.globalCompositeOperation = 'lighter'
    lengths.forEach((length, n) => {
      pen.save()
      pen.rotate(((n * 180) / lengths.length + turned) * (Math.PI / 180))
      pen.scale(length, 0.03)
      const spoke = pen.createRadialGradient(0, 0, 0, 0, 0, SIZE / 2)
      // (faint, and dying away gently all the way out: Koda found bright spokes with a plain fade cartoony)
      for (let stop = 0; stop <= 12; stop++) spoke.addColorStop(stop / 12, `rgba(255,255,255,${(0.125 * (1 - smooth(stop / 12)) ** 2).toFixed(4)})`)
      pen.fillStyle = spoke
      pen.beginPath()
      pen.arc(0, 0, SIZE / 2, 0, Math.PI * 2)
      pen.fill()
      pen.restore()
    })
    return new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(page), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }))
  }
  const rays = [spokes(Array(9).fill(1), 0), spokes(Array.from({ length: 9 }, (_, n) => 0.6 + (n % 4) * 0.12), 10)]
  group.add(ball, glow, ...rays)
  scene.add(group)
  return {
    group,
    /** Its class (libs/palette.js STAR_CLASSES) and its radius. */
    set(spectral, radius) {
      const color = STAR_CLASSES[spectral].mid
      ball.material.color.set(color).lerp(new THREE.Color(0xffffff), 0.55)
      ball.scale.setScalar(radius)
      glow.material.color.set(color)
      glow.scale.setScalar(radius * 6)
      for (const sheet of rays) { sheet.material.color.set(color).lerp(new THREE.Color(0xffffff), 0.35); sheet.scale.setScalar(radius * RAYS) }
      starLight.color.set(color)
    },
    /** Its rays at this moment: turning slowly, one sheet against the other, the second one breathing. */
    turn(t) {
      rays[0].material.rotation = t * 0.05
      rays[1].material.rotation = -t * 0.05
      rays[1].material.opacity = 0.75 + 0.25 * Math.sin(t * 0.7)
    }
  }
})()

// The sky: the game's backdrop colours (components/star-map/background-canvas.vue), far away in every
// direction. It follows the camera, so it turns as the camera turns and never slides as it moves.
const sky = (() => {
  const COUNT = 3200
  const position = new Float32Array(COUNT * 3)
  const color = new Float32Array(COUNT * 3)
  const size = new Float32Array(COUNT)
  const tints = ['#af6fff', '#e2d4ff', '#9b78d6', '#ffffff'].map((hex) => new THREE.Color(hex))
  let a = 20261220
  const next = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296 }
  for (let i = 0; i < COUNT; i++) {
    const z = next() * 2 - 1
    const turn = next() * Math.PI * 2
    const flat = Math.sqrt(1 - z * z)
    position.set([Math.cos(turn) * flat, Math.sin(turn) * flat, z], i * 3)
    const bright = 0.4 + 0.6 * next() ** 3
    const tint = tints[Math.floor(next() * tints.length)]
    color.set([tint.r * bright, tint.g * bright, tint.b * bright], i * 3)
    size[i] = 1.4 + 2.2 * next() ** 4
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3))
  geometry.setAttribute('size', new THREE.BufferAttribute(size, 1))
  const material = new THREE.ShaderMaterial({
    depthTest: true, // (they sit at the far end of what the camera sees: anything at all is in front of them)
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    uniforms: { scale: { value: HEIGHT / 720 }, dim: { value: 1 } },
    vertexShader: 'attribute vec3 color; attribute float size; uniform float scale; varying vec3 tint; void main() { tint = color; gl_PointSize = size * scale; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * 1000.0, 1.0); gl_Position.z = gl_Position.w * 0.9999; }',
    fragmentShader: 'uniform float dim; varying vec3 tint; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(tint * dim * smoothstep(1.0, 0.2, d), 1.0); }'
  })
  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false
  points.renderOrder = -100
  scene.add(points)
  return { points, material }
})()

// Streaking stars for the jump: a few far stars drawn out into lines along the ship's way, drifting by
// more than rushing (the blur is space bending as much as speed). Parented to the ship's rig.
const streaks = (() => {
  const COUNT = 130
  const LONG = 2400
  const base = new Float32Array(COUNT * 2 * 3)
  const end = new Float32Array(COUNT * 2)
  let a = 77
  const next = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296 }
  for (let i = 0; i < COUNT; i++) {
    const turn = next() * Math.PI * 2
    const out = 45 + 520 * next() ** 1.3
    const along = next() * LONG
    for (const tip of [0, 1]) {
      base.set([Math.cos(turn) * out, along, Math.sin(turn) * out], (i * 2 + tip) * 3)
      end[i * 2 + tip] = tip
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(base, 3))
  geometry.setAttribute('end', new THREE.BufferAttribute(end, 1))
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { gone: { value: 0 }, length_: { value: 0 }, amount: { value: 0 } },
    vertexShader: `attribute float end; uniform float gone; uniform float length_; varying float tip;
      void main() {
        tip = end;
        vec3 p = position;
        // (the nose is the rig's -y: stars come from ahead and pass behind)
        p.y = mod(p.y + gone, ${LONG.toFixed(1)}) - ${(LONG * 0.72).toFixed(1)} + end * length_;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: 'uniform float amount; varying float tip; void main() { gl_FragColor = vec4(vec3(0.82, 0.76, 1.0) * amount * (1.0 - tip), 1.0); }'
  })
  const lines = new THREE.LineSegments(geometry, material)
  lines.frustumCulled = false
  return { lines, material }
})()

// Going round the sun, faster and faster, the far stars smear sideways: each one drawn out into an arc
// about the way she is turning. They are round the camera, and as far off as the backdrop's.
const spin = (() => {
  const COUNT = 240
  const base = new Float32Array(COUNT * 2 * 3)
  const end = new Float32Array(COUNT * 2)
  let a = 909
  const next = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296 }
  for (let i = 0; i < COUNT; i++) {
    const z = (next() * 2 - 1) * 0.85
    const turn = next() * Math.PI * 2
    const flat = Math.sqrt(1 - z * z)
    for (const tip of [0, 1]) {
      base.set([Math.cos(turn) * flat, Math.sin(turn) * flat, z], (i * 2 + tip) * 3)
      end[i * 2 + tip] = tip
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(base, 3))
  geometry.setAttribute('end', new THREE.BufferAttribute(end, 1))
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { sweep: { value: 0 }, amount: { value: 0 } },
    vertexShader: 'attribute float end; uniform float sweep; varying float tip; void main() { tip = end; float a = end * sweep; vec3 p = vec3(position.x * cos(a) - position.y * sin(a), position.x * sin(a) + position.y * cos(a), position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(p * 1000.0, 1.0); gl_Position.z = gl_Position.w * 0.9999; }',
    fragmentShader: 'uniform float amount; varying float tip; void main() { gl_FragColor = vec4(vec3(0.82, 0.76, 1.0) * amount * (1.0 - tip), 1.0); }'
  })
  const lines = new THREE.LineSegments(geometry, material)
  lines.frustumCulled = false
  lines.visible = false
  scene.add(lines)
  return { lines, material }
})()

// Every star anyone has reached: a patch of the hex map, each star a point of its own colour (sdk/traits.js:
// its class, and how far it sits off the grid). Where the stars are follows the galaxy's two spiral
// arms, as the contracts lay them (contracts/src/galaxy/Spiral.sol: thick with stars on an arm, thin
// between). The star the ship has just reached is one of them, and sits at the origin.
const CELL = 22000 // from one star to the next
const SPIRAL = { rot: 0.6, pitch: 1.25, flare: 0.13, core: 1.4, width: 2.7 } // (within the ranges Spiral.fromSeed rolls)
/** 1 on an arm, falling toward 0 between arms (Spiral.density), for a place in cells. */
function armDensity(x, y) {
  const { rot, pitch, flare, core, width } = SPIRAL
  const radius = Math.hypot(x, y)
  const theta0 = radius <= core ? 0 : (-pitch + Math.sqrt(pitch * pitch - 4 * pitch * flare * (core - radius))) / (2 * pitch * flare)
  let best = Infinity
  for (const arm of [0, 1]) {
    const base = (((Math.atan2(y, x) - rot - arm * Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
    const k = Math.round((theta0 - base) / (Math.PI * 2))
    for (let kk = k - 1; kk <= k + 1; kk++) {
      const theta = base + Math.PI * 2 * kk
      if (theta < 0) continue
      const r = core + pitch * theta * (1 + flare * theta)
      const slope = pitch * (1 + 2 * flare * theta)
      best = Math.min(best, (Math.abs(radius - r) * r) / Math.hypot(r, slope))
    }
    best = Math.min(best, Math.hypot(x - core * Math.cos(rot + arm * Math.PI), y - core * Math.sin(rot + arm * Math.PI)))
  }
  return Math.exp(-0.5 * (best / width) ** 2)
}
const galaxy = (() => {
  const SEED = '0x' + '8'.repeat(64)
  const HERE = toIndex(3, -1)
  const REACH = 62
  const place = (cell) => {
    const [x, y] = cellPlace(cell)
    const { jitter, spectral, size } = starTraits(SEED, cell)
    return { x: (x + jitter[0]) * CELL, y: -(y + jitter[1]) * CELL, spectral, size }
  }
  const here = place(HERE)
  const spots_ = []
  for (const cell of disc(0, REACH)) {
    const [x, y] = cellPlace(cell)
    const turn = Math.atan2(y, x)
    // explored space isn't a neat hexagon: further out some ways than others
    const edge = REACH * (0.84 + 0.07 * Math.sin(turn * 3 + 1) + 0.05 * Math.sin(turn * 5 + 4) + 0.03 * Math.sin(turn * 9))
    if (cell !== HERE && cell !== 0 && (Math.hypot(x, y) > edge || rnd(SEED, cell, 'reel: a star here') > 0.05 + 0.8 * armDensity(x, y) ** 1.3)) continue
    spots_.push(place(cell))
  }
  const positions = new Float32Array(spots_.length * 3)
  const colors = new Float32Array(spots_.length * 3)
  const sizes = new Float32Array(spots_.length)
  spots_.forEach((star, i) => {
    positions.set([star.x - here.x, star.y - here.y, 0], i * 3)
    const color = new THREE.Color(STAR_CLASSES[star.spectral].mid)
    colors.set([color.r, color.g, color.b], i * 3)
    sizes[i] = 2.6 + 3.6 * star.size
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1))
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    uniforms: { scale: { value: HEIGHT / 720 }, shown: { value: 0 } },
    vertexShader: 'attribute vec3 color; attribute float size; uniform float scale; varying vec3 tint; void main() { tint = color; gl_PointSize = size * scale; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float shown; varying vec3 tint; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float core = smoothstep(1.0, 0.25, d); gl_FragColor = vec4(mix(tint, vec3(1.0), core * core * 0.6) * core * 2.6 * shown, 1.0); }'
  })
  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false
  points.visible = false
  // the arms themselves, as a haze behind their stars: a soft patch on every cell an arm passes through
  const hazy = []
  for (const cell of disc(0, REACH)) {
    const [x, y] = cellPlace(cell)
    const thick = armDensity(x, y)
    if (thick > 0.12 && Math.hypot(x, y) < REACH * 0.9) hazy.push(x * CELL - here.x, -y * CELL - here.y, 0, thick)
  }
  const hazeGeometry = new THREE.BufferGeometry()
  hazeGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(hazy.filter((_, i) => i % 4 < 3)), 3))
  hazeGeometry.setAttribute('thick', new THREE.BufferAttribute(new Float32Array(hazy.filter((_, i) => i % 4 === 3)), 1))
  const hazeMaterial = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    uniforms: { perUnit: { value: 0 }, shown: { value: 0 } },
    vertexShader: `attribute float thick; uniform float perUnit; varying float dense; void main() { dense = thick; gl_PointSize = min(${(CELL * 3.4).toFixed(1)} * perUnit, 200.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: 'uniform float shown; varying float dense; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.42, 0.25, 0.8) * dense * 0.055 * shown * smoothstep(1.0, 0.0, d), 1.0); }'
  })
  const haze = new THREE.Points(hazeGeometry, hazeMaterial)
  haze.frustumCulled = false
  haze.visible = false
  haze.renderOrder = -1
  scene.add(haze, points)
  const wide = REACH * 0.84 * CELL
  return { points, material, haze, middle: v(-here.x, -here.y, 0), count: spots_.length, wide }
})()
const GALAXY_MIDDLE = galaxy.middle
// How high the camera is when the picture has gone black: the explored patch's edge is only then
// reaching the sides of the frame, so little of the empty dark beyond it is ever shown.
const GALAXY_WIDE = galaxy.wide * 1.5
const GROUND_TIME = 100000 // the game time the worlds are held at

// The lens: what a real one does to the picture. Soft when it's hunting for focus, dark at the
// corners; a white flash and a fade to black for the cuts that want them.
const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, blur: { value: 0 }, flash: { value: 0 }, black: { value: 0 }, off: { value: 0 }, texel: { value: new THREE.Vector2(1 / WIDTH, 1 / HEIGHT) } },
  vertexShader: 'varying vec2 spot; void main() { spot = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float blur; uniform float flash; uniform float black; uniform float off; uniform vec2 texel; varying vec2 spot;
    void main() {
      // (switched off like an old tube: the picture squashed to a bright line, the line drawn in to a point, gone)
      vec2 size = vec2(1.0 - smoothstep(0.55, 1.0, off), mix(1.0, 0.006, smoothstep(0.0, 0.6, off)));
      vec2 at = (spot - 0.5) / max(size, vec2(0.0001)) + 0.5;
      if (off >= 1.0 || at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
      vec3 color = vec3(0.0);
      float total = 0.0;
      for (int x = -3; x <= 3; x++) for (int y = -3; y <= 3; y++) {
        float weight = 1.0 - length(vec2(float(x), float(y))) / 4.5;
        color += texture2D(tDiffuse, at + vec2(float(x), float(y)) * texel * blur).rgb * weight;
        total += weight;
      }
      color /= total;
      vec2 corner = at - 0.5;
      color *= 1.0 - 0.55 * dot(corner, corner) * 1.6;
      color = mix(color, vec3(1.0), max(flash, 0.85 * smoothstep(0.1, 0.6, off)));
      gl_FragColor = vec4(color * (1.0 - black), 1.0);
    }`
})
// (a shader that divides by nothing leaves a pixel that isn't a number, and the bloom after it smears
// that into a black block: such pixels are put out here, and the brightest ones held to something a blur can take)
const clean = new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 at; void main() { vec3 c = texture2D(tDiffuse, at).rgb; if (!(c.r >= 0.0) || !(c.g >= 0.0) || !(c.b >= 0.0)) c = vec3(0.0); gl_FragColor = vec4(min(c, vec3(24.0)), 1.0); }'
})
const target = new THREE.WebGLRenderTarget(WIDTH, HEIGHT, { type: THREE.HalfFloatType, samples: 4 })
const composer = new EffectComposer(renderer, target)
composer.setPixelRatio(1)
composer.setSize(WIDTH, HEIGHT)
const bloom = new UnrealBloomPass(new THREE.Vector2(WIDTH, HEIGHT), 0.4, 0.6, 0.9)
composer.addPass(new RenderPass(scene, camera))
composer.addPass(clean)
composer.addPass(bloom)
composer.addPass(lens)
composer.addPass(new OutputPass())

// ---------------------------------------------------------------- the take

// One camera, never cut: out through the station's window as the sun comes up, down to a town on the
// world below, up again behind a little craft to the station as an Orbiter 8 docks, under her wing
// to the sun and through the jump, and then up and out until the whole of explored space is in view.
// Big, small, big, small, and biggest last.
//
// Where things are. The star is at the origin and lights everything. Earth's sunrise is seen from
// its night side: `dir(degrees)` is a direction from Earth's middle, 0 straight away from the sun,
// 90 the edge the sun rises over.
const rad = (degrees) => (degrees * Math.PI) / 180
const dir = (degrees) => v(Math.cos(rad(degrees)), Math.sin(rad(degrees)), 0)
const EARTH = v(3000, 0, 0)
const EARTH_SIZE = 13
const GROUND = 130 // Earth's radius
const ORBIT = 250 // the station's, from Earth's middle
const SITE = 83 // where the town is: still night, and morning not far off
const UP = dir(SITE) // up, in the town
const TOWN = EARTH.clone().addScaledVector(UP, GROUND - 0.05)
const EAST = dir(SITE + 90) // along the ground, toward the sun
const STATION = EARTH.clone().addScaledVector(dir(111), ORBIT)
const PAD_TURN = Math.atan2(-Math.cos(rad(111)), Math.sin(rad(111))) // pad 0 faces away from the sun; ships at it point away from Earth
const EARTHWARD = dir(111).negate() // from the station
const HULL = SHAPE.hull * 7.5 // the fuselage's radius
const DOCKED = DOCK_3D.face + DOCK_3D.gap + HULL // a docked ship's middle, from the station's
const CLAMP = { out: 2, from: 7, shut: 0.45, open: 0.05, lit: 0.12 } // as three/bodies/ship.js works the clamp
const ROLL = { done: 3, from: 14 }
// (the world is too close to fit in the window: the camera looks `rise` above its middle, at the edge the sun comes up over)
const DECK = { wide: 9.4, back: 3.5, rise: 76, sign: [2.56, 1.45] } // (sign: the market's, from the window's middle: right, up) // the deck's picture, and how far behind its window the camera starts

/** A pad's directions: straight out from the station, and along the pad (the way a docked ship points). */
function pad(degrees, turn = PAD_TURN) {
  const a = turn - (degrees * Math.PI) / 180
  return { out: v(Math.cos(a), Math.sin(a), 0), along: v(-Math.sin(a), Math.cos(a), 0) }
}
const { out: OUT, along: ALONG } = pad(0)

/** A ship at a pad, `away` from where it sits docked and `aft` short of it: placed, rolled belly in, clamped and lit, as the game docks one. */
function dock(ship, degrees, away, burn = 0, host = station, center = STATION, turn = PAD_TURN, aft = 0) {
  const { out, along } = pad(degrees, turn)
  const roll = (1 - span(away, ROLL.done, ROLL.from)) * (Math.PI / 2)
  const at = center.clone().addScaledVector(out, DOCKED + away).addScaledVector(along, aft)
  ship.put(at, along, Z.clone().multiplyScalar(Math.cos(roll)).addScaledVector(out, Math.sin(roll)), burn)
  const reach = 1 - span(away, CLAMP.out, CLAMP.from)
  if (reach > 0 && Math.abs(aft) < 1) {
    host.body.setClamp?.(degrees, {
      reach: DOCK_3D.face + DOCK_3D.gap * reach,
      grip: HULL,
      deep: HULL * 1.15,
      open: span(away, CLAMP.open, CLAMP.shut),
      lit: 1 - span(away, 0, CLAMP.lit)
    })
  }
  // the station's two lamps, from either side of the pad, crossing on the ship
  const lit = (1 - span(away, 6, 16)) * (1 - span(Math.abs(aft), 4, 30))
  if (lit > 0) {
    for (const side of [1, -1]) {
      spots.shine({
        from: center.clone().addScaledVector(out, DOCK_3D.face).addScaledVector(along, 4.5 * side).add(v(0, 0, 5)),
        at: at.clone().addScaledVector(along, -1.6 * side),
        reach: away + 14,
        strength: 1.7 * lit,
        color: 0xeef3ff,
        angle: 0.3,
        first: ship === hero,
        shadow: true
      })
    }
  }
  return at
}

// The other star's system: four worlds, and a station at the one the ship makes for.
const FROST = polar(2600, 3.12)
const HAVEN = FROST.clone().add(v(170, -120, 0))
const FAR_WORLDS = [
  [ember, polar(1450, 5.2), 5],
  [frost, FROST, 8],
  [dune, polar(4300, 1.1), 7],
  [giant, polar(6400, 4.1), 15]
]
function away() {
  sun.set('B', 250)
  for (const [world, at, size] of FAR_WORLDS) world.put(at, size)
  haven.put(HAVEN, 1, 0.6)
  dock(docked, 240, 0, 0, haven, HAVEN, 0.6)
}

// The ship's way in to the new star: down from far out, round it close, then off toward Frost and its
// station. `along(seconds)` is how far along that way it is, fast at first and slowing all the time.
const WAY_IN = new THREE.CatmullRomCurve3([polar(7600, 0.36), polar(3200, 0.6), polar(980, 1.2), polar(830, 1.95), polar(1250, 2.7), polar(1900, 3.0), HAVEN.clone().add(v(260, 60, 0)), HAVEN.clone().add(v(40, 14, 0))], false, 'centripetal')
const WAY_LONG = WAY_IN.getLength()
const along = (seconds) => 0.985 * (1 - Math.exp(-0.72 * Math.max(0, seconds)))
const PASS = 1.75 // seconds after the leap: overtaking another Orbiter 8
const MEETING = 2.3 // seconds after the leap: another, coming the other way, goes over the top of her
const LIFT = 2.6 // seconds after the leap: the camera lets go of the wing

/** The hero on its way in, `seconds` after the leap; and the ship it overtakes. Returns its place and heading. */
function arrive(seconds) {
  const far = along(seconds)
  const at = WAY_IN.getPointAt(far)
  const way = WAY_IN.getTangentAt(far)
  // banking into the turn round the star
  const bank = 0.55 * bump(seconds, 1.7, 0.8)
  const up = Z.clone().multiplyScalar(Math.cos(bank)).addScaledVector(v().crossVectors(way, Z).normalize(), -Math.sin(bank))
  hero.put(at, way, up, seconds < 2.4 ? 1 : 0.75)
  // the other ship: on the same way, slower, so the hero screams past it on the camera's side. (How far
  // ahead it is is set here directly: seen coming from far off, alongside for a moment, then gone behind.)
  const since = seconds - PASS
  const other = far - (70 * since + 900 * since ** 3) / WAY_LONG
  if (other > 0 && other < 1 && Math.abs(since) < 1.2) {
    const heading = WAY_IN.getTangentAt(other)
    const beside = v().crossVectors(heading, Z).normalize()
    veteran.put(WAY_IN.getPointAt(other).addScaledVector(beside, 17).add(v(0, 0, 2)), heading, Z, 1)
  }
  // and one coming the other way, from the planet back to the star, right over the top of her just
  // before the camera lets go: it's a busy lane. (Placed the same way: seen coming, then over and gone.)
  const until = seconds - MEETING
  const oncoming = far - (200 * until + 1300 * until ** 3) / WAY_LONG
  if (oncoming > 0 && oncoming < 1 && Math.abs(until) < 0.9) {
    trucker.put(WAY_IN.getPointAt(oncoming).addScaledVector(up, 6.5), WAY_IN.getTangentAt(oncoming).negate(), Z, 1)
  }
  return { at, way }
}

// The reel opens on the logos, on black: they slide off, and the picture comes up. This long before the take begins.
const INTRO = 4.2
// When things happen (seconds). The later ones follow from how long the flight to the sun takes.
const T = {
  push: 1.2, // the camera starts back from the market's sign, on its way round to the window
  window: 9.5, // and goes through it
  site: 18.5, // over the town
  launch: 25, // the little craft goes up
  arrive: 32.5, // and reaches the station; the camera leaves it there and starts round the station
  inbound: 37, // the Orbiter 8 is seen on her way in, far off
  zoom: 39.5, // the camera's operator pushes in on her
  meet: 45, // she is off her pad
  reach: 47.5, // the clamp's arms are out for her: the camera starts down and under the station toward her
  clamp: 52, // the clamp shuts, and she loads
  undock: 59, // loaded: the clamp lets go, and the camera is under her wing
  fly: 62.5 // she is clear, and flies
}
// (and the take's first two seconds are on the market's sign, before the camera backs away from it)
for (const each of Object.keys(T)) T[each] += INTRO + (each === 'push' ? 0 : 2)

// From the station to the sun, once round it close, and away: one curve, and a table of how far
// along it she is at each moment (slow off the pad, then a steady burn, then the jump's rush).
const FLIGHT = (() => {
  const from = STATION.clone().addScaledVector(OUT, DOCKED + 18.2)
  const points = [from, from.clone().addScaledVector(ALONG, 140), v(2700, 760), v(2450, 900), v(2000, 950), v(1300, 900), v(600, 840)]
  const ROUND = 820
  for (let a = 90; a <= 720; a += 30) points.push(polar(ROUND, rad(a)))
  const last = rad(720)
  const off = v(-Math.sin(last), Math.cos(last), 0)
  for (const far of [700, 4000, 16000, 34000]) points.push(polar(ROUND, last).addScaledVector(off, far))
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal')
  curve.arcLengthDivisions = 3000
  const long = curve.getLength()
  // where on it she meets the sun's circle, and where she leaves it
  let enter = 0
  let leave = 0
  for (let i = 0, turned = 0, before = null; i <= 6000 && !leave; i++) {
    const at = curve.getPointAt(i / 6000)
    if (!enter && at.x <= 0) enter = i / 6000
    if (enter && before) {
      turned += Math.atan2(before.x * at.y - before.y * at.x, before.dot(at))
      if (turned >= rad(626)) leave = i / 6000
    }
    before = at
  }
  const STEP = 1 / 120
  // (she is a big ship: a long time getting up to speed; faster all the way round the sun; then the jump)
  const cruise = (t) => 30 + 1120 * smooth((t - T.fly - 0.3) / 6.5)
  let far = 0
  let t = T.fly
  while (far < enter * long) far += cruise((t += STEP)) * STEP
  const sling = t
  const slung = (at) => cruise(at) + 1500 * smooth((at - sling) / 5)
  while (far < leave * long) far += slung((t += STEP)) * STEP
  const warp = t - 0.2
  const leap = warp + 5
  const speed = (at) => slung(at) + 5200 * easeIn((at - warp) / (leap - warp))
  const table = [0]
  for (let i = 1; T.fly + i * STEP <= leap + 0.5; i++) table.push(table[i - 1] + speed(T.fly + i * STEP) * STEP)
  return {
    sling,
    warp,
    leap,
    /** Her place, heading and back at a time. */
    at(time) {
      const i = Math.max(0, (time - T.fly) / STEP)
      const low = Math.min(table.length - 2, Math.floor(i))
      const u = Math.min(0.9995, mix(table[low], table[low + 1], Math.min(1, i - low)) / long)
      const at = curve.getPointAt(u)
      const way = curve.getTangentAt(u)
      // she banks into her long turn for the sun, heavily; and leans her belly to the star as she goes round it
      const reach = 90 / long
      const turning = curve.getTangentAt(Math.max(0, u - reach)).cross(curve.getTangentAt(Math.min(1, u + reach))).z
      const bank = Math.max(-0.45, Math.min(0.45, turning * 1.1)) * span(time, T.fly + 0.5, T.fly + 3) * (1 - span(time, sling - 2.5, sling - 0.8))
      const lean = 0.6 * span(time, sling - 0.8, sling + 0.9) * (1 - span(time, warp - 0.9, warp + 0.4))
      const round = at.clone().setZ(0).normalize()
      const inside = v().crossVectors(Z, way).normalize()
      const up = Z.clone().multiplyScalar(Math.cos(bank)).addScaledVector(inside, Math.sin(bank))
      return { at, way, up: up.multiplyScalar(Math.cos(lean)).addScaledVector(round, Math.sin(lean)).normalize() }
    }
  }
})()
T.sling = FLIGHT.sling // she reaches the sun
T.warp = FLIGHT.warp // the stars begin to streak
T.leap = FLIGHT.leap // the flash, and another star
T.lift = T.leap + LIFT // the camera lets go of the wing and rises
T.logos = T.lift + 10.4
export const DURATION = T.logos + 7.6

// ---------------------------------------------------------------- the reel's own props

const extras = [] // hidden at the start of every frame, shown by whatever needs them

// The observation deck (assets/art/observation-deck-frame.svg, the title screen's): a flat picture
// with a hole where its window is. Its window's middle is the picture's own origin.
const deck = (() => {
  const tall = (DECK.wide * 1200) / 1920
  const geometry = new THREE.PlaneGeometry(DECK.wide, tall).translate((-(961.5 - 960) / 1920) * DECK.wide, (-(600 - 513.5) / 1200) * tall, 0)
  const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, color: 0x000000 })
  // the floor (the picture below its window's sill) can be dimmed: the room is darker before the sun is up
  // and the sun's glare (a shaft on the glass, a pool of light on the floor) is a second picture, shown as the sun comes up
  const floorLight = { value: 1 }
  const glare = { value: 0 }
  const sunlit = { value: null }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { floorLight, glare, sunlit })
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float floorLight; uniform float glare; uniform sampler2D sunlit;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n#ifdef USE_MAP\ndiffuseColor = mix(diffuseColor, texture2D(sunlit, vMapUv), glare);\ndiffuseColor.rgb *= mix(floorLight, 1.0, smoothstep(0.31, 0.34, vMapUv.y));\n#endif')
  }
  const mesh = new THREE.Mesh(geometry, material)
  mesh.renderOrder = 50
  mesh.frustumCulled = false
  scene.add(mesh)
  extras.push(mesh)
  const picture = new Image()
  const painted = (image) => {
    const sheet = Object.assign(document.createElement('canvas'), { width: 3840, height: 2400 })
    sheet.getContext('2d').drawImage(image, 0, 0, 3840, 2400)
    const map = new THREE.CanvasTexture(sheet)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    return map
  }
  picture.onload = () => { sunlit.value = painted(picture) }
  picture.src = deckFile
  // (the picture without its glare: the same file, less the two shapes that draw it)
  fetch(deckFile).then((response) => response.text()).then((art) => {
    const dark = new Image()
    dark.onload = () => {
      material.map = painted(dark)
      material.color.set(0xffffff)
      material.needsUpdate = true
    }
    const plain = art.replace(/<path d="M378,225 [^>]*clip-path="url\(#win\)"\/>/, '').replace(/<ellipse cx="602" cy="842"[^>]*\/>/, '')
    if (plain.length === art.length) console.error('the deck picture has no glare to take out')
    dark.src = URL.createObjectURL(new Blob([plain], { type: 'image/svg+xml' }))
  })
  // the wall goes on past the picture's edges, dark, in case the camera sees over them
  for (const [x, y, wide, high] of [[0, tall, DECK.wide * 3, tall], [0, -tall, DECK.wide * 3, tall], [DECK.wide, 0, DECK.wide, tall], [-DECK.wide, 0, DECK.wide, tall]]) {
    const more = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.MeshBasicMaterial({ color: 0x090714, transparent: true, depthWrite: false, depthTest: false })) // (transparent only so it is drawn with the picture, after the stars)
    more.position.set(x + (-(961.5 - 960) / 1920) * DECK.wide, y + (-(600 - 513.5) / 1200) * tall, 0)
    more.renderOrder = 50
    more.frustumCulled = false
    mesh.add(more)
  }
  // the market's sign again, drawn much finer, over the picture's own: the take opens close on it
  const SIGN = [1347, 142, 275, 154] // in the picture: left, top, wide, tall
  const signMaterial = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, opacity: 0 })
  const sign = new THREE.Mesh(new THREE.PlaneGeometry((SIGN[2] / 1920) * DECK.wide, (SIGN[3] / 1200) * tall), signMaterial)
  sign.position.set(((SIGN[0] + SIGN[2] / 2 - 961.5) / 1920) * DECK.wide, ((513.5 - SIGN[1] - SIGN[3] / 2) / 1200) * tall, 0)
  sign.renderOrder = 51
  sign.frustumCulled = false
  mesh.add(sign)
  picture.addEventListener('load', () => {
    const sheet = Object.assign(document.createElement('canvas'), { width: SIGN[2] * 8, height: SIGN[3] * 8 })
    sheet.getContext('2d').drawImage(picture, ...SIGN, 0, 0, sheet.width, sheet.height)
    signMaterial.map = new THREE.CanvasTexture(sheet)
    signMaterial.map.colorSpace = THREE.SRGBColorSpace
    signMaterial.map.anisotropy = 8
    signMaterial.opacity = 1
    signMaterial.needsUpdate = true
  })
  const basis = new THREE.Matrix4()
  return {
    /** Its window's middle, the way out through it, which way is up, and how bright its floor is (1 as drawn), and how much of the sun's glare shows. */
    put(at, forward, up, floor = 1, sun = 1) {
      floorLight.value = floor
      glare.value = sun
      mesh.quaternion.setFromRotationMatrix(basis.makeBasis(v().crossVectors(forward, up), up, forward.clone().negate()))
      mesh.position.copy(at)
      mesh.visible = true
    }
  }
})()

const { group: town, light: townLight } = createTown()
scene.add(town)
extras.push(town)
townLight.up.value.copy(UP)
townLight.dawn.value.copy(EAST)
town.position.copy(TOWN)
town.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(EAST, v().crossVectors(UP, EAST), UP))

const lander = createCraft()
const flyers = [createCraft(), createCraft(), createCraft()]
// The station's own traffic is all above it, where the game's map sees it; from the side that looks
// lopsided, so a few more go round beneath: [how far out, how far across, the path's turn, how far below, where it starts, radians a second].
const UNDER = [[12, 8, 0.4, 3.2, 0.5, 0.11], [17, 11, 1.9, 5.5, 2.6, -0.08], [10.5, 9, 3.1, 4.4, 4.4, 0.13], [18.5, 9, 5.0, 6.5, 1.3, 0.07], [14, 12, 2.5, 2.6, 5.6, -0.1]]
const lowFlyers = UNDER.map(() => createCraft())
for (const craft of [lander, ...flyers, ...lowFlyers]) {
  scene.add(craft.group)
  extras.push(craft.group)
}

// The dust the launch kicks up: a ring on the pad, widening and gone.
const dust = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 48), new THREE.MeshBasicMaterial({ color: 0xfff0d0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))
dust.position.copy(TOWN).addScaledVector(UP, 0.08)
dust.quaternion.copy(town.quaternion)
scene.add(dust)
extras.push(dust)

// Earth's cities, on its dark side: small warm lights, in clusters, on its land. They are found on the
// planet's own map once that is painted (land is whatever isn't sea-blue or ice-white), and ride on its ground.
let cities = null
function lightCities() {
  if (cities) return
  let ground = null
  earth.body.group.traverse((each) => { if (each.isMesh && each.material.map?.image?.getContext && Math.abs(each.scale.x - 1) < 1e-6) ground = each })
  if (!ground) return
  const sheet = ground.material.map.image
  const pixels = sheet.getContext('2d').getImageData(0, 0, sheet.width, sheet.height).data
  let a = 1969
  const next = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296 }
  // (three's ball: u goes round it, v from its bottom to its top)
  const land = (u, v_) => {
    const i = (Math.min(sheet.height - 1, Math.floor((1 - v_) * sheet.height)) * sheet.width + Math.floor((((u % 1) + 1) % 1) * sheet.width)) * 4
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]]
    return !(b > r + 12 && b > g) && r + g + b < 640
  }
  const places = []
  for (let city = 0; city < 400 && places.length < 2400; city++) {
    const [u, v_] = [next(), 0.2 + 0.6 * next()]
    if (!land(u, v_)) continue
    const big = 3 + Math.floor(34 * next() ** 3)
    for (let i = 0; i < big; i++) {
      const [lu, lv] = [u + (next() - 0.5) * 0.022 * Math.sqrt(big / 8), v_ + (next() - 0.5) * 0.02 * Math.sqrt(big / 8)]
      if (!land(lu, lv)) continue
      const [round, down] = [lu * Math.PI * 2, (1 - lv) * Math.PI]
      places.push(-Math.cos(round) * Math.sin(down) * 10.03, Math.cos(down) * 10.03, Math.sin(round) * Math.sin(down) * 10.03)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(places), 3))
  cities = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { scale: { value: HEIGHT / 720 } },
    vertexShader: 'uniform float scale; varying float dark; void main() { vec4 world = modelMatrix * vec4(position, 1.0); vec3 out_ = normalize(mat3(modelMatrix) * position); dark = smoothstep(0.02, -0.18, dot(out_, normalize(-world.xyz))); vec4 seen = viewMatrix * world; gl_PointSize = clamp(500.0 / -seen.z, 1.3, 2.6) * scale; gl_Position = projectionMatrix * seen; }',
    fragmentShader: 'varying float dark; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.8, 0.5) * 1.1 * dark * smoothstep(1.0, 0.2, d), 1.0); }'
  }))
  ground.add(cities)
}

/** Earth's clouds: thinned away as the camera comes down through them, so the town isn't lost under one. */
let cloudsOfEarth = null
function thinClouds(height) {
  if (!cloudsOfEarth) earth.body.group.traverse((each) => { if (each.isMesh && Math.abs(each.scale.x - 1.012) < 1e-6) cloudsOfEarth = each })
  if (cloudsOfEarth) cloudsOfEarth.material.opacity = span(height, 5, 60)
}

// ---------------------------------------------------------------- where everything is, at a time

// (the station is going round: the sun's edge shows over the world's at about 30 degrees, and all of it by 37)
const deckTurn = (t) => 24 + 1.15 * (t - INTRO)
/** The station's deck in the opening: where the camera stands, the way out through the window, and up. */
function deckAt(t) {
  const turn = deckTurn(t)
  const out = dir(turn)
  const stand = EARTH.clone().addScaledVector(out, ORBIT)
  // (the window faces the edge of the world the sun comes up over, not its middle)
  const edge = dir(turn + 90)
  const forward = EARTH.clone().addScaledVector(edge, DECK.rise).sub(stand).normalize()
  return { stand, forward, up: edge.addScaledVector(forward, -edge.dot(forward)).normalize() }
}

/** The little craft: on its pad, nose up, then up to the station and over it. Its place and heading. */
const CLIMB = [TOWN.clone().addScaledVector(UP, 0.26), TOWN.clone().addScaledVector(UP, 90), STATION.clone().addScaledVector(EARTHWARD, 16).addScaledVector(OUT, -5).add(v(0, 0, 7))]
function landerAt(t) {
  const u = smooth((t - T.launch) / (T.arrive - T.launch))
  const at = CLIMB[0].clone().multiplyScalar((1 - u) ** 2).addScaledVector(CLIMB[1], 2 * u * (1 - u)).addScaledVector(CLIMB[2], u * u)
  // (it doesn't stop at the station: over the rim and on about its business)
  const on = Math.max(0, t - (T.arrive - 1.5))
  return at.addScaledVector(v().subVectors(CLIMB[2], CLIMB[1]).normalize().addScaledVector(OUT, -0.5), (4 * on * on) / (1 + on))
}

// The hero's way in to the station: round the world, low over it, and up to stand off her pad.
const WAY_HOME = (() => {
  const off = STATION.clone().addScaledVector(OUT, DOCKED + 15)
  const round = (degrees, far) => EARTH.clone().addScaledVector(dir(degrees), far)
  const curve = new THREE.CatmullRomCurve3([round(8, 200), round(38, 176), round(66, 164), round(86, 166), round(96, 184), off.clone().addScaledVector(ALONG, -38), off.clone().addScaledVector(ALONG, -14), off], false, 'centripetal')
  curve.arcLengthDivisions = 1000
  return curve
})()
// (Her main engines die down and go out well short of the station: she coasts in, and is never under
// main power near the port.)
/** The hero coming in, before she is off her pad: her place, heading and back (she banks into her turn up from the world). */
function heroInbound(t) {
  const u = 1 - (1 - clamp01((t - T.inbound) / (T.meet - T.inbound))) ** 2.2
  const way = WAY_HOME.getTangentAt(u)
  const turning = WAY_HOME.getTangentAt(Math.max(0, u - 0.04)).cross(WAY_HOME.getTangentAt(Math.min(1, u + 0.04))).z
  const bank = Math.max(-0.5, Math.min(0.5, turning * 1.2)) * (1 - span(u, 0.9, 1))
  const inside = v().crossVectors(Z, way).normalize()
  return { at: WAY_HOME.getPointAt(u), way, up: Z.clone().multiplyScalar(Math.cos(bank)).addScaledVector(inside, Math.sin(bank)), burn: u < 0.7 ? mix(1, 0.51, span(u, 0.56, 0.7)) : 0 }
}

/** The hero at her pad: how far off it, how far short of it, and her engines. */
function heroDocking(t) {
  if (t < T.undock) {
    const gap = mix(15, 0.75, easeOut(((t - T.meet) / (T.clamp - T.meet)) * 0.98))
    return { gap: t < T.clamp + 0.2 ? gap : mix(0.75, 0, span(t, T.clamp + 0.2, T.clamp + 1.15)), burn: 0 }
  }
  // loaded: the clamp lets go, she slides out, rolls level and lights her engines
  const u = clamp01((t - T.undock) / (T.fly - T.undock))
  return { gap: 16 * easeIn(u) + 2.2 * u, burn: u > 0.7 ? 1 : 0 }
}

/** Puts everything where it is at a time. Returns where the hero is (after she's clear of the station). */
function world(t) {
  if (t >= T.leap) {
    away()
    return arrive(t - T.leap)
  }
  sun.set('G', 190)
  earth.put(EARTH, EARTH_SIZE)
  moon.put(EARTH.clone().add(v(-520, 300, 60)), 15)
  if (t < T.window + 0.4) {
    const { stand, forward, up } = deckAt(t)
    // (the floor is half as bright until the sun shows over the world from where the station is, and brightens as it rises)
    deck.put(stand.clone().addScaledVector(forward, DECK.back), forward, up, mix(0.5, 1, span(deckTurn(t), 30, 37.5)), span(deckTurn(t), 31.5, 36.5))
    // traffic outside the glass, crossing slowly
    flyers.forEach((craft, i) => {
      const way = i % 2 ? -1 : 1
      const at = stand.clone().addScaledVector(forward, 46 + 21 * i).addScaledVector(up, [-9, 8, 15][i]).addScaledVector(Z, way * (-34 + 5.5 * t + 9 * i))
      craft.put(at, Z.clone().multiplyScalar(way), up, 0.65)
      craft.burn(0)
    })
  }
  if (t > T.window && t < T.arrive + 5) {
    town.visible = true
    const since = t - T.launch
    const at = landerAt(t)
    const way = since > 0.02 ? v().subVectors(landerAt(t + 0.02), landerAt(t - 0.02)).normalize() : UP
    lander.put(at, way, since > 0 ? Z.clone().lerp(EAST, 1 - span(since, 1, 5)) : EAST, 0.36)
    const fire = since < -0.9 ? 0 : since < 0 ? 0.25 * span(since, -0.9, -0.1) : mix(1.4, 0.8, span(since, 0, 3)) * (1 - span(since, T.arrive - T.launch - 3.4, T.arrive - T.launch - 2.2))
    // (it coasts the last of the way to the station, engines off; its flame lights the town; and it climbs out of the world's shadow into the sun)
    townLight.flame.value = fire
    townLight.flameAt.value.copy(at).addScaledVector(way, -0.5)
    lander.light.up.value.copy(UP)
    lander.light.dawn.value.copy(EAST)
    lander.light.day.value = span(since, 0.5, 2.6)
    lander.burn(fire, t)
    if (since > 0 && since < 1.6) {
      dust.visible = true
      dust.scale.setScalar(1 + 5 * easeOut(since / 1.6))
      dust.material.opacity = 0.7 * (1 - since / 1.6) ** 2
    }
  }
  if (t > T.launch - 1 && t < T.fly + 8) {
    station.put(STATION, 1, PAD_TURN)
    dock(docked, 120, 0)
    lowFlyers.forEach((craft, i) => {
      const [far, across, turn, below, start, pace] = UNDER[i]
      const lap = start + pace * t
      const place = (at) => v(Math.cos(at) * far, Math.sin(at) * across, 0).applyAxisAngle(Z, turn)
      craft.put(STATION.clone().add(place(lap)).add(v(0, 0, -below)), place(lap + 0.01 * Math.sign(pace)).sub(place(lap)), Z, 0.5)
      craft.burn(0)
    })
  }
  if (t >= T.fly) {
    const flight = FLIGHT.at(t)
    hero.put(flight.at, flight.way, flight.up, 1)
    return flight
  }
  if (t > T.inbound) {
    if (t < T.meet) {
      const inbound = heroInbound(t)
      hero.put(inbound.at, inbound.way, inbound.up, inbound.burn)
      return inbound
    }
    const { gap, burn } = heroDocking(t)
    return { at: dock(hero, 0, gap, burn), way: ALONG }
  }
  return null
}

// ---------------------------------------------------------------- the camera

/**
 * The view from the camera under the hero's wing, in the world: out past the pod, behind and below, so
 * the belly and the way ahead are both in it. `aside`: how far it looks off to the side it's on (0 straight ahead).
 */
function wing(aside = 0) {
  hero.rig.updateMatrixWorld(true)
  const m = hero.rig.matrixWorld
  // (the rig's +x is the ship's left: the camera is on the right wing, looking across her at what she turns round)
  return { at: v(-6.6, 4.6, -2.3).applyMatrix4(m), look: v(-4 + 50 * aside, -60 + 30 * aside, 1 - 9 * aside).applyMatrix4(m), up: v(0, 0, 1).transformDirection(m) }
}

const RAIL = (() => {
  const [x, y] = DECK.sign
  // (a picture wider than 16:9 sees more to each side: the camera keeps nearer the deck's picture
  // so that it still fills the frame from side to side)
  const near = Math.min(1, 1.9 / (WIDTH / HEIGHT))
  const back = DECK.back * near
  const curve = new THREE.CatmullRomCurve3([v(x, y, 2 * near), v(x * 0.8, y * 0.6, 2.8 * near), v(x * 0.35, y * 0.12, 3.45 * near), v(0, 0, back), v(0, 0, 2.4 * near), v(0, 0, 0), v(0, 0, -6), v(0, 0, -16)], false, 'centripetal')
  curve.arcLengthDivisions = 800
  const lengths = curve.getLengths(800)
  // (how far along it the standing place and the window are: where it comes nearest each)
  const nearest = (to) => { let best = 0; for (let i = 0; i <= 800; i++) if (curve.getPointAt(i / 800).distanceTo(to) < curve.getPointAt(best / 800).distanceTo(to)) best = i; return (best / 800) * lengths[800] }
  return { curve, long: lengths[800], stand: nearest(v(0, 0, back)), window: nearest(v(0, 0, 0)) }
})()

// Each stretch of the take has its own idea of where the camera is; between stretches the camera
// moves from one to the next. A view: where it is, what it looks at, which way is up, its lens
// (degrees), and how much its operator's hands move.
// A lens (degrees, up and down) that sees no more side to side than it would in a 16:9 picture, by
// `amount` (0 to 1): the deck's picture ends just past a 16:9 frame while the camera turns to the window.
const narrowed = (fov, amount) => {
  const wide = Math.max(1, (WIDTH / HEIGHT) / (16 / 9)) ** amount
  return (2 * Math.atan(Math.tan(rad(fov / 2)) / wide) * 180) / Math.PI
}
const VIEWS = [
  // on the deck: close on the market's sign, back from it and round to face the window, and out
  // through the glass, all on one rail (RAIL, in the deck's own measure: right, up, back from the glass)
  (t) => {
    const { stand, forward, up } = deckAt(t)
    const right = v().crossVectors(forward, up)
    const glass = stand.clone().addScaledVector(forward, DECK.back)
    const place = (local) => glass.clone().addScaledVector(right, local.x).addScaledVector(up, local.y).addScaledVector(forward, -local.z)
    // (how far along the rail: from rest, steadily, and still gathering speed through the window)
    const x = Math.max(0, (t - T.push) / (T.window - T.push))
    const far = x < 1 ? x * x * (1.6 - 0.6 * x) : 1 + 1.4 * (x - 1) + 0.7 * (x - 1) ** 2
    const on = RAIL.curve.getPointAt(Math.min(0.999, (far * RAIL.window) / RAIL.long))
    const turned = smooth(((far * RAIL.window) / RAIL.stand) * 1.2)
    const at = place(on)
    const aim = v(DECK.sign[0], DECK.sign[1], 0).sub(on).normalize().lerp(v(0, 0, -1), turned).normalize()
    return { at, look: at.clone().addScaledVector(right, aim.x * 300).addScaledVector(up, aim.y * 300).addScaledVector(forward, -aim.z * 300), up, fov: narrowed(mix(30, 67, turned), Math.max(1 - span(turned, 0.96, 1), clamp01(Math.hypot(on.x, on.y) / 0.25))), hands: mix(0.1, 0.22, turned) }
  },
  // down round the world to the town
  (t) => {
    const s = clamp01((t - T.window) / (T.site - T.window))
    const e = smooth(s)
    const turn = mix(deckTurn(T.window), SITE - 5.8, e)
    const high = (ORBIT - DECK.back - GROUND - 3) * (1 - e) ** 2.2 + 3
    const level = smooth(s * 1.7)
    return {
      at: EARTH.clone().addScaledVector(dir(turn), GROUND + high),
      look: EARTH.clone().addScaledVector(dir(deckTurn(T.window) + 90), DECK.rise).lerp(TOWN, level),
      up: dir(turn + 90).lerp(dir(turn), level).normalize(),
      // (the lens opens with the camera's speed, quickest half way down, and closes again as it slows)
      fov: mix(67, 42, smooth(s)) + 24 * (4 * s * (1 - s)) ** 1.3,
      hands: 0.5
    }
  },
  // round the little craft on its pad, closer and lower; then after it as it goes up
  (t) => {
    const craft = landerAt(t)
    const w = clamp01((t - (T.site - 1)) / (T.launch - T.site + 1))
    const round = Math.PI + 2.25 * smooth(w)
    const far = mix(13, 1.25, easeOut(w))
    const beside = EAST.clone().multiplyScalar(Math.cos(round) * far).addScaledVector(Z, Math.sin(round) * far).addScaledVector(UP, mix(3, 0.3, smooth(w)) - 0.26)
    const since = t - T.launch
    if (since <= 0) return { at: craft.clone().add(beside), look: craft.clone(), up: UP.clone(), fov: mix(42, 34, w) - 10 * spring(since + 1.5, 10, 9), hands: 0.8 }
    // (a moment late, as anyone would be; then tucked in below and behind it, looking up its way at the station)
    const chase = smooth(since / 2.6)
    const behind = landerAt(t - 0.3 * span(since, 0, 0.5) * (1 - 0.9 * span(since, 0.7, 2.6)))
    const under = UP.clone().multiplyScalar(-1.5).addScaledVector(EAST, 0.65).addScaledVector(Z, 0.45)
    return {
      at: behind.add(beside.lerp(under, chase)),
      look: craft.clone().lerp(STATION, span(since, 2.2, 5.5)),
      up: UP.clone().lerp(Z, span(since, 2, 6.5)).normalize(),
      fov: mix(24, 44, spring(since, 7, 6)) - 10 * span(since, 1.5, 5),
      hands: 1.3
    }
  },
  // at the station: seen from a way off first, then slowly in and round it (its lit side) to where the
  // Orbiter 8 can be seen coming, beyond it, with only a small turn of the head: in on her, a long way
  // off, and out again as she grows. When the clamp's arms are out for her, down and under the
  // station toward her, slowly: she is loading.
  (t) => {
    const her = t < T.meet ? heroInbound(t).at : STATION.clone().addScaledVector(OUT, DOCKED + heroDocking(t).gap)
    const x = clamp01((t - (T.arrive - 5.5)) / (T.meet - T.arrive + 5.5))
    const turn = rad(-140) * smooth(x * 1.05)
    const far = mix(80, 21, 1 - (1 - x) ** 2.4)
    const across = STATION.clone().addScaledVector(EARTHWARD, Math.cos(turn) * far).addScaledVector(OUT, Math.sin(turn) * far).add(v(0, 0, mix(10, 5.2, x)))
    const flow = smooth((t - T.reach) / (T.undock - 2.6 - T.reach))
    const below = STATION.clone().addScaledVector(OUT, -17).addScaledVector(ALONG, -11).add(v(0, 0, -10))
    const beside = STATION.clone().addScaledVector(OUT, DOCK_3D.face - 2).addScaledVector(ALONG, -9).add(v(0, 0, -7))
    const at = across.multiplyScalar((1 - flow) ** 2).addScaledVector(below, 2 * flow * (1 - flow)).addScaledVector(beside, flow * flow)
    const pushed = spring(t - T.zoom, 9, 8) * (1 - span(t, T.meet - 3.2, T.meet - 0.4))
    return {
      at,
      look: STATION.clone().add(v(0, 0, 1.5)).lerp(her, span(t, T.inbound + 0.3, T.inbound + 3.6)),
      up: Z.clone(),
      fov: mix(mix(40, 5.5, pushed), 38, flow),
      hands: 0.45 + 0.5 * pushed
    }
  },
  // under her wing: looking in at the sun as she rounds it, and ahead the rest of the time
  // (and toward it, across her belly, through the long turn that takes her there)
  (t) => ({ ...wing(Math.max(0.6 * span(t, T.undock, T.fly + 1) * (1 - span(t, T.sling - 4.5, T.sling - 2)), span(t, T.sling - 1.3, T.sling + 0.2) * (1 - span(t, T.warp - 1.4, T.warp - 0.3)))), fov: 56, hands: 0.4 }),
  // above, as the game sees it; then out, and out, to every star anyone has reached
  (t, flight) => {
    const s = t - T.lift
    const middle = flight.at.clone().lerp(v(), smooth((s - 1.4) / 1.6)).lerp(GALAXY_MIDDLE, smooth((s - 3.4) / 4.2))
    return { at: middle.clone().add(v(0, 0, rise(s))), look: middle, up: v(0, 1, 0), fov: 40, hands: 0.15 }
  }
]
// When the camera goes from each view to the next.
const JOINS = [[T.window - 0.3, T.window + 1.4], [T.site - 1, T.site + 0.7], [T.arrive - 5.5, T.arrive - 1], [T.undock - 3, T.undock + 0.4], [T.lift, T.lift + 1.7]]
/** How high the camera is over the map, `s` seconds after it lets go: every second several times further, quickest at first. */
const rise = (s) => 55 * Math.exp((1 - (1 - clamp01((s - 0.9) / 9.0)) ** 1.7) * Math.log(GALAXY_WIDE / 55))

/** The camera at a time: the view of the stretch it's in, or part way from one to the next. */
function viewAt(t, flight) {
  let i = 0
  while (i < JOINS.length && t >= JOINS[i][1]) i++
  const a = VIEWS[i](t, flight)
  if (i >= JOINS.length || t <= JOINS[i][0]) return a
  const b = VIEWS[i + 1](t, flight)
  const w = span(t, JOINS[i][0], JOINS[i][1])
  // (what it looks at turns from one to the other as a direction: the two may be very different distances off)
  const aim = a.look.sub(a.at).normalize().lerp(b.look.sub(b.at).normalize(), w).normalize()
  const at = a.at.lerp(b.at, w)
  return { at, look: at.clone().addScaledVector(aim, 100), up: a.up.lerp(b.up, w).normalize(), fov: mix(a.fov, b.fov, w), hands: mix(a.hands, b.hands, w) }
}

// The parts of the take, for the preview's keys and its label.
const PARTS = [['Opening', 0], ['Sunrise', INTRO], ['Down', T.window], ['The town', T.site], ['Launch', T.launch], ['The station', T.arrive], ['Docking', T.meet], ['Away', T.undock], ['The sun', T.sling - 1.5], ['The jump', T.warp], ['Another star', T.leap], ['The galaxy', T.lift + 1.7], ['Logos', T.logos]]
  .map(([name, from], i, all) => ({ name, from, seconds: (all[i + 1]?.[1] ?? DURATION) - from }))

// The sound: where each effect lands (sound.js makes them).
// (Each has room to itself: none starts on top of another.)
const CUES = [
  { at: INTRO + 0.2, kind: 'rumble', seconds: 6, gain: 0.18, peak: 0.6, tone: 41 },
  { at: T.window, kind: 'whoosh', seconds: 7, from: 1400, to: 180, gain: 0.3, seed: 4 },
  { at: T.launch, kind: 'rumble', seconds: 5, gain: 0.6, peak: 0.06, seed: 7, tone: 60 },
  { at: T.fly - 0.6, kind: 'rumble', seconds: 4, gain: 0.5, peak: 0.3, seed: 35 },
  { at: T.warp, kind: 'rumble', seconds: T.leap - T.warp, gain: 0.55, peak: 0.9, seed: 41 },
  { at: T.leap, kind: 'boom', gain: 1 },
  { at: T.leap + PASS - 0.25, kind: 'whoosh', seconds: 0.5, from: 400, to: 3000, gain: 0.8, seed: 45 },
  { at: T.leap + MEETING - 0.3, kind: 'whoosh', seconds: 0.5, from: 2600, to: 500, gain: 0.6, seed: 47 },
  { at: T.lift + 1.4, kind: 'whoosh', seconds: 8.4, from: 900, to: 90, gain: 0.2, seed: 51 }
]
// The music, as the game plays it: the map's while she's about a star, the jump's through the jump
// (the one sliding into the other), and a new star's music at the new star, to the end.
const SCORE = [
  { music: 'map', at: 0, until: T.warp + 1.2, fadeIn: 1.2, fadeOut: 2.4 },
  { music: 'jump', at: T.warp - 1.2, until: T.leap + 0.9, fadeIn: 2.4, fadeOut: 1.0 },
  { music: 'discovery', at: T.leap - 0.1, until: DURATION, fadeIn: 0.6, fadeOut: 1.6 }
]

// ---------------------------------------------------------------- drawing a frame

const logoCard = document.getElementById('logos')
logoCard.querySelector('.orbiter').innerHTML = logoFile.slice(logoFile.indexOf('<svg'), logoFile.indexOf('</svg>') + 6)
let current = null
let clockBase = 100000
let clockAt = 0

/** Draws the reel at a time (seconds). */
function draw(time) {
  const t = Math.min(Math.max(time, 0), DURATION - 1e-4)
  current = PARTS.findLast((one) => one.from <= t)
  for (const one of Object.values(actors)) one.body.group.visible = false
  for (const ship of [hero, veteran, trucker, docked]) ship.rig.visible = false
  for (const one of extras) one.visible = false
  spots.reset()

  const flight = world(t)

  // the bodies, as the game's stage updates them
  // (they ease toward where they're told to be by a clock that must never run backwards: scrubbing back
  // moves the clock's start on instead. The worlds don't turn: the town stays on its ground.)
  if (t < clockAt) clockBase += (clockAt - t) * 1000 + 100
  clockAt = t
  const now = clockBase + t * 1000
  const context = { sprites, objects, gameTime: GROUND_TIME, now, stage, selected: null, pixels: 40 }
  for (const one of Object.values(actors)) {
    if (!one.body.group.visible) continue
    one.body.update?.({ ...context, sprite: one.sprite, scale: one.scale })
  }
  for (const ship of [hero, veteran, trucker, docked]) {
    if (ship.rig.visible) {
      ship.rig.updateMatrixWorld(true)
      ship.body.update({ sprite: ship.sprite, sprites: {}, objects: {}, stage, now, scale: SHIP })
    }
  }
  spots.settle(0, 0)

  // the camera: placed, aimed, then moved by its operator's hands
  const view = viewAt(t, flight)
  const warp = t < T.leap ? smooth((t - T.warp + 0.3) / 2.8) : 1 - smooth((t - T.leap) / 1.15)
  const speed = t > T.fly && t < T.leap ? smooth((t - T.fly - 0.5) / 3) : 0
  const s = t - T.lift // (since the camera let go of the wing)
  const fov = t > T.fly + 1.5 && t < T.lift + 1.7 ? mix(view.fov + 8 * speed * (t < T.lift ? 1 : 0), 112, warp) : view.fov
  const hands = view.hands + (t > T.fly ? 1.2 * warp : 0)
  const kick = bump(t, T.launch + 0.15, 0.3) + 0.4 * bump(t, T.zoom + 0.05, 0.1) + 0.6 * bump(t, T.leap + PASS, 0.12)
  const high = view.at.distanceTo(EARTH) - GROUND
  thinClouds(t < T.leap ? high : 1000)
  lightCities()
  sun.turn(t)
  camera.up.copy(view.up)
  camera.position.copy(view.at)
  camera.lookAt(view.look)
  camera.near = t < T.leap ? Math.min(0.5, Math.max(0.03, high * 0.03)) : Math.max(0.5, view.at.z * 0.05)
  camera.far = t > T.lift ? view.at.z * 40 + 40000 : 40000
  const reach = (fov / 40) * 0.0045 * hands // (a long lens shows the same hands as less)
  camera.rotateX(wander(t, 1.3) * reach + kick * 0.012 * Math.sin(t * 61))
  camera.rotateY(wander(t, 4.1) * reach * 1.2 + kick * 0.016 * Math.sin(t * 47 + 1))
  camera.rotateZ(wander(t, 8.6) * reach * 0.5)
  // (the jump is a rough ride: nothing like it happens in space, and every film does it)
  const rough = t > T.fly ? 0.006 * warp : 0
  camera.rotateX(rough * wander(t * 5.3, 2.2))
  camera.rotateY(rough * 0.8 * wander(t * 4.1, 6.4))
  camera.rotateZ(rough * 0.9 * wander(t * 3.3, 0.9))
  camera.fov = fov
  camera.updateProjectionMatrix()

  // the stars: far ones behind everything, streaks for the jump, the galaxy's for the end
  if (streaks.lines.parent !== hero.rig) hero.rig.add(streaks.lines)
  streaks.material.uniforms.amount.value = t > T.fly ? warp * 0.75 : 0
  streaks.material.uniforms.length_.value = 6 + 520 * warp * warp
  streaks.material.uniforms.gone.value = 260 * (t - T.warp + 2)
  streaks.lines.visible = streaks.material.uniforms.amount.value > 0.001
  // (round the sun the stars smear sideways with her turning, more as she gains speed; as she breaks
  // away that gives way to the jump's own streaks, straight ahead and slower)
  const spun = t > T.fly && t < T.leap ? span(t, T.sling + 0.6, T.sling + 3.6) * (1 - span(t, T.warp - 0.4, T.warp + 1.6)) : 0
  spin.lines.visible = spun > 0.001
  spin.lines.position.copy(camera.position)
  spin.material.uniforms.amount.value = 0.8 * spun
  spin.material.uniforms.sweep.value = 0.01 + 0.34 * spun * spun
  sky.points.position.copy(camera.position)
  sky.material.uniforms.dim.value = (1 - 0.6 * warp) * (1 - 0.8 * spun) * (1 - 0.75 * smooth((s - 1.6) / 4.2))
  const shown = span(s, 3.2, 4.6)
  galaxy.points.visible = shown > 0.001
  galaxy.material.uniforms.shown.value = shown
  galaxy.haze.visible = shown > 0.001 && view.at.z > CELL * 2
  galaxy.haze.material.uniforms.shown.value = shown * span(view.at.z, CELL * 2, CELL * 8)
  galaxy.haze.material.uniforms.perUnit.value = HEIGHT / (2 * Math.tan(rad(fov / 2)) * Math.max(1, view.at.z))

  // the lens: soft for a moment whenever its operator pushes in
  const pushes = [T.launch - 1.44, T.zoom + 0.06]
  lens.uniforms.blur.value = pushes.reduce((sum, at) => sum + 2.3 * bump(t, at, 0.1), 0) * (HEIGHT / 720)
  lens.uniforms.flash.value = 0.9 * bump(t, T.leap, 0.14)
  lens.uniforms.black.value = 1 - span(t, INTRO + 0.1, INTRO + 1.8)
  lens.uniforms.off.value = t >= T.logos - 0.3 ? 1 : clamp01((s - 9.1) / 0.55) ** 1.5
  composer.render()
  // the logos: at the start, sliding off (the game's up, the studio's down) before the picture comes up; and at the end
  const leaving = t < INTRO ? easeIn((t - (INTRO - 1.4)) / 0.9) : 0
  const tall = logoCard.clientHeight
  logoCard.querySelector('.orbiter').style.transform = `translate(-50%, calc(-50% - ${(leaving * 0.62 * tall).toFixed(1)}px))`
  logoCard.querySelector('.studio').style.transform = `translate(-50%, ${(leaving * 0.24 * tall).toFixed(1)}px)`
  logoCard.style.opacity = Math.max(t < INTRO ? span(t, 0.2, 0.9) : 0, span(t, T.logos + 0.2, T.logos + 1.0) * (1 - span(t, T.logos + 7.0, T.logos + 7.6)))
}

// ---------------------------------------------------------------- the preview

const scrub = document.getElementById('scrub')
const clock = document.getElementById('clock')
const playButton = document.getElementById('play')
const shotLabel = document.getElementById('shot')
const soundBox = document.getElementById('sound')
scrub.max = DURATION
if (params.has('bare')) document.body.classList.add('bare')

let time = Number(params.get('t') ?? 0)
let playing = null // { from: time, since: performance.now() }
let audio = null
let sounding = null
let mixed = null

function show(next) {
  time = Math.min(Math.max(next, 0), DURATION)
  draw(time)
  scrub.value = time
  clock.textContent = time.toFixed(2) + ' / ' + DURATION.toFixed(2)
  shotLabel.textContent = current?.name ?? ''
}

async function mixdown() {
  const file = (name) => fetch(MUSIC[name]).then((response) => response.arrayBuffer()).catch(() => null)
  const tracks = params.get('music') === 'off' ? [] : await Promise.all(SCORE.map(async (part) => ({ ...part, music: await file(part.music) })))
  return soundtrack({ seconds: DURATION, cues: CUES, tracks })
}

function hush() {
  sounding?.stop()
  sounding = null
}

async function play() {
  if (time >= DURATION - 0.05) time = 0
  playing = { from: time, since: performance.now() }
  playButton.textContent = 'Pause'
  if (soundBox.checked) {
    audio ??= new AudioContext()
    await audio.resume()
    mixed ??= await mixdown()
    if (!playing) return
    playing = { from: time, since: performance.now() }
    sounding = new AudioBufferSourceNode(audio, { buffer: mixed })
    sounding.connect(audio.destination)
    sounding.start(0, time)
  }
}

function pause() {
  playing = null
  playButton.textContent = 'Play'
  hush()
}

function tick() {
  if (playing) {
    const next = playing.from + (performance.now() - playing.since) / 1000
    if (next >= DURATION) {
      show(DURATION)
      pause()
    } else show(next)
  }
  requestAnimationFrame(tick)
}

playButton.addEventListener('click', () => (playing ? pause() : play()))
scrub.addEventListener('input', () => {
  pause()
  show(Number(scrub.value))
})
window.addEventListener('keydown', (event) => {
  if (event.key === ' ') playing ? pause() : play()
  else if (event.key === 'ArrowRight') { pause(); show(time + 1 / FPS) }
  else if (event.key === 'ArrowLeft') { pause(); show(time - 1 / FPS) }
  else if (/^[1-9]$/.test(event.key)) { pause(); show(PARTS[Number(event.key) - 1]?.from ?? time) }
  else return
  event.preventDefault()
})

// For shoot.mjs: draw any frame, and hand over the sound.
window.__reel = {
  scene,
  fps: FPS,
  seconds: DURATION,
  frames: Math.round(DURATION * FPS),
  shots: PARTS,
  marks: { ...T },
  /** Draws frame n (the models and maps are in by the time `ready` resolves). */
  frame: (n) => show(n / FPS),
  show,
  /** The whole soundtrack as a WAV file, base64. */
  async sound() {
    const bytes = new Uint8Array(wav(await mixdown()))
    let text = ''
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return btoa(text)
  },
  // Every shot is drawn once so each body loads its model, paints its map and grows its rock; then a pause for them to arrive.
  ready: (async () => {
    for (let pass = 0; pass < 3; pass++) {
      for (const each of PARTS) draw(each.from + each.seconds / 2)
      await new Promise((done) => setTimeout(done, 1500))
    }
    show(time)
  })()
}
window.__reel.ready.then(tick)
