// A ship in 3D: the Orbiter 8 (assets/models/ship-skinned.glb) in its painted skin, with what's fitted
// showing on its outside (three/ship-fittings.js), engine plumes, and docking belly in (Koda's calls
// on docs/mockups/ship-3d/ship-fittings.html and docs/mockups/station-3d/docking.html).
//
// How it lies. The SVG ship's art is turned 180° (sprite-transform.svg.vue), so its nose points down
// its sprite's y: seen here (y up), that is the group's -y. The model's own axes are nose +Y, dorsal
// +X, pods on ±Z; `hull` holds it one unit long and turns it nose -y, dorsal +z (toward the viewer),
// pods on ±x. Docked, the station is on the group's +x (libs/sprite.js padPose).
import * as THREE from 'three'
import { SHIP_LENGTH, spriteScaleOf } from '@/libs/sprite-types'
import { DOCK_3D } from '@/libs/three-mode'
import shipUrl from '@/assets/models/ship-skinned.glb?url'
import skinUrl from '@/assets/models/ship-texture.svg?url'
import bumpUrl from '@/assets/models/ship-bump.svg?url'
import { loadModel, loadSheet } from '../assets.js'
import { SHAPE, createFittings, showsDamage } from '../ship-fittings.js'
import { FLEET_HULLS } from '../ships/index.js'
import { nudges } from '@/libs/ship-nudges'

const rad = (degrees) => (degrees * Math.PI) / 180
const clamp01 = (x) => Math.min(1, Math.max(0, x))
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x) }
/** 0 at `from`, 1 at `to`, eased between (either way round). */
const span = (x, from, to) => smooth((x - from) / (to - from))

// Where the model sits along the sprite, as shares of its length toward the nose. In flight, where
// the SVG ship is drawn: its nose 2300 of its 3547 ahead of the sprite's middle. At a pad, the clamp
// (which is at the sprite's middle) holds the fuselage ahead of the struts, 0.42 of the SVG ship's
// length from the nose, as on the docking mockup.
export const AHEAD = { flying: 2300 / 3547 - 0.5, docked: -(0.5 - 0.42 * SHAPE.S) }

// Docking, in the station art's units, by how far the ship is from where it sits docked.
const ROLL = { done: 3, from: 14 } // the quarter turn: finished before the pods could reach the station
const CLAMP = { out: 2, from: 7, shut: 0.45, open: 0.05, lit: 0.12 } // the boom out as it nears; fingers shut and lit once it's there
// Spotlights (Koda, 2026-12-20: like a model starship lighting its own hull). The ship's own, in
// shares of its length; the station's on a ship coming in to dock, in the station art's units.
const LAMP = { back: 0.34, up: 0.5, ahead: 0.14, reach: 1.6, angle: 0.36, strength: 2.2, color: 0xf2ecff }
// The station's are two, from either side of the pad, each on the far half of the ship so their beams
// cross (Koda, 2026-12-20), and the clamp's arms between them throw shadows on the hull.
const PAD_LAMP = { from: 16, full: 6, up: 5, aside: 4.5, across: 1.6, reach: 14, angle: 0.3, strength: 3.2, color: 0xeef3ff }
/** Lamps are few (three/spots.js): my own ship and the one I've selected come first when they run short. */
const lampFirst = ({ sprite, selected }) => !!sprite.object?.isMine || (selected != null && selected === sprite.key)
const lampFrom = new THREE.Vector3()
const lampAt = new THREE.Vector3()
// For show: a lean into its turns (radians for each degree a second it turns, up to `most`), and the
// selected ship's full roll while idling in orbit: one every `every` to `every + spread` seconds.
const BANK = { perDegree: 0.012, most: 0.6, ease: 2.5 }
// A wobble when the pointer brushes past your ship quickly (libs/ship-nudges.js): a roll about its nose
// that rings down. most: radians at full strength; hz: how fast it rocks; fade: seconds to a third.
const WOBBLE = { most: 0.13, hz: 2.6, fade: 0.45 }
const ROLL_IDLE = { every: 20, spread: 25, seconds: 2.6 }
const FORGET = 24 // a pad it has left is forgotten past this
const ROLL_S = 0.9 // the fastest the roll turns (a visit can change where it's headed in one frame)

