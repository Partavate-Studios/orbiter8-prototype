// The title's view through the observation deck's window, in 3D (Koda, 2026-12-21: "rebuild the title
// screen based on the approved mockup but using all updated 3D assets"). The same scene the SVG title
// has (components/title/title-scene.vue): a sun with ships circling it, and a busy space port by Earth.
// Here it is the game's own bodies (three/bodies/: the planet, the station, the Orbiter 8) and the three
// corporations' ships (three/ships/), lit by the sun, seen by one camera that barely moves. Now and
// then a ship passes close by the window.
//
// Units are the station art's (a station 14.5 across, a ship 7.5 long). The sun is at the origin and
// lights everything; everything else is placed by where it should be in the picture (`at`: how far
// ahead of the camera, how far right, how far up).
import * as THREE from 'three'
import { SHIP_LENGTH } from '@/libs/sprite-types'
import { DOCK_3D } from '@/libs/three-mode'
import { STAR_CLASSES, SPACE } from '@/libs/palette'
import { NIGHT } from './stage.js'
import { createSpots } from './spots.js'
import { createPlanet } from './bodies/planet.js'
import { createStation } from './bodies/station.js'
import { createShip } from './bodies/ship.js'
import { SHAPE } from './ship-fittings.js'
import { FLEET_HULLS } from './ships/index.js'

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const clamp01 = (x) => Math.min(1, Math.max(0, x))
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t) }
const Z = v(0, 0, 1)

// The camera: which way it looks (down a little onto the plane the station lies in), and from that
// its right and its up. The sun's place in the picture fixes where the camera stands.
const FORWARD = v(-0.48, 0.695, -0.535).normalize()
const RIGHT = v().crossVectors(FORWARD, Z).normalize()
const UP = v().crossVectors(RIGHT, FORWARD)
const FOV = 40
const SUN = { ahead: 640, right: -355, up: 34, radius: 34, spectral: 'G' }
const CAMERA = v().addScaledVector(FORWARD, -SUN.ahead).addScaledVector(RIGHT, -SUN.right).addScaledVector(UP, -SUN.up)
/** A place in the picture: this far ahead of the camera, right of its middle and above it. */
const at = (ahead, right = 0, up = 0) => CAMERA.clone().addScaledVector(FORWARD, ahead).addScaledVector(RIGHT, right).addScaledVector(UP, up)

const EARTH = { at: at(400, 335, -150), size: 13 } // (its radius is ten times its size)
const PORT = { at: at(50, 11, -7), turn: 0.5 }
// Ships round the sun: bigger than life, so they read at this distance (as the SVG title drew them).
const CIRCLING = [
  { design: 'orbiter8', far: 88, seconds: 58, lead: 0.1, grown: 2.8 },
  { design: 'polygon', far: 112, seconds: 74, lead: 0.45, grown: 2.8 },
  { design: 'boba', far: 138, seconds: 92, lead: 0.8, grown: 2.8 }
]
// At the port's pads (degrees, as sdk/game/docking.js PADS), and how far each one's side stands off its middle.
const DOCKED = [
  { design: 'orbiter8', pad: 0, half: SHAPE.hull * 7.5, belly: true },
  { design: 'boba', pad: 120, half: 2.3 },
  { design: 'moonbeam', pad: 240, half: 1.3 }
]
// The one that passes the window: every `every` seconds, for `seconds`, from one place in the picture to another.
const PASSING = { design: 'polygon', every: 46, seconds: 15, from: [20, -44, 3], to: [150, 105, 32] }

const SHIP = 7.5 / SHIP_LENGTH

/** The camera's sway: a slow drift of a unit or so, never still, never going anywhere. */
const sway = (t) => v(Math.sin(t * 0.07) * 1.1, Math.sin(t * 0.045 + 1.3) * 0.7, 0)

/**
 * The view, drawn on a canvas.
 * @param {HTMLCanvasElement} canvas
 * @returns {{ draw: (frame: { width: number, height: number, seconds: number, now: number }) => void, dispose: () => void }}
 */
