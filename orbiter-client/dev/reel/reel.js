// The reel (Koda, 2026-12-20): half a minute of the game's own 3D bodies, shot with a free camera in
// the handheld style of Firefly and Battlestar Galactica's space shots. Not part of the game: a page
// of its own (http://localhost:8080/dev/reel/index.html with `npm run local` running).
//
// Everything on screen is a function of the time alone, so the same page previews in the browser
// (play, scrub, step) and is rendered frame by frame into a video with no hiccups (shoot.mjs).
//
//   ?size=1920x1080   the picture's size (the preview's default is 1280x720)
//   ?t=12.5           open at this second
//   ?bare             no controls (shoot.mjs uses it)
//   ?music=title|jump|map|discovery|off   &from=12   the track, and where in it the reel starts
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
import { STAR_CLASSES, PLANET_COLORS, SPACE } from '@/libs/palette'
import { starTraits, rnd } from '@orbiter8/sdk/traits'
import { disc, distance, position as cellPlace, toIndex } from '@orbiter8/sdk/hex'
import logoFile from '@/components/assets/Orbiter8Logo.svg.vue?raw'
import { NIGHT } from '@/three/stage.js'
import { createSpots } from '@/three/spots.js'
import { createPlanet } from '@/three/bodies/planet.js'
import { createMoon } from '@/three/bodies/moon.js'
import { createStation } from '@/three/bodies/station.js'
import { createShip } from '@/three/bodies/ship.js'
import { SHAPE } from '@/three/ship-fittings.js'
import { soundtrack, wav } from './sound.js'

const params = new URLSearchParams(location.search)
const [WIDTH, HEIGHT] = (params.get('size') ?? '1280x720').split('x').map(Number)
const FPS = 60
const MUSIC = {
  title: '/audio/music/title/WhereNoManHasGoneBefore.mp3',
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
const night = new THREE.AmbientLight(NIGHT.color, 0.2)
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
const docked = shipActor('docked', { range: 2, loadout: { armor: 1 } })

// The star itself: a bright ball and its glow.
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
  group.add(ball, glow)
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
      starLight.color.set(color)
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
    depthTest: false,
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

// Streaking stars for the jump: lines along the ship's nose, rushing past it. Parented to the ship's rig.
const streaks = (() => {
  const COUNT = 700
  const LONG = 900
  const base = new Float32Array(COUNT * 2 * 3)
  const end = new Float32Array(COUNT * 2)
  let a = 77
  const next = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296 }
  for (let i = 0; i < COUNT; i++) {
    const turn = next() * Math.PI * 2
    const out = 7 + 150 * next() ** 1.6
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

// Every star anyone has reached: the game's own stars (sdk/traits.js: each cell's class and how far it
// sits off the grid), in a patch of the hex map with a ragged edge, each a point of its own colour.
// The star the ship has just reached is one of them, and sits at the origin.
const CELL = 22000 // from one star to the next
const galaxy = (() => {
  const SEED = '0x' + '8'.repeat(64)
  const HERE = toIndex(3, -1)
  const REACH = 34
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
    // explored space isn't a neat hexagon: further out some ways than others, and not every cell is a star
    const edge = REACH * (0.62 + 0.17 * Math.sin(turn * 3 + 1) + 0.12 * Math.sin(turn * 5 + 4) + 0.09 * Math.sin(turn * 9))
    if (cell !== HERE && cell !== 0 && (distance(0, cell) > edge || rnd(SEED, cell, 'reel: a star here') > 0.6)) continue
    spots_.push(place(cell))
  }
  const positions = new Float32Array(spots_.length * 3)
  const colors = new Float32Array(spots_.length * 3)
  const sizes = new Float32Array(spots_.length)
  spots_.forEach((star, i) => {
    positions.set([star.x - here.x, star.y - here.y, 0], i * 3)
    const color = new THREE.Color(STAR_CLASSES[star.spectral].mid)
    colors.set([color.r, color.g, color.b], i * 3)
    sizes[i] = 2.2 + 4.2 * star.size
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
    fragmentShader: 'uniform float shown; varying vec3 tint; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float core = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(mix(tint, vec3(1.0), core * core * 0.6) * core * 1.5 * shown, 1.0); }'
  })
  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false
  points.visible = false
  scene.add(points)
  const wide = Math.max(...spots_.map((star) => Math.hypot(star.x, star.y)))
  return { points, material, middle: v(-here.x, -here.y, 0), count: spots_.length, wide }
})()
const GALAXY_MIDDLE = galaxy.middle
const GALAXY_WIDE = galaxy.wide * 2.9 // how high the camera is with all of it in view

// Orbits round the other star, as the game's map draws a planet's (in its class's colour), for the view from above.
const orbits = (() => {
  const group = new THREE.Group()
  const circle = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 361 }, (_, i) => polar(1, (i * Math.PI) / 180)))
  const lines = []
  group.visible = false
  scene.add(group)
  return {
    group,
    /** A ring for each world: [actor, place, size]. */
    set(worlds, shown) {
      worlds.forEach(([world, at], i) => {
        lines[i] ??= group.add(new THREE.Line(circle, new THREE.LineBasicMaterial({ transparent: true, depthWrite: false }))).children.at(-1)
        lines[i].material.color.set((PLANET_COLORS[world.sprite.object.class] ?? PLANET_COLORS[1]).light)
        lines[i].material.opacity = 0.5 * shown
        lines[i].scale.setScalar(at.length())
      })
      group.visible = shown > 0.001
    }
  }
})()

