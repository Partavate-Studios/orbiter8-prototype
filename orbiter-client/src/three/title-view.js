// The title's view through the observation deck's window, in 3D (Koda, 2026-12-21: "rebuild the title
// screen based on the approved mockup but using all updated 3D assets"; 2026-12-23: the deck is in the
// space station, so the station isn't off in the distance: we stand in it). The window is in the tower
// at the station's middle, the wheel's axle, low over the ring's plated top. It looks out level across
// the plating to a pad, where the docking clamp holds a ship as the game docks it; two lamps on the
// corner towers pan slowly over the ship. Behind it is Earth's night side, the sun coming up over its
// edge. Every so often the ship undocks and leaves and another comes in to the pad; now and then one passes.
//
// The bodies are the game's own (three/bodies/: the planet, the station, the Orbiter 8) and the three
// corporations' ships (three/ships/). Units are the station art's (a station 14.5 across, a ship 7.5
// long). The station is at the origin, flat, its top toward +z, the pad we look over toward +x.
// Nothing shows before the models have arrived: the view fades in from black once they have.
import * as THREE from 'three'
import { SHIP_LENGTH } from '@/libs/sprite-types'
import { DOCK_3D } from '@/libs/three-mode'
import { SPACE } from '@/libs/palette'
import { NIGHT } from './stage.js'
import { createSpots } from './spots.js'
import { createPlanet } from './bodies/planet.js'
import { makeStar } from './bodies/star.js'
import { createStation } from './bodies/station.js'
import { setTrafficPace } from './station-traffic.js'
import { AHEAD, createShip } from './bodies/ship.js'
import { SHAPE } from './ship-fittings.js'
import { FLEET_HULLS } from './ships/index.js'

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const Z = v(0, 0, 1)
const rad = THREE.MathUtils.degToRad
/** A direction from the window: degrees right of straight out over the pad, and degrees above level. */
const toward = (right, above) => v(Math.cos(rad(above)) * Math.cos(rad(right)), -Math.cos(rad(above)) * Math.sin(rad(right)), Math.sin(rad(above)))

// The window: in the spindle, not far above the ring's plating (the plating's top is 1.45 high by the
// lip and 0.95 at the hexagon's edge), looking out over pad 0, close to level: the plating runs away
// under the window to the ship, and the ship and Earth fill the window above it. (Lower than this the
// plating is edge on, a rim and no deck; higher, and we float over the station looking down on it.)
const CAMERA = v(0.6, 0, 2.8)
const FORWARD = toward(0, -5)
const RIGHT = v(0, -1, 0)
const UP = v().crossVectors(RIGHT, FORWARD)
const FOV = 36
/** A place seen from the window: this far out, right of the middle and above the window's own height. */
const at = (ahead, right = 0, up = 0) => v(CAMERA.x + ahead, CAMERA.y - right, CAMERA.z + up)

// Earth: so near it's a dome behind the ship, its top well above level (its radius is ten times its size).
const EARTH = { right: 4, above: -32, wide: 43, size: 60 }
EARTH.toward = toward(EARTH.right, EARTH.above)
EARTH.at = CAMERA.clone().addScaledVector(EARTH.toward, (EARTH.size * 10) / Math.sin(rad(EARTH.wide)))
// The sun, far off, most of the way up over Earth's edge, low over the plating beside the ship's nose.
// Its light comes from a little higher than it's seen (LIT): light from the sun's true place would
// run along the underside of the station and leave everything we see of it dark.
const SUN = { far: 6000, radius: 140, glow: 9, rays: 17, spectral: 'G', over: 0.6, side: toward(-29, 4), lit: 10 }
SUN.toward = (() => {
  const round = SUN.side.clone().addScaledVector(EARTH.toward, -SUN.side.dot(EARTH.toward)).normalize()
  const turn = rad(EARTH.wide + SUN.over)
  return EARTH.toward.clone().multiplyScalar(Math.cos(turn)).addScaledVector(round, Math.sin(turn))
})()
SUN.at = CAMERA.clone().addScaledVector(SUN.toward, SUN.far)
SUN.light = CAMERA.clone().addScaledVector(SUN.toward.clone().addScaledVector(Z, Math.tan(rad(SUN.lit))).normalize(), SUN.far)