export function createTitleView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor(SPACE, 1)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(SPACE)
  const camera = new THREE.PerspectiveCamera(FOV, 2, 0.5, 20000)
  const starLight = new THREE.PointLight(0xffffff, 3.2, 0, 0)
  // The deck's own light through the glass, and Earth's: a soft fill from the camera's side, so what
  // faces the window isn't a silhouette against the sun.
  const fill = new THREE.DirectionalLight(0xcfc2ff, 1.1)
  fill.position.copy(FORWARD).negate().addScaledVector(RIGHT, 0.5).addScaledVector(UP, 0.3)
  scene.add(starLight, fill, new THREE.AmbientLight(NIGHT.color, 0.7), camera)
  const spots = createSpots(scene, 1)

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
      const shape = new THREE.CylinderGeometry(1, 0.72, 1, 16, 1, true).translate(0, -0.5, 0)
      plumes = nozzles.flatMap((nozzle) =>
        [[1, 0.32], [0.55, 0.5]].map(([wide, bright]) => {
          const material = new THREE.MeshBasicMaterial({ color: 0xb79cff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
          const plume = new THREE.Mesh(shape, material)
          plume.position.set(0, nozzle.y, nozzle.z)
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
  const earth = actor('earth', { type: 'planet', id: 2, class: 0, size: 12, rings: 0, orbiting: 'star', orbit: { radius: 3000 } }, createPlanet)
  const station = actor('station', { type: 'station', id: 2, orbiting: 'earth', yard: true, armory: true, autofactory: true }, createStation)
  const circling = CIRCLING.map((ship) => ({ ...ship, rig: shipRig(ship.design) }))
  const docked = DOCKED.map((ship) => ({ ...ship, rig: shipRig(ship.design) }))
  const passing = shipRig(PASSING.design)

  // The sun: a bright ball, its glow, and thin rays on two sheets that turn slowly against each other
  // (as the SVG title's sun has them, and the reel's).
  const sun = (() => {
    const group = new THREE.Group()
    const color = new THREE.Color(STAR_CLASSES[SUN.spectral].mid)
    const white = new THREE.Color(0xffffff)
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.MeshBasicMaterial({ color: color.clone().lerp(white, 0.55) }))
    ball.scale.setScalar(SUN.radius)
    const sheet = Object.assign(document.createElement('canvas'), { width: 256, height: 256 })
    const pen = sheet.getContext('2d')
    const fade = pen.createRadialGradient(128, 128, 0, 128, 128, 128)
    for (const [stop, alpha] of [[0, 1], [0.12, 0.85], [0.3, 0.22], [1, 0]]) fade.addColorStop(stop, `rgba(255,255,255,${alpha})`)
    pen.fillStyle = fade
    pen.fillRect(0, 0, 256, 256)
    const flat = (texture, tint) => new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, color: tint, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }))
    const glow = flat(new THREE.CanvasTexture(sheet), color)
    glow.scale.setScalar(SUN.radius * 6)
    const spokes = (lengths, turned) => {
      const SIZE = 1024
      const page = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE })
      const ink = page.getContext('2d')
      ink.translate(SIZE / 2, SIZE / 2)
      ink.globalCompositeOperation = 'lighter'
      lengths.forEach((length, n) => {
        ink.save()
        ink.rotate(((n * 180) / lengths.length + turned) * (Math.PI / 180))
        ink.scale(length, 0.03)
        const spoke = ink.createRadialGradient(0, 0, 0, 0, 0, SIZE / 2)
        // (faint, and dying away gently all the way out: bright spokes with a plain fade looked cartoony)
        for (let stop = 0; stop <= 12; stop++) spoke.addColorStop(stop / 12, `rgba(255,255,255,${(0.125 * (1 - smooth(stop / 12)) ** 2).toFixed(4)})`)
        ink.fillStyle = spoke
        ink.beginPath()
        ink.arc(0, 0, SIZE / 2, 0, Math.PI * 2)
        ink.fill()
        ink.restore()
      })
      const rays = flat(new THREE.CanvasTexture(page), color.clone().lerp(white, 0.35))
      rays.scale.setScalar(SUN.radius * 11)
      return rays
    }
    const rays = [spokes(Array(9).fill(1), 0), spokes(Array.from({ length: 9 }, (_, n) => 0.6 + (n % 4) * 0.12), 10)]
    group.add(ball, glow, ...rays)
    scene.add(group)
    starLight.color.copy(color).lerp(white, 0.6)
    return {
      turn(t) {
        rays[0].material.rotation = t * 0.05
        rays[1].material.rotation = -t * 0.05
        rays[1].material.opacity = 0.75 + 0.25 * Math.sin(t * 0.7)
      }
    }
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

  /** A pad's directions: straight out from the station, and along the pad (the way a docked ship points). */
  const pad = (degrees) => {
    const a = PORT.turn - (degrees * Math.PI) / 180
    return { out: v(Math.cos(a), Math.sin(a), 0), along: v(-Math.sin(a), Math.cos(a), 0) }
  }

  let size = ''
  return {
    draw({ width, height, seconds, now }) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      if (size !== width + 'x' + height + '@' + dpr) {
        size = width + 'x' + height + '@' + dpr
        renderer.setPixelRatio(dpr)
        renderer.setSize(width, height, false)
        // (the field of view is up and down: a wider window sees more to each side. A window taller
        // than 16:9 would lose the sun and Earth off its sides, so there it opens up instead.)
        const aspect = width / height
        camera.aspect = aspect
        camera.fov = aspect >= 16 / 9 ? FOV : THREE.MathUtils.radToDeg(2 * Math.atan((Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * (16 / 9)) / aspect))
        camera.updateProjectionMatrix()
        sky.material.uniforms.scale.value = (height * dpr) / 560
      }
      spots.reset()

      // the camera, swaying
      const drift = sway(seconds)
      camera.position.copy(CAMERA).addScaledVector(RIGHT, drift.x).addScaledVector(UP, drift.y)
      camera.up.copy(UP)
      camera.lookAt(camera.position.clone().add(FORWARD))
      sky.points.position.copy(camera.position)
      sun.turn(seconds)

      // Earth, and the port turning slowly with its ships at their pads
      earth.put(EARTH.at, EARTH.size)
      station.put(PORT.at, 1, PORT.turn)
      for (const ship of docked) {
        const { out, along } = pad(ship.pad)
        const place = PORT.at.clone().addScaledVector(out, DOCK_3D.face + DOCK_3D.gap + ship.half)
        // (the Orbiter 8 docks belly in, as in the game; the others lie flat beside the pad)
        ship.rig.put(place, along, ship.belly ? out : Z, 0)
        station.body.setClamp?.(ship.pad, { reach: DOCK_3D.face + DOCK_3D.gap, grip: Math.min(ship.half, 1.8), deep: Math.min(ship.half, 1.8) * 1.15, open: 0.05, lit: 1 })
      }

      // the ships round the sun, noses along their way
      for (const ship of circling) {
        const turn = (seconds / ship.seconds + ship.lead) * Math.PI * 2
        const place = v(Math.cos(turn) * ship.far, Math.sin(turn) * ship.far, 0)
        ship.rig.put(place, v(-Math.sin(turn), Math.cos(turn), 0), Z, 0.6, ship.grown)
      }

      // the one that passes the window
      const along = (seconds % PASSING.every) / PASSING.seconds
      passing.rig.visible = along < 1
      if (along < 1) {
        const from = at(...PASSING.from)
        const to = at(...PASSING.to)
        passing.put(from.clone().lerp(to, along), to.clone().sub(from), UP, 1)
      }

      const context = { sprites, objects, gameTime: 100000 + seconds * 40, now, stage, selected: null, pixels: 40 }
      for (const one of Object.values(actors)) one.body.update?.({ ...context, sprite: one.sprite, scale: one.scale })
      for (const ship of [...circling, ...docked]) ship.rig.update(now)
      passing.update(now)
      spots.settle(0, 0)
      renderer.render(scene, camera)
    },
    dispose() {
      for (const one of Object.values(actors)) one.body.dispose?.()
      renderer.dispose()
    }
  }
}