// The lens: what a real one does to the picture. Soft when it's hunting for focus, dark at the
// corners, a little grain; a white flash and a fade to black for the cuts that want them.
const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, blur: { value: 0 }, flash: { value: 0 }, black: { value: 0 }, time: { value: 0 }, texel: { value: new THREE.Vector2(1 / WIDTH, 1 / HEIGHT) } },
  vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float blur; uniform float flash; uniform float black; uniform float time; uniform vec2 texel; varying vec2 at;
    // (a hash that keeps its numbers small: big ones lose their low bits on some cards, and the grain shows a pattern)
    float grain(vec2 p) { vec3 q = fract(vec3(p.xyx + time * vec3(0.37, 0.61, 0.83)) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      vec3 color = vec3(0.0);
      float total = 0.0;
      for (int x = -3; x <= 3; x++) for (int y = -3; y <= 3; y++) {
        float weight = 1.0 - length(vec2(float(x), float(y))) / 4.5;
        color += texture2D(tDiffuse, at + vec2(float(x), float(y)) * texel * blur).rgb * weight;
        total += weight;
      }
      color /= total;
      vec2 off = at - 0.5;
      color *= 1.0 - 0.55 * dot(off, off) * 1.6;
      color += (grain(at * vec2(1280.0, 720.0)) - 0.5) * 0.035;
      color = mix(color, vec3(1.0), flash);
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

// ---------------------------------------------------------------- the shots

// Where things are. Earth, its station (pad 0 turned toward the camera's side of the light), and,
// after the jump, another star with its own worlds (the star is always at the origin).
const EARTH = v(3000, 0, 0)
const EARTH_SIZE = 13 // radius 130
const STATION = EARTH.clone().add(v(-360, 170, 0))
const PAD_TURN = Math.atan2(-0.94, -0.34)
const HULL = SHAPE.hull * 7.5 // the fuselage's radius
const DOCKED = DOCK_3D.face + DOCK_3D.gap + HULL // a docked ship's middle, from the station's
const CLAMP = { out: 2, from: 7, shut: 0.45, open: 0.05, lit: 0.12 } // as three/bodies/ship.js works the clamp
const ROLL = { done: 3, from: 14 }

/** A pad's direction out of a station turned `turn`, and the direction along its face. */
function pad(degrees, turn = PAD_TURN) {
  const a = turn - (degrees * Math.PI) / 180
  return { out: v(Math.cos(a), Math.sin(a), 0), along: v(-Math.sin(a), Math.cos(a), 0) }
}

/** A ship at a pad, `away` from where it sits docked: placed, rolled belly in, clamped and lit, as the game docks one. */
function dock(ship, degrees, away, burn = 0, host = station, center = STATION, turn = PAD_TURN) {
  const { out, along } = pad(degrees, turn)
  const roll = (1 - span(away, ROLL.done, ROLL.from)) * (Math.PI / 2)
  const at = center.clone().addScaledVector(out, DOCKED + away)
  ship.put(at, along, Z.clone().multiplyScalar(Math.cos(roll)).addScaledVector(out, Math.sin(roll)), burn)
  const reach = 1 - span(away, CLAMP.out, CLAMP.from)
  if (reach > 0) {
    host.body.setClamp?.(degrees, {
      reach: DOCK_3D.face + DOCK_3D.gap * reach,
      grip: HULL,
      deep: HULL * 1.15,
      open: span(away, CLAMP.open, CLAMP.shut),
      lit: 1 - span(away, 0, CLAMP.lit)
    })
  }
  // the station's two lamps, from either side of the pad, crossing on the ship
  const lit = 1 - span(away, 6, 16)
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

/** Earth, its moon and the station, where they are in every shot near them. */
function home() {
  sun.set('G', 190)
  earth.put(EARTH, EARTH_SIZE)
  moon.put(EARTH.clone().add(v(-380, 560, 40)), 15)
  station.put(STATION, 1, PAD_TURN)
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
const SLING = 1.9 // seconds round the first star
const LEAP = 3.5 // the flash, and the new star
const JUMP = 6.1 // the jump shot's length; the next shot carries on from here
const PASS = 1.75 // seconds after the leap: overtaking another Orbiter 8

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
  return { at, way }
}

/**
 * The view from the camera on the hero's wing, in the world: out past the pod, behind and below, so the
 * belly and the way ahead are both in it. `aside`: how far it looks off to the side it's on (0 straight ahead).
 */
function wing(aside = 0) {
  hero.rig.updateMatrixWorld(true)
  const m = hero.rig.matrixWorld
  // (the rig's +x is the ship's left: the camera is on the right wing, looking across her at what she turns round)
  return { at: v(-5.8, 3.4, -2.0).applyMatrix4(m), look: v(-4 + 50 * aside, -60 + 30 * aside, 1 - 9 * aside).applyMatrix4(m), up: v(0, 0, 1).transformDirection(m) }
}

// The camera, as each shot leaves it: where it is, what it looks at, which way is up, its lens
// (degrees of view), how much its operator's hands move, and how far out of focus it is.
const shot = { at: v(), look: v(), up: v(0, 0, 1), fov: 40, hands: 1, blur: 0, flash: 0, black: 0, kick: 0, stars: 1, logos: 0, near: 0.5, far: 40000, galaxy: 0, orbits: 0 }

const SHOTS = [
  {
    name: 'Dawn',
    seconds: 2.0,
    frame(u, s) {
      home()
      // behind the night side, rising just far enough for the sun to clear the edge of the world
      shot.at.copy(EARTH).add(v(275, -46 + 34 * u, 124 + 30 * smooth(u)))
      shot.look.copy(EARTH).add(v(-150, 8, 139))
      shot.fov = mix(33, 30, u)
      shot.hands = 0.5
      shot.black = 1 - span(s, 0, 0.45)
    }
  },
  {
    name: 'The catch',
    seconds: 1.8,
    frame(u, s) {
      home()
      const from = EARTH.clone().add(v(-520, -150, 40))
      const way = v(1, 0.3, 0.03).normalize()
      const ship = from.clone().add(v(-24, -11, -3.5)).addScaledVector(way, 46 * s)
      hero.put(ship, way, Z, 1)
      // looking at the world, then whipping round to catch the ship as it goes by, and a push in after it
      const before = from.clone().add(v(160, 150, 30))
      shot.at.copy(from)
      shot.look.lerpVectors(before, ship, spring(s - 0.28, 8, 12))
      shot.fov = mix(44, 23, spring(s - 1.0, 11, 9))
      shot.blur = 1.6 * bump(s, 0.42, 0.12) + 1.2 * bump(s, 1.06, 0.08)
      shot.hands = 1.4
      shot.kick = bump(s, 0.4, 0.1)
    }
  },
  {
    name: 'The station',
    seconds: 2.5,
    frame(u) {
      home()
      dock(docked, 120, 0)
      // a slow arc on a long lens, the world behind
      const turn = mix(2.45, 2.95, smooth(u))
      shot.at.copy(STATION).add(v(Math.cos(turn) * 27, Math.sin(turn) * 27, mix(11, 7.5, u)))
      shot.look.copy(STATION).add(v(0, 0, 1))
      shot.fov = 36
      shot.hands = 0.6
    }
  },
  {
    name: 'Docking',
    seconds: 3.5,
    frame(u) {
      home()
      dock(docked, 120, 0)
      const { out, along: face } = pad(0)
      const gap = mix(15, 0.75, easeOut(u * 0.98))
      dock(hero, 0, gap, gap > 4 ? 0.45 : 0)
      // sliding along the pad's face with the ship, looking down the gap it closes
      shot.at.copy(STATION).addScaledVector(out, DOCK_3D.face + 2.3).addScaledVector(face, mix(-17, -11, u)).add(v(0, 0, mix(2.6, 1.5, u)))
      shot.look.copy(STATION).addScaledVector(out, DOCK_3D.face + 2.2).addScaledVector(face, 5).add(v(0, 0, 0.3))
      shot.fov = 40
      shot.hands = 0.7
    }
  },
  {
    name: 'The clamp',
    seconds: 1.8,
    frame(u, s) {
      home()
      dock(docked, 120, 0)
      const { out, along: face } = pad(0)
      dock(hero, 0, mix(0.75, 0, span(s, 0.2, 1.15)))
      shot.at.copy(STATION).addScaledVector(out, DOCK_3D.face + 9).addScaledVector(face, -8).add(v(0, 0, 7))
      shot.look.copy(STATION).addScaledVector(out, DOCK_3D.face + 0.9).addScaledVector(face, mix(0.5, -0.1, u)).add(v(0, 0, 0.2))
      // two pushes in, the second tighter: someone leaning in to look
      shot.fov = mix(mix(34, 21, spring(s - 0.3, 12, 10)), 11.5, spring(s - 0.82, 12, 10))
      shot.blur = 2.2 * bump(s, 0.36, 0.09) + 2.6 * bump(s, 0.88, 0.1)
      shot.hands = 1.1
      shot.kick = bump(s, 0.32, 0.08) + bump(s, 0.84, 0.08)
    }
  },
  {
    name: 'Away',
    seconds: 1.5,
    frame(u, s) {
      home()
      dock(docked, 120, 0)
      const { out, along: face } = pad(0)
      // loaded: the clamp lets go, she slides out, rolls level and lights her engines
      const gap = 16 * easeIn(u) + 2.2 * u
      const ship = dock(hero, 0, gap, s > 0.75 ? 1 : 0)
      shot.at.copy(STATION).addScaledVector(out, DOCK_3D.face - 2).addScaledVector(face, -13).add(v(0, 0, 6))
      shot.look.lerpVectors(STATION.clone().addScaledVector(out, DOCKED), ship, 0.8).add(v(0, 0, 0.5))
      shot.fov = 38
      shot.hands = 0.9
    }
  },
  {
    name: 'The jump',
    seconds: JUMP,
    frame(u, s) {
      // From a camera on the ship's wing: round the star, out into streaking stars, and in to a new one.
      let warp
      if (s < LEAP) {
        sun.set('G', 190)
        const turn = 2.2 + 0.62 * Math.min(s, SLING)
        const round = polar(1, turn)
        const way = v(-Math.sin(turn), Math.cos(turn), 0)
        const at = round.clone().multiplyScalar(820)
        // she leans her belly to the star as she goes round, and levels off as she leaves
        const roll = 0.6 * Math.sin(Math.PI * clamp01(s / (SLING + 0.4)))
        const up = Z.clone().multiplyScalar(Math.cos(roll)).addScaledVector(round, Math.sin(roll))
        if (s > SLING) at.addScaledVector(way, 300 * (s - SLING) + 2600 * easeIn((s - SLING) / (LEAP - SLING)))
        hero.put(at, way, up, 1)
        warp = smooth((s - SLING + 0.25) / 1.3)
      } else {
        away()
        arrive(s - LEAP)
        warp = 1 - smooth((s - LEAP) / 1.15)
      }
      // (looking in at the star while she rounds it, then ahead)
      Object.assign(shot, wing(1 - smooth((s - 0.9) / 1.3)))
      shot.fov = mix(56, 112, warp)
      shot.hands = 0.5 + 1.2 * warp
      shot.flash = 0.9 * bump(s, LEAP, 0.14)
      shot.stars = 1 - 0.6 * warp
      shot.kick = 0.6 * bump(s, LEAP + PASS, 0.12)
      streaks.material.uniforms.amount.value = warp * 0.9
      streaks.material.uniforms.length_.value = 4 + 230 * warp * warp
      streaks.material.uniforms.gone.value = 900 * s * s
    }
  },
  {
    name: 'The galaxy',
    seconds: 8.4,
    frame(u, s) {
      // The camera lets go of the wing and rises to the game's own view, straight above; then out, and
      // out, past the system to every star anyone has reached.
      away()
      const { at } = arrive(JUMP - LEAP + s)
      const from = wing()
      const lift = smooth(s / 1.7)
      // from the ship's own size to the galaxy's: every second several times further, quickest at first
      const rise = 1 - (1 - clamp01((s - 0.9) / 7.0)) ** 1.7
      const high = 55 * Math.exp(rise * Math.log(GALAXY_WIDE / 55))
      const out = smooth((s - 1.6) / 4.2)
      // what the view is centred on: the ship, then the star, then the middle of explored space
      const middle = at.clone().lerp(v(), smooth((s - 1.4) / 1.6)).lerp(GALAXY_MIDDLE, smooth((s - 3.4) / 3.2))
      shot.at.lerpVectors(from.at, middle.clone().add(v(0, 0, high)), lift)
      shot.look.lerpVectors(from.look, middle, lift)
      shot.up.lerpVectors(from.up, v(0, 1, 0), lift).normalize()
      shot.fov = mix(56, 40, lift)
      shot.hands = mix(0.5, 0.15, lift)
      shot.near = Math.max(0.5, high * 0.05)
      shot.far = high * 40 + 40000
      shot.orbits = span(s, 1.5, 2.2) * (1 - span(s, 4.0, 5.0))
      shot.galaxy = span(s, 3.2, 4.6)
      shot.stars = 1 - 0.75 * out
      shot.black = span(s, 7.6, 8.35)
      void u
    }
  },
  {
    name: 'Logos',
    seconds: 7.6,
    frame(u, s) {
      shot.black = 1
      shot.logos = span(s, 0.2, 1.0) * (1 - span(s, 7.0, 7.6))
      void u
    }
  }
]
let starts = 0
for (const each of SHOTS) {
  each.from = starts
  starts += each.seconds
}
export const DURATION = starts

// The sound: where each effect lands (sound.js makes them).
const at = (name, seconds = 0) => SHOTS.find((each) => each.name === name).from + seconds
const CUES = [
  { at: 0, kind: 'rumble', seconds: 2.2, gain: 0.28, peak: 0.7, tone: 41 },
  { at: at('The catch', 0.05), kind: 'rumble', seconds: 1.7, gain: 0.6, peak: 0.25 },
  { at: at('The catch', 0.12), kind: 'whoosh', seconds: 0.8, from: 240, to: 2600, gain: 0.7 },
  { at: at('The station'), kind: 'rumble', seconds: 2.5, gain: 0.16, peak: 0.5, tone: 46, seed: 5 },
  { at: at('Docking'), kind: 'rumble', seconds: 2.2, gain: 0.3, peak: 0.2, seed: 9 },
  { at: at('Docking', 1.5), kind: 'servo', seconds: 1.7, gain: 0.1 },
  { at: at('The clamp', 0.3), kind: 'whoosh', seconds: 0.18, from: 900, to: 2400, gain: 0.16, seed: 21 },
  { at: at('The clamp', 0.45), kind: 'servo', seconds: 0.6, gain: 0.13, from: 190, to: 300 },
  { at: at('The clamp', 0.82), kind: 'whoosh', seconds: 0.18, from: 900, to: 2400, gain: 0.16, seed: 22 },
  { at: at('The clamp', 1.08), kind: 'clunk', gain: 0.9 },
  { at: at('The clamp', 1.3), kind: 'clunk', gain: 0.35, tone: 140 },
  { at: at('Away', 0.05), kind: 'clunk', gain: 0.6, tone: 120 },
  { at: at('Away', 0.1), kind: 'servo', seconds: 0.6, gain: 0.1, from: 260, to: 170 },
  { at: at('Away', 0.7), kind: 'rumble', seconds: 1.6, gain: 0.55, peak: 0.5, seed: 35 },
  { at: at('The jump'), kind: 'rumble', seconds: 3.5, gain: 0.55, peak: 0.85, seed: 41 },
  { at: at('The jump', 1.6), kind: 'charge', seconds: 1.9, gain: 0.3 },
  { at: at('The jump', LEAP), kind: 'boom', gain: 1 },
  { at: at('The jump', LEAP), kind: 'whoosh', seconds: 1.9, from: 3200, to: 160, gain: 0.5, seed: 43 },
  { at: at('The jump', LEAP + PASS - 0.25), kind: 'whoosh', seconds: 0.5, from: 400, to: 3000, gain: 0.8, seed: 45 },
  { at: at('The jump', LEAP + PASS - 0.2), kind: 'rumble', seconds: 0.7, gain: 0.7, peak: 0.3, seed: 46, tone: 64 },
  { at: at('The galaxy', 0.6), kind: 'whoosh', seconds: 6.8, from: 900, to: 90, gain: 0.22, seed: 51 },
  { at: at('Logos', 0.2), kind: 'boom', gain: 0.8, tone: 48, seconds: 1.6 }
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
  const each = SHOTS.findLast((one) => one.from <= t)
  for (const one of Object.values(actors)) one.body.group.visible = false
  for (const ship of [hero, veteran, docked]) ship.rig.visible = false
  const s = t - each.from
  current = each

  Object.assign(shot, { fov: 40, hands: 1, blur: 0, flash: 0, black: 0, kick: 0, stars: 1, logos: 0, near: 0.5, far: 40000, galaxy: 0, orbits: 0 })
  shot.up.set(0, 0, 1)
  streaks.material.uniforms.amount.value = 0
  spots.reset()
  each.frame(s / each.seconds, s, t)

  // the bodies, as the game's stage updates them
  // (the bodies ease toward where they're told to be by a clock that must never run backwards: scrubbing
  // back moves the clock's start on instead)
  if (t < clockAt) clockBase += (clockAt - t) * 1000 + 100
  clockAt = t
  const now = clockBase + t * 1000
  const context = { sprites, objects, gameTime: 100000 + t * 1000, now, stage, selected: null, pixels: 40 }
  for (const one of Object.values(actors)) {
    if (!one.body.group.visible) continue
    one.body.update?.({ ...context, sprite: one.sprite, scale: one.scale })
  }
  for (const ship of [hero, veteran, docked]) {
    if (ship.rig.visible) {
      ship.rig.updateMatrixWorld(true)
      ship.body.update({ sprite: ship.sprite, sprites: {}, objects: {}, stage, now, scale: SHIP })
    }
  }
  spots.settle(0, 0)

  // the camera: placed, aimed, then moved by its operator's hands
  camera.up.copy(shot.up)
  camera.position.copy(shot.at)
  camera.lookAt(shot.look)
  camera.near = shot.near
  camera.far = shot.far
  if (streaks.lines.parent !== hero.rig) hero.rig.add(streaks.lines)
  streaks.lines.visible = streaks.material.uniforms.amount.value > 0.001
  const reach = (shot.fov / 40) * 0.0045 * shot.hands // (a long lens shows the same hands as less)
  camera.rotateX(wander(t, 1.3) * reach + shot.kick * 0.012 * Math.sin(t * 61))
  camera.rotateY(wander(t, 4.1) * reach * 1.2 + shot.kick * 0.016 * Math.sin(t * 47 + 1))
  camera.rotateZ(wander(t, 8.6) * reach * 0.5)
  camera.fov = shot.fov
  camera.updateProjectionMatrix()
  sky.points.position.copy(camera.position)
  sky.material.uniforms.dim.value = shot.stars
  galaxy.points.visible = shot.galaxy > 0.001
  galaxy.material.uniforms.shown.value = shot.galaxy
  orbits.set(FAR_WORLDS, shot.orbits)

  lens.uniforms.blur.value = shot.blur * (HEIGHT / 720)
  lens.uniforms.flash.value = shot.flash
  lens.uniforms.black.value = shot.black
  lens.uniforms.time.value = Math.round(t * FPS) % 251
  composer.render()
  logoCard.style.opacity = shot.logos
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
  const choice = params.get('music') ?? 'title'
  const music = MUSIC[choice] ? await fetch(MUSIC[choice]).then((response) => response.arrayBuffer()).catch(() => null) : null
  return soundtrack({ seconds: DURATION, cues: CUES, music, musicFrom: Number(params.get('from') ?? 0) })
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
  else if (/^[1-9]$/.test(event.key)) { pause(); show(SHOTS[Number(event.key) - 1]?.from ?? time) }
  else return
  event.preventDefault()
})

// For shoot.mjs: draw any frame, and hand over the sound.
window.__reel = {
  scene,
  fps: FPS,
  seconds: DURATION,
  frames: Math.round(DURATION * FPS),
  shots: SHOTS.map(({ name, from, seconds }) => ({ name, from, seconds })),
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
      for (const each of SHOTS) draw(each.from + each.seconds / 2)
      await new Promise((done) => setTimeout(done, 1500))
    }
    show(time)
  })()
}
window.__reel.ready.then(tick)