// The ship at pad 0 (degrees, as sdk/game/docking.js PADS), docked as in the game: its side along the
// pad's face, belly in (the Orbiter 8 with a pod above the plating and a pod below), every hull the same
// way, as the game rolls them (Koda: all of them should). How far its middle stands off the clamp's head
// is its belly's depth (the Orbiter 8's hull radius; another's measured from its model: shipRig).
const PAD = 0
const REACH = DOCK_3D.face + DOCK_3D.gap
// Where along the ship the clamp holds it: the fuselage ahead of the struts to the engine pods, 0.42
// of the SVG ship's length from the nose, as the game docks it (bodies/ship.js AHEAD.docked). So the
// rig sits this far toward its tail from the pad. Here the model stays where it is in flight (AHEAD.flying
// toward the nose from the rig's origin), which this allows for: without it the clamp held the ship at
// its middle, in the strut (Koda). The same for every hull.
const HOLD = (0.5 + AHEAD.flying - 0.42 * SHAPE.S) * 7.5
const ORBITER8_BELLY = SHAPE.hull * 7.5
/** How far the clamp's fingers slide past its head onto another hull, and their room beside it. */
const FINGERS = { deep: 0.45, room: 0.08, span: 0.4 }

/**
 * The clamp fitted to a hull where it holds it (Koda: it cut into Longshot). The ship stands off the pad
 * by its deepest point anywhere, but where the clamp holds it the hull can sit higher (a gap the head
 * reaches across), and be wider than it is deep (the fingers close beside its belly there, not inside it).
 * Measured in the rig as made: z up from the belly, y along the ship (the nose at -y), x across.
 */
function clampFit(hull, belly) {
  hull.updateMatrixWorld(true)
  const point = new THREE.Vector3()
  const near = []
  hull.traverse((mesh) => {
    if (!mesh.isMesh) return
    const position = mesh.geometry.attributes.position
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld)
      if (Math.abs(point.y + HOLD) < FINGERS.span) near.push([point.z + belly, Math.abs(point.x)])
    }
  })
  const bottom = Math.min(...near.map(([up]) => up))
  const wide = Math.max(0.2, ...near.filter(([up]) => up < bottom + FINGERS.deep).map(([, across]) => across))
  return { gap: bottom, grip: wide + FINGERS.room, deep: FINGERS.deep }
}
// Its comings and goings, in seconds of one ship's stay: it flies in along the pad's face and stops
// `off` out from its berth, slides in, the clamp shuts; later the clamp opens, it slides out and flies
// on the way it was heading. `lead`: where in a stay the view opens (docked, a while before it leaves).
const STAY = { arrive: 14, slide: 9, clamp: 3, docked: 44, off: 7, far: 150, lead: 30 }
STAY.in = STAY.arrive + STAY.slide
STAY.shut = STAY.in + STAY.clamp
STAY.open = STAY.shut + STAY.docked
STAY.out = STAY.open + STAY.clamp
STAY.leave = STAY.out + STAY.slide
STAY.all = STAY.leave + STAY.arrive
/** How long (s) on each side of its stop it takes to roll belly in, and of its leaving to roll level. */
const ROLL_S = 3
// The lamps on it. Two pan: each on the mast of a corner tower (the model's, 30° either side of the
// pad), its pool of light wandering slowly along the ship and up and down it. One floods it softly from over
// the pad, so it's never lost against the night side.
const MASTS = [1, -1].map((side) => v(Math.cos(rad(30)) * 7.42, side * Math.sin(rad(30)) * 7.42, 3.8))
const PANNING = [
  { from: MASTS[0], color: 0xfff1d6, strength: 4, angle: 0.17, along: [3.1, 0.11, 0.4], across: [2.6, 0.071, 2.1] },
  { from: MASTS[1], color: 0xdfe6ff, strength: 3.4, angle: 0.2, along: [3.3, 0.083, 3.3], across: [2.4, 0.097, 0.2] }
]
const FLOOD = { from: v(DOCK_3D.face, 0, 5), color: 0xcfc2ff, strength: 1.5, angle: 0.62, reach: 24 }
// The one that passes the window, beyond the docked ship: every `every` seconds, for `seconds`, one of
// the four designs, either way along the lane (out, right, up: `at`).
const PASSING = { designs: ['orbiter8', 'polygon', 'boba', 'moonbeam'], every: 46, first: 6, seconds: 15, lane: [[32, -46, 3], [26, 44, 5]] }
// The fade in from black: once the models are in and nothing more has arrived for `quiet` ms, or
// after `limit` whatever has (with reduced motion only a few frames are drawn, so sooner).
const ARRIVAL = { quiet: 500, limit: 7000, limitStill: 2500, fade: 1.8 }