// The engines: a plume behind each nozzle (the main engine, then a pod each side), in the model's units.
const PLUME = {
  rest: { level: 0.8, main: 1.5, pod: 0.9 }, // idling in orbit
  flight: { level: 1, main: 2.8, pod: 1.7 }, // under way to another planet (the SVG's beams were this long)
  ease: 1.6 // how fast it changes, per second
}
// The main engine's bell curls in at its mouth (to about 0.11 of the ship's length across, from 0.146), so
// its plume is the mouth's width and starts back inside the bell (`inset`): as wide as the bell's outside,
// it stood clear of the curled lip and the gap showed from the side (Koda).
const NOZZLES = [
  { z: 0, y: -0.5, radius: 0.112 * SHAPE.S, pod: false, inset: 0.034 },
  { z: SHAPE.podOut, y: SHAPE.podEnd, radius: SHAPE.podTail, pod: true },
  { z: -SHAPE.podOut, y: SHAPE.podEnd, radius: SHAPE.podTail, pod: true }
]
// A beam as wide as the nozzle that narrows only a little, like the SVG ship's (Koda: a cone from a
// point read as air escaping a small hole, not as thrust). From the origin toward -y: scaled to each
// nozzle's width and the plume's length.
const plumeShape = new THREE.CylinderGeometry(1, 0.78, 1, 28, 1, true).translate(0, -0.5, 0)
const glowShape = new THREE.CircleGeometry(1, 28).rotateX(Math.PI / 2)
// Lavender-white at the core, out to the purple inside the engine bells (the skin sheet's engine
// gradient). Soft: brightest where the beam faces the viewer, nothing at its edge or its far end.
const plumeMaterial = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  premultipliedAlpha: true,
  uniforms: { level: { value: 0 }, time: { value: 0 } },
  vertexShader:
    'varying vec3 n; varying float along; void main() { n = normalize(normalMatrix * normal); along = -position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader:
    'uniform float level; uniform float time; varying vec3 n; varying float along;' +
    'void main() {' +
    '  float facing = abs(normalize(n).z);' + // (seen from straight above: the view is along z)
    // (never below nothing: at the far rim `along` can come out a hair past 1 between a pixel's samples,
    // and the power of a negative number is not a number, which showed as bright arcs at the beam's end)
    '  float fade = pow(max(0.0, 1.0 - along), 1.3) * smoothstep(0.0, 0.02, along);' +
    '  float flicker = 0.9 + 0.1 * sin(time * 19.0 - along * 11.0) * sin(time * 6.3 + along * 3.0);' +
    '  float core = pow(facing, 3.0) * fade;' +
    '  vec3 color = mix(mix(vec3(0.29, 0.18, 0.66), vec3(0.72, 0.61, 1.0), fade), vec3(0.95, 0.92, 1.0), core);' +
    '  float glow = pow(facing, 1.2) * fade * flicker * level * 2.2;' +
    '  gl_FragColor = vec4(color * glow, glow * 0.5);' +
    '}'
})

/** The hull, loaded once: its geometry (shared), how to bring it to one unit long, and its skin. */
let loading = null
function loadHull() {
  loading ??= Promise.all([loadModel(shipUrl), loadSheet(skinUrl), loadSheet(bumpUrl, { color: false })]).then(([scene, skin, grooves]) => {
    let geometry = null
    scene.traverse((child) => { if (child.isMesh) geometry ??= child.geometry })
    geometry.computeBoundingBox()
    const size = geometry.boundingBox.getSize(new THREE.Vector3())
    const center = geometry.boundingBox.getCenter(new THREE.Vector3())
    const material = new THREE.MeshStandardMaterial({ map: skin, bumpMap: grooves, bumpScale: 1.5, roughness: 0.7, metalness: 0.05 })
    return { geometry, size, center, material, skin, grooves }
  })
  return loading
}

/**
 * @param {object} object  the ship (sdk/system.js): what's fitted shows on the Orbiter 8's hull
 * @param {{ look?: string }} [options]  look: another hull to draw it with (stores/config.js
 *   SHIP_LOOKS, a look only for now): one of three/ships/'s, which wear no fittings
 */
export function createShip(object, { look } = {}) {
  const group = new THREE.Group()
  // `rolled` turns about the nose's axis and slides along it; `hull` is the model's own axes, one unit long.
  const rolled = new THREE.Group()
  const hull = new THREE.Group()
  hull.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0)))
  hull.scale.setScalar(SHIP_LENGTH)
  rolled.add(hull)
  group.add(rolled)

  const other = FLEET_HULLS[look] ? FLEET_HULLS[look].create() : null
  const plume = plumeMaterial.clone()
  const glow = new THREE.MeshBasicMaterial({ color: 0xb79cff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  // (another hull's engines are where its own nozzles are, and stay put: it has no pods to lengthen)
  const nozzles = other ? other.nozzles.map(({ x = 0, y, z, radius }) => ({ x, y, z, radius, pod: false })) : NOZZLES
  const engines = nozzles.map((nozzle) => {
    const cone = new THREE.Mesh(plumeShape, plume)
    const disc = new THREE.Mesh(glowShape, glow)
    disc.scale.setScalar(nozzle.radius * 0.8)
    if (other) {
      cone.position.set(nozzle.x ?? 0, nozzle.y + 0.012, nozzle.z)
      disc.position.set(nozzle.x ?? 0, nozzle.y + 0.03, nozzle.z)
    }
    // (a still picture frames the ship without them: three/ship-portrait.js)
    cone.userData.engineLight = disc.userData.engineLight = true
    hull.add(cone, disc)
    return { ...nozzle, cone, disc }
  })

  let fittings = null
  let fitted = object.fitted
  let disposed = false
  // (settles once its hull is on it: a still picture waits for it, three/ship-portrait.js)
  let ready = Promise.resolve()
  if (other) {
    // another corporation's hull: nothing fitted shows on it
    hull.add(other.group)
    other.group.traverse((child) => { if (child.isMesh && !child.material.transparent) child.castShadow = child.receiveShadow = true })
  } else {
    ready = loadHull().then((parts) => {
      if (disposed) return
      fittings = createFittings(parts)
      hull.add(fittings.group)
      fit()
    })
  }
  function fit() {
    if (!fittings) return
    fittings.set(fitted)
    // (the hull and what's fitted to it take the station's lamps' shadows, and throw their own)
    fittings.group.traverse((child) => { if (child.isMesh && !child.material.transparent) child.castShadow = child.receiveShadow = true })
    // longer pods end further back, and their engines with them
    for (const engine of engines) {
      const y = engine.y - (engine.pod ? fittings.podsLonger : 0) + (engine.inset ?? 0)
      engine.cone.position.set(engine.x ?? 0, y + 0.012, engine.z)
      engine.disc.position.set(engine.x ?? 0, y + 0.03, engine.z)
    }
  }
  fit()

  // Animation state: how far rolled (0 flat, 1 belly to the station), the engines' level, the pad
  // last headed for (so undocking unrolls and lets go of the same clamp), and the last frame's time.
  const state = { bank: 0, heading: null, rollAt: null, roll: 0, thrust: 0, burn: PLUME.rest.level, pad: null, clamped: false, last: null }

  function update(frame) {
    const { sprite, now } = frame
    const first = state.last == null
    const elapsed = first ? 0 : Math.min(0.1, (now - state.last) / 1000)
    state.last = now

    const away = docking(frame)
    const target = away == null ? 0 : 1 - span(away, ROLL.done, ROLL.from)
    const step = first ? 1 : elapsed / ROLL_S
    state.roll = Math.abs(target - state.roll) <= step ? target : state.roll + Math.sign(target - state.roll) * step
    const turned = smooth(state.roll)
    // (`spin` is a lone ship's: three/lone-ship.js, corkscrewing into a black hole)
    rolled.rotation.y = -turned * (Math.PI / 2) + (sprite.spin ?? 0) + flourish(frame, elapsed, turned)
    rolled.position.y = -SHIP_LENGTH * (AHEAD.flying + (AHEAD.docked - AHEAD.flying) * turned)
    // A station on an asteroid stands above the rock's middle (the asteroid's deck): rise to its pad.
    const port = state.pad && frame.sprites[state.pad.station]
    const rock = port?.object.onAsteroid ? frame.stage.bodyOf(port.orbiting) : null
    group.position.z = rock?.deck != null ? turned * rock.deck * rock.group.scale.x : 0

    // Engines: long and bright on the way to another planet, short at rest in orbit, out at the pad.
    const mode = sprite.transit ? PLUME.flight : PLUME.rest
    const ease = first ? 1 : Math.min(1, elapsed * PLUME.ease)
    state.thrust += ((sprite.transit ? 1 : 0) - state.thrust) * ease
    // (`power` is a lone ship's: three/lone-ship.js, for engines that cut out)
    state.burn += (mode.level * (1 - turned) * (sprite.power ?? 1) - state.burn) * ease
    plume.uniforms.level.value = state.burn
    plume.uniforms.time.value = now / 1000
    glow.opacity = Math.min(1, state.burn * 1.4)
    // (another hull's own engine light, as the title's ships': three/title-view.js)
    if (other) other.glow.opacity = 0.15 + 0.75 * Math.min(1, state.burn * 1.4)
    for (const engine of engines) {
      const rest = engine.pod ? PLUME.rest.pod : PLUME.rest.main
      const flight = engine.pod ? PLUME.flight.pod : PLUME.flight.main
      engine.cone.scale.set(engine.radius, rest + (flight - rest) * state.thrust, engine.radius)
      engine.cone.visible = engine.disc.visible = state.burn > 0.01
    }
    fittings?.animate(now)

    // Its own lamp: from above its tail, onto the lettering along its back (three/spots.js).
    if (frame.stage.shine) {
      const size = frame.scale * (frame.pixels ?? 1) // scene units to one of the ship art's
      // (fixed to the hull: it turns with the ship when it rolls, so a ship belly-in lights its far side)
      rolled.updateWorldMatrix(true, false)
      frame.stage.shine({
        from: rolled.localToWorld(lampFrom.set(0, SHIP_LENGTH * LAMP.back, SHIP_LENGTH * LAMP.up)),
        at: rolled.localToWorld(lampAt.set(0, -SHIP_LENGTH * LAMP.ahead, 0)),
        reach: SHIP_LENGTH * LAMP.reach * size,
        strength: LAMP.strength,
        color: LAMP.color,
        angle: LAMP.angle,
        first: lampFirst(frame)
      })
    }
  }

  /**
   * Turns about its nose's axis for show (radians): it banks into a turn, and the ship I've selected
   * does a slow full roll now and then while it idles in orbit. Nothing of either near a pad.
   */
  function flourish({ sprite, selected, now }, elapsed, turned) {
    // banking: from how fast its heading changes, eased so it leans in and settles back
    const heading = sprite.telemetry?.rotation
    let rate = 0
    if (heading != null && state.heading != null && elapsed > 0) rate = ((((heading - state.heading) % 360) + 540) % 360 - 180) / elapsed
    state.heading = heading
    const lean = Math.max(-BANK.most, Math.min(BANK.most, rate * BANK.perDegree))
    state.bank += (lean - state.bank) * Math.min(1, elapsed * BANK.ease)

    // the idle roll
    const idle = selected === sprite.key && !sprite.transit && !sprite.visit && !state.pad
    if (!idle) state.rollAt = null
    else if (state.rollAt == null) state.rollAt = now + (ROLL_IDLE.every + Math.random() * ROLL_IDLE.spread) * 1000
    let roll = 0
    if (state.rollAt != null && now >= state.rollAt) {
      const t = (now - state.rollAt) / (ROLL_IDLE.seconds * 1000)
      if (t >= 1) state.rollAt = null
      else roll = smooth(t) * Math.PI * 2
    }
    // a brush of the pointer: a roll that rings down
    let wobble = 0
    const nudge = nudges.get(sprite.key)
    if (nudge) {
      const t = (now - nudge.at) / 1000
      if (t > WOBBLE.fade * 4) nudges.delete(sprite.key)
      else wobble = nudge.sign * nudge.strength * WOBBLE.most * Math.exp(-t / WOBBLE.fade) * Math.sin(2 * Math.PI * WOBBLE.hz * t)
    }
    return (state.bank + roll + wobble) * (1 - turned)
  }

  /**
   * Docking this frame: works the station's clamp, and returns how far the ship is from where it
   * sits docked (in the station art's units), or null when it's headed for no pad and near none.
   */
  function docking({ sprite, sprites, objects, scale, stage, selected, pixels: framePixels = 1 }) {
    // The pad it's headed for: really docked (and not off visiting in my view), or the pad of the
    // station I selected (libs/sprite.js visitDock; stores/starmap.js followSelection).
    const heading = sprite.visit
      ? sprite.visitDock && { station: sprite.visitStation, dock: sprite.visitDock }
      : sprite.dock && { station: sprite.object.dock.station, dock: sprite.dock }
    if (heading && (state.pad?.station !== heading.station || state.pad.pad !== heading.dock.pad)) {
      release(stage)
      state.pad = { station: heading.station, pad: heading.dock.pad, distance: heading.dock.distance }
    }
    const pad = state.pad
    const station = pad && sprites[pad.station]
    if (!station) { state.pad = null; return null }

    // (the station's own turn puts its pads; libs/sprite.js padPoseFor)
    const direction = rad(station.telemetry.rotation + pad.pad)
    const stationScale = spriteScaleOf(station.object, objects)
    const x = station.position.x + Math.cos(direction) * pad.distance - sprite.position.x
    const y = station.position.y + Math.sin(direction) * pad.distance - sprite.position.y
    const away = Math.hypot(x, y) / stationScale
    if (!heading && away > FORGET) { release(stage); return null }

    // The station's lamp: from above the pad onto the ship, coming on as it nears and staying on docked.
    const lit = 1 - span(away, PAD_LAMP.full, PAD_LAMP.from)
    if (lit > 0 && stage.shine) {
      const z = (group.position.z || 0) + PAD_LAMP.up * stationScale
      const face = DOCK_3D.face * stationScale
      stage.world.updateWorldMatrix(true, false)
      // (along the pad's face, on the map)
      const alongX = -Math.sin(direction) * stationScale
      const alongY = Math.cos(direction) * stationScale
      for (const side of [1, -1]) {
        const fromX = station.position.x + Math.cos(direction) * face + alongX * PAD_LAMP.aside * side
        const fromY = station.position.y + Math.sin(direction) * face + alongY * PAD_LAMP.aside * side
        const atX = sprite.position.x - alongX * PAD_LAMP.across * side
        const atY = sprite.position.y - alongY * PAD_LAMP.across * side
        stage.shine({
          from: stage.world.localToWorld(lampFrom.set(fromX, -fromY, z)),
          at: stage.world.localToWorld(lampAt.set(atX, -atY, group.position.z || 0)),
          reach: (away + PAD_LAMP.reach) * stationScale * framePixels,
          strength: PAD_LAMP.strength * lit,
          color: PAD_LAMP.color,
          angle: PAD_LAMP.angle,
          first: lampFirst({ sprite, selected }),
          shadow: true
        })
      }
    }

    // The clamp: its boom slides out, fingers wide, as the ship closes in; shut and lit when it's there.
    const out = 1 - span(away, CLAMP.out, CLAMP.from)
    if (out > 0) {
      const radius = (SHAPE.hull * SHIP_LENGTH * scale) / stationScale
      stage.bodyOf(pad.station)?.setClamp?.(pad.pad, {
        reach: DOCK_3D.face + DOCK_3D.gap * out,
        grip: radius,
        deep: radius * 1.15,
        open: span(away, CLAMP.open, CLAMP.shut),
        lit: 1 - span(away, 0, CLAMP.lit)
      })
      state.clamped = true
    } else if (state.clamped) {
      stage.bodyOf(pad.station)?.setClamp?.(pad.pad, null)
      state.clamped = false
    }
    return away
  }

  /** Lets go of the pad it was headed for. */
  function release(stage) {
    if (state.pad && state.clamped) stage.bodyOf(state.pad.station)?.setClamp?.(state.pad.pad, null)
    state.pad = null
    state.clamped = false
  }

  return {
    group,
    update,
    ready,
    refresh(next) {
      fitted = next.fitted
      fit()
    },
    dispose() {
      disposed = true
      plume.dispose()
      glow.dispose()
      fittings?.dispose()
      other?.group.traverse((child) => child.geometry?.dispose())
    },
    /** The hull it was made with (stores/config.js SHIP_LOOKS): a different look takes a new body. */
    look: other ? look : 'orbiter8',
    /** What it shows, for the console and the harness. */
    get state() {
      return { ...state, fitted, look: other ? look : 'orbiter8', damaged: showsDamage(fitted) }
    }
  }
}