const SHIP = 7.5 / SHIP_LENGTH

/** The window's sway: a slow drift of a hand's width, never still, never going anywhere. */
const sway = (t) => v(Math.sin(t * 0.07) * 0.05, Math.sin(t * 0.045 + 1.3) * 0.025, 0)
const clamp01 = (x) => Math.min(1, Math.max(0, x))
const ease = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t) }

/**
 * The view, drawn on a canvas.
 * @param {HTMLCanvasElement} canvas
 * @returns {{ draw: (frame: { width: number, height: number, seconds: number, now: number }) => void, dispose: () => void }}
 */
export function createTitleView(canvas) {
  // the station's little craft fly slower out this window than on the map (Koda)
  setTrafficPace(0.6)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor(SPACE, 1)
  canvas.style.opacity = '0'
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(SPACE)
  const camera = new THREE.PerspectiveCamera(FOV, 2, 0.1, 20000)
  const starLight = new THREE.PointLight(0xffffff, 3.2, 0, 0)
  starLight.position.copy(SUN.light)
  // The deck's own light through the glass: a soft fill from the window's side, so what faces it
  // isn't a silhouette against the sunrise. It reaches the station and the ships near it, and not
  // Earth, whose night side it would light like day.
  const fill = new THREE.PointLight(0xcfc2ff, 0.85, 90, 0)
  fill.position.set(-8, 3, 8)
  scene.add(starLight, fill, new THREE.AmbientLight(NIGHT.color, 0.6), camera)
  const spots = createSpots(scene, 4)

  const actors = {}
  const objects = {}
  const sprites = {}
  const stage = { bodyOf: (key) => actors[key]?.body ?? null, shine: spots.shine, world: scene }

  /** One of the game's bodies (three/bodies/), placed flat in the world as the game's stage places them. */
  function actor(key, object, create) {
    objects[key] = object
    const body = create(object, { objects, stage })
    const sprite = { key, type: object.type, object, orbiting: object.orbiting, position: { x: 0, y: 0 }, telemetry: { rotation: 0 } }
    sprites[key] = sprite
    scene.add(body.group)
    return (actors[key] = {
      body,
      sprite,
      scale: 1,
      put(place, scale = 1, turn = 0) {
        body.group.position.copy(place)
        body.group.rotation.set(0, 0, turn)
        body.group.scale.setScalar(scale)
        sprite.position.x = place.x
        sprite.position.y = -place.y
        this.scale = scale
      }
    })
  }

  /** A ship free to point anywhere: its nose along the rig's -y, its back toward the rig's +z. */
  function shipRig(design) {
    const rig = new THREE.Group()
    scene.add(rig)
    const sprite = { key: design, object: { type: 'ship', fitted: null }, transit: true, power: 1, spin: 0 }
    let body = null
    let plumes = []
    let belly = ORBITER8_BELLY
    // how the clamp holds it (null: the Orbiter 8's, sized by its round belly)
    let hold = null
    if (design === 'orbiter8') {
      body = createShip(sprite.object)
      body.group.scale.setScalar(SHIP)
      rig.add(body.group)
    } else {
      // one of the corporations' ships: its hull as the Orbiter 8's lies, and a plume behind each engine
      const { group, nozzles, glow } = FLEET_HULLS[design].create()
      const hull = new THREE.Group()
      hull.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(0, 0, 1), v(0, -1, 0), v(1, 0, 0)))
      hull.scale.setScalar(7.5)
      hull.add(group)
      rig.add(hull)
      // its belly's depth, below its middle (the rig is still where it was made: at the origin, unturned)
      belly = Math.max(0.3, -new THREE.Box3().setFromObject(hull).min.z)
      hold = clampFit(hull, belly)
      const shape = new THREE.CylinderGeometry(1, 0.72, 1, 16, 1, true).translate(0, -0.5, 0)
      plumes = nozzles.flatMap((nozzle) =>
        [[1, 0.32], [0.55, 0.5]].map(([wide, bright]) => {
          const material = new THREE.MeshBasicMaterial({ color: 0xb79cff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
          const plume = new THREE.Mesh(shape, material)
          plume.position.set(nozzle.x ?? 0, nozzle.y, nozzle.z)
          group.add(plume)
          return { plume, material, radius: nozzle.radius * wide, bright }
        })
      )
      plumes.glow = glow
    }
    const side = v()
    const back = v()
    const top = v()
    const basis = new THREE.Matrix4()
    return {
      rig,
      belly,
      hold,
      /** Shows it: where, which way its nose points, which way its back faces, its engines (0 off to 1 in flight) and its size. */
      put(place, forward, up = Z, burn = 1, grown = 1) {
        back.copy(forward).normalize().negate()
        side.crossVectors(back, up).normalize()
        top.crossVectors(side, back)
        rig.quaternion.setFromRotationMatrix(basis.makeBasis(side, back, top))
        rig.position.copy(place)
        rig.scale.setScalar(grown)
        rig.visible = true
        sprite.transit = burn > 0.5
        sprite.power = burn > 0 ? 1 : 0
        for (const { plume, material, radius, bright } of plumes) {
          plume.scale.set(radius, 0.12 + burn * 0.5, radius)
          material.opacity = bright * (0.35 + 0.65 * burn) * (burn > 0 ? 1 : 0)
        }
        if (plumes.glow) plumes.glow.opacity = burn > 0 ? 0.9 : 0.15
      },
      update(now) {
        if (!body || !rig.visible) return
        rig.updateMatrixWorld(true)
        body.update({ sprite, sprites: {}, objects: {}, stage, now, scale: SHIP })
      }
    }
  }

  // the cast
  const earth = actor('earth', { type: 'planet', id: 2, class: 0, size: 12, rings: 0, cityLights: true, orbiting: 'star', orbit: { radius: 3000 } }, createPlanet)
  const station = actor('station', { type: 'station', id: 2, orbiting: 'earth', yard: true, armory: true, autofactory: true }, createStation)
  const dockers = Object.fromEntries(PASSING.designs.map((design) => [design, shipRig(design)]))
  const passers = Object.fromEntries(PASSING.designs.map((design) => [design, shipRig(design)]))
  earth.put(EARTH.at, EARTH.size)
  station.put(v(), 1, 0)

  // Earth's air: a thin lit arc along its edge, brightest where the sun comes up and dying away
  // round the night side.
  const air = (() => {
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { sun: { value: SUN.light.clone().sub(EARTH.at).normalize() }, day: { value: new THREE.Color(0x9cc2ff) }, night: { value: new THREE.Color(0x5a3fd0) } },
      vertexShader: 'varying vec3 vN; varying vec3 vW; void main() { vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform vec3 sun; uniform vec3 day; uniform vec3 night; varying vec3 vN; varying vec3 vW;
        void main() {
          vec3 n = normalize(vN);
          float edge = pow(1.0 - max(dot(n, normalize(cameraPosition - vW)), 0.0), 2.2);
          float lit = smoothstep(-0.75, 0.2, dot(n, sun));
          gl_FragColor = vec4(mix(night * 0.3, day * 1.7, lit * lit) * edge, 1.0);
        }`
    })
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 64), material)
    shell.position.copy(EARTH.at)
    shell.scale.setScalar(EARTH.size * 10 * 1.016)
    shell.renderOrder = 3
    scene.add(shell)
    return { dispose: () => { shell.geometry.dispose(); material.dispose() } }
  })()

  // The panning lamps' heads: a bright point on each mast, so the light has somewhere to come from.
  const heads = (() => {
    const shape = new THREE.SphereGeometry(0.07, 12, 8)
    const materials = PANNING.map(({ from, color }) => {
      const material = new THREE.MeshBasicMaterial({ color })
      const head = new THREE.Mesh(shape, material)
      head.position.copy(from)
      scene.add(head)
      return material
    })
    return { dispose: () => { shape.dispose(); materials.forEach((material) => material.dispose()) } }
  })()

  // The sun: its ball (a gradient, slow blotches and a lit edge), its glow, and thin rays on two sheets
  // that turn slowly against each other (bodies/star.js, shared with every system's star in the game).
  const sun = (() => {
    const star = makeStar({ spectral: SUN.spectral, radius: SUN.radius, glow: SUN.glow, rays: SUN.rays })
    star.group.position.copy(SUN.at)
    scene.add(star.group)
    starLight.color.copy(star.colors.mid).lerp(new THREE.Color(0xffffff), 0.6)
    return { group: star.group, turn: star.turn, dispose: star.dispose }
  })()

  // The sky: the game's backdrop colours, far away in every direction; it goes with the camera.
  const sky = (() => {
    const COUNT = 2600
    const position = new Float32Array(COUNT * 3)
    const color = new Float32Array(COUNT * 3)
    const size = new Float32Array(COUNT)
    const tints = ['#af6fff', '#e2d4ff', '#9b78d6', '#ffffff'].map((hex) => new THREE.Color(hex))
    let a = 20261221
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
      depthWrite: false,
      transparent: true,
      blending: THREE.AdditiveBlending,
      uniforms: { scale: { value: 1 } },
      vertexShader: 'attribute vec3 color; attribute float size; uniform float scale; varying vec3 tint; void main() { tint = color; gl_PointSize = size * scale; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * 1000.0, 1.0); gl_Position.z = gl_Position.w * 0.9999; }',
      fragmentShader: 'varying vec3 tint; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(tint * smoothstep(1.0, 0.2, d), 1.0); }'
    })
    const points = new THREE.Points(geometry, material)
    points.frustumCulled = false
    points.renderOrder = -100
    scene.add(points)
    return { points, material }
  })()

  // The fade in. What has arrived is counted as the scene's meshes and their painted skins: every
  // model and sheet that loads adds to it.
  const hasMesh = (group) => { let found = false; group.traverse((child) => { found ||= !!child.isMesh }); return found }
  const hasMap = (group) => { let found = false; group.traverse((child) => { found ||= !!child.material?.map }); return found }
  const arrival = { born: null, count: -1, changed: 0, shown: false, faded: false }
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  /** Whether the view may show now; it's asked every frame until it may. */
  function arrived(now) {
    arrival.born ??= now
    let count = 0
    scene.traverse((child) => { if (child.isMesh) count += child.material?.map ? 2 : 1 })
    if (count !== arrival.count) { arrival.count = count; arrival.changed = now }
    const cast = hasMesh(station.body.group) && hasMesh(dockers.orbiter8.rig) && hasMap(earth.body.group)
    return (cast && now - arrival.changed >= ARRIVAL.quiet) || now - arrival.born >= (still ? ARRIVAL.limitStill : ARRIVAL.limit)
  }

  const pad = { out: v(Math.cos(rad(PAD)), -Math.sin(rad(PAD)), 0), along: v(Math.sin(rad(PAD)), Math.cos(rad(PAD)), 0) }
  const nose = pad.along // (as the game docks it; its lettering then reads the right way from the window)
  const berth = pad.out.clone().multiplyScalar(REACH + ORBITER8_BELLY)
  const place = v()
  const upward = v()
  // (?dockShip=moonbeam, in development: that ship at the pad every stay, to look at how it's held)
  const DOCK_SHIP = import.meta.env?.DEV ? new URLSearchParams(location.search).get('dockShip') : null
  const stay = { index: null, design: dockers[DOCK_SHIP] ? DOCK_SHIP : 'orbiter8' }
  const aim = v()
  const pass = { index: null, rig: null, from: v(), to: v() }

  let size = ''
  return {
    draw({ width, height, seconds, now }) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      if (size !== width + 'x' + height + '@' + dpr) {
        size = width + 'x' + height + '@' + dpr
        renderer.setPixelRatio(dpr)
        renderer.setSize(width, height, false)
        // (the field of view is up and down: a wider window sees more to each side. A window taller
        // than 16:9 would lose the corner towers and the ship's ends off its sides, so there it opens up instead.)
        const aspect = width / height
        camera.aspect = aspect
        camera.fov = aspect >= 16 / 9 ? FOV : THREE.MathUtils.radToDeg(2 * Math.atan((Math.tan(rad(FOV / 2)) * (16 / 9)) / aspect))
        camera.updateProjectionMatrix()
        sky.material.uniforms.scale.value = (height * dpr) / 560
      }
      spots.reset()
      // (it fades in a frame after it may show: that frame is the first without the four ships standing in it)
      const fade = arrival.shown && !arrival.faded
      if (!arrival.shown) arrival.shown = arrived(now)

      // the window, swaying
      const drift = sway(seconds)
      camera.position.copy(CAMERA).addScaledVector(RIGHT, drift.x).addScaledVector(UP, drift.y)
      camera.up.copy(Z)
      camera.lookAt(camera.position.clone().add(FORWARD))
      sky.points.position.copy(camera.position)
      sun.turn(seconds)

      // The ship at the pad. Each stay is one ship's: the first the Orbiter 8, then any of the four.
      const clock = seconds + STAY.lead
      const index = Math.floor(clock / STAY.all)
      if (index !== stay.index) {
        if (stay.index != null && !dockers[DOCK_SHIP]) stay.design = PASSING.designs[Math.floor(Math.random() * PASSING.designs.length)]
        stay.index = index
      }
      const t = clock - index * STAY.all
      const half = dockers[stay.design].belly
      // (how far it is from its berth: along its heading, behind it coming in and ahead going out; and out from the pad)
      const coming = 1 - ease(t / STAY.arrive)
      const going = clamp01((t - STAY.leave + 2) / (STAY.arrive + 2))
      const ahead = STAY.far * (going * going - coming * coming)
      const off = STAY.off * (t < STAY.open ? 1 - ease((t - STAY.arrive) / STAY.slide) : ease((t - STAY.out) / STAY.slide))
      const burn = Math.max(coming > 0.02 ? 0.35 + 0.65 * coming : 0, going > 0 ? Math.min(1, 0.3 + going * 3) : 0)
      for (const rig of Object.values(dockers)) rig.rig.visible = false
      place.copy(pad.out).multiplyScalar(REACH + half + off).addScaledVector(nose, ahead - HOLD)
      // level on the way in, rolled belly to the pad just before it slides in, and level again as it
      // goes (Koda: they came in already rolled)
      const rolled = t < STAY.open ? ease((t - STAY.arrive + ROLL_S) / (ROLL_S * 2)) : 1 - ease((t - STAY.leave + ROLL_S) / (ROLL_S * 2))
      upward.copy(Z).multiplyScalar(Math.cos(rolled * Math.PI / 2)).addScaledVector(pad.out, Math.sin(rolled * Math.PI / 2))
      dockers[stay.design].put(place, nose, upward, burn)
      // the clamp: out and open while a ship is by the pad, shut and lit on the one it holds, folded away between ships
      const by = t > STAY.arrive * 0.6 && t < STAY.leave
      const open = t < STAY.open ? 1 - ease((t - STAY.in) / STAY.clamp) : ease((t - STAY.open) / STAY.clamp)
      const fit = dockers[stay.design].hold ?? { gap: 0, grip: Math.min(half, 1.8), deep: Math.min(half, 1.8) * 1.15 }
      station.body.setClamp?.(PAD, by ? { reach: REACH + fit.gap, grip: fit.grip, deep: fit.deep, open: 0.05 + 0.95 * open, lit: 1 - open } : null)

      // the lamps on it
      for (const lamp of PANNING) {
        const [far, rate, lead] = lamp.along
        const [wide, turn, start] = lamp.across
        aim.copy(berth).addScaledVector(pad.along, far * Math.sin(seconds * rate + lead)).addScaledVector(Z, wide * Math.sin(seconds * turn + start))
        spots.shine({ from: lamp.from, at: aim, reach: 30, strength: lamp.strength, color: lamp.color, angle: lamp.angle, first: true })
      }
      spots.shine({ from: FLOOD.from, at: berth, reach: FLOOD.reach, strength: FLOOD.strength, color: FLOOD.color, angle: FLOOD.angle, first: true })

      // the one that passes the window: each pass a design and a direction of its own
      const since = seconds - PASSING.first
      const lap = Math.floor(since / PASSING.every)
      if (lap !== pass.index) {
        const [a, b] = Math.random() < 0.5 ? PASSING.lane : [...PASSING.lane].reverse()
        pass.index = lap
        pass.rig = passers[PASSING.designs[Math.floor(Math.random() * PASSING.designs.length)]]
        pass.from.copy(at(...a))
        pass.to.copy(at(...b))
      }
      const along = (since - lap * PASSING.every) / PASSING.seconds
      for (const rig of Object.values(passers)) rig.rig.visible = false
      if (along < 1) pass.rig.put(pass.from.clone().lerp(pass.to, along), pass.to.clone().sub(pass.from), Z, 1)
      // (while the view is still dark, all four stand in it: their shaders are made now, not at their first pass)
      if (!arrival.shown && !fade) [...Object.values(passers), ...Object.values(dockers)].forEach((rig, i) => rig.rig.visible || rig.put(at(50 + (i % 2) * 14, ((i >> 1) - 1.5) * 12, 4), RIGHT, Z, 1))

      const context = { sprites, objects, gameTime: 100000 + seconds * 40, now, stage, selected: null, pixels: 40 }
      for (const one of Object.values(actors)) one.body.update?.({ ...context, sprite: one.sprite, scale: one.scale })
      for (const rig of [...Object.values(dockers), ...Object.values(passers)]) rig.update(now)
      spots.settle(berth.x, berth.y)
      renderer.render(scene, camera)

      if (fade) {
        arrival.faded = true
        canvas.style.transition = `opacity ${ARRIVAL.fade}s ease-out`
        canvas.style.opacity = '1'
      }
    },
    dispose() {
      setTrafficPace(1)
      for (const one of Object.values(actors)) one.body.dispose?.()
      sun.dispose()
      air.dispose()
      heads.dispose()
      renderer.dispose()
    }
  }
}
