// The 3D layer's stage (the 3D trial: libs/three-mode.js): one WebGL canvas over the map, drawn every
// frame for the live camera, seen from straight above as the SVG map is. The game's own sprites
// (libs/sprite.js) say where everything is; a body (three/bodies/) is made for each sprite the layer
// draws, and placed, turned and sized from it.
//
// Coordinates. The world group is the star system in the game's world units, with y up (the SVG map's
// y runs down): a sprite at (x, y) is at (x, -y, 0), and its SVG rotation r (degrees, clockwise) is a
// turn of -r about z. +z is toward the viewer. Each body's group is scaled like its sprite
// (spriteScaleOf), so a body is built in its SVG art's units: a planet 10 in radius, a moon 2, a
// station 7.25, an asteroid 10, a ship SHIP_LENGTH long (libs/sprite-types.js ART).
//
// Light. The star is at the world's origin and lights everything from there, in its own colour. Seen
// from above, light along the orbital plane leaves every surface that faces the viewer dark, so the
// light is lifted LIFT degrees toward the viewer (Koda, 2026-12-20): a light at the star for the part
// along the plane, and one straight down the view for the lifted part. Together they shade a surface
// as one light LIFT degrees above the plane, from the star's direction, would.
import * as THREE from 'three'
import { shipOrbitRadius } from '@orbiter8/sdk/game/orbits'
import { ART, spriteScaleOf } from '@/libs/sprite-types'
import { STAR_CLASSES } from '@/libs/palette'
import { isThreeBody } from '@/libs/three-mode'
import { factories } from './bodies/index.js'
import { SHIP_LOOKS } from '@/stores/config'
import { createSpots } from './spots.js'
import { createRings } from './rings.js'


/**
 * Another pilot's ship's hull: the four in turn by its number (1 the Orbiter 8, 2 Meridian, 3 Heirloom,
 * 4 Longshot, 5 the Orbiter 8…), so every model is out in the world (Koda, 2026-12-23: "I just wanna see
 * the different models in the world at the same time"). For now: in time a ship's hull is its pilot's
 * corporation's.
 */
function otherLook(ship) {
  const id = Number(ship?.id)
  return Number.isFinite(id) && id > 0 ? SHIP_LOOKS[(id - 1) % SHIP_LOOKS.length].key : 'orbiter8'
}
export const LIFT = 15
export const STRENGTH = 3
export const NIGHT = { color: 0x3c285a, strength: 0.15 } // the purple that fills the side away from the star
// Lamps (three/spots.js): plain ones, and ones that cast shadows (two to a docked ship, three ships to a station).
const LAMPS = [3, 6]
const BLACK_HOLE_LIGHT = '#8d7fc0' // a black hole gives no light of its own: its disc's dim glow
const DEPTH = 200000 // pixels in front of and behind the map that are drawn
// As the SVG sprites do (components/star-map/sprites/sprite-transform.svg.vue): moons, stations and
// ships under TINY_DIAMETER pixels are a dot there, so not drawn here; planets and the star never get
// smaller than MIN_RADIUS_PX; what orbits a planet is hidden while it would sit inside the planet as drawn.
const TINY_DIAMETER = 6
const MIN_RADIUS_PX = { planet: 4, star: 7 }
const MIN_PLANET_RADIUS_PX = MIN_RADIUS_PX.planet
const FOLD_MARGIN_PX = 3
const SELECTOR = { moon: 6, station: 12, shell: 12, ship: 10, asteroid: 10 }

const rad = (degrees) => (degrees * Math.PI) / 180

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setClearColor(0x000000, 0)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -DEPTH, DEPTH)
  const world = new THREE.Group()
  const starLight = new THREE.PointLight(0xffffff, STRENGTH * Math.cos(rad(LIFT)), 0, 0) // (no falloff: a light at any distance)
  const lifted = new THREE.DirectionalLight(0xffffff, STRENGTH * Math.sin(rad(LIFT)))
  lifted.position.set(0, 0, 1)
  world.add(starLight)
  scene.add(world, lifted, new THREE.AmbientLight(NIGHT.color, NIGHT.strength))

  // (`?lamps=6,6` in the address: how many plain lamps and how many that cast shadows, to measure what they cost)
  const [plain, casting] = (new URLSearchParams(location.search).get('lamps') ?? LAMPS.join(',')).split(',').map(Number)
  const spots = createSpots(scene, plain, casting || 0)
  renderer.shadowMap.enabled = casting > 0
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const rings = createRings(world)

  /** @type {Map<string, { type: string, object: object, body: object }>} */
  const bodies = new Map()
  let size = ''

  /**
   * Draws one frame.
   * @param {object} frame
   * @param {{ x: number, y: number, scale: number }} frame.view  the live camera (ui store viewport)
   * @param {number} frame.groupPixels  pixels per world-group unit before the camera's zoom
   * @param {number} frame.drawnPixels  pixels per world unit the SVG world is drawn at (it lags the live camera)
   * @param {number} frame.width  the screen, in CSS pixels
   * @param {number} frame.height
   * @param {number} frame.offsetY  WORLD_OFFSET_Y
   * @param {Record<string, import('@/libs/sprite').default>} frame.sprites
   * @param {Record<string, object>} frame.objects  the system (sdk/system.js)
   * @param {number} frame.gameTime
   * @param {number} frame.now  performance.now()
   * @param {string | null} frame.selected
   * @param {string | null} frame.hovered
   * @param {boolean} frame.plain  the HUD is put away: no whole rings (three/rings.js)
   * @param {string} [frame.myLook]  the hull my own ship is drawn with (stores/config.js SHIP_LOOKS)
   */
  function draw(frame) {
    const { view, groupPixels, width, height, sprites, objects } = frame
    // (no sharper than 2 device pixels a pixel: a 3x phone fills more than twice the pixels for a
    // difference that's hard to see; the title's view stops at 2 too)
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    if (size !== width + 'x' + height + '@' + dpr) {
      size = width + 'x' + height + '@' + dpr
      renderer.setPixelRatio(dpr)
      renderer.setSize(width, height, false)
      camera.right = width
      camera.bottom = -height
      camera.updateProjectionMatrix()
    }
    const pixels = groupPixels / view.scale
    world.position.set(width / 2 + view.x * pixels, -(height / 2 + frame.offsetY * groupPixels + view.y * pixels), 0)
    world.scale.setScalar(pixels)

    const star = objects.star
    const color = star?.spectral ? STAR_CLASSES[star.spectral]?.mid : BLACK_HOLE_LIGHT
    const dim = star?.spectral ? 1 : 0.35
    starLight.color.set(color ?? '#ffffff')
    lifted.color.set(color ?? '#ffffff')
    starLight.intensity = STRENGTH * Math.cos(rad(LIFT)) * dim
    lifted.intensity = STRENGTH * Math.sin(rad(LIFT)) * dim

    spots.reset()
    world.updateMatrixWorld()
    // (one object for every body's update, not one each: there are a lot of bodies, sixty times a second)
    const context = { ...frame, pixels, stage, sprite: null, scale: 1 }
    for (const [key, sprite] of Object.entries(sprites)) {
      if (!isThreeBody(sprite.type) || !factories[sprite.type]) {
        if (bodies.has(key)) remove(key)
        continue
      }
      let entry = bodies.get(key)
      // (another system's star under the same key, 'star': a star of another class is a new body, and
      // so is a black hole where a star was, or a star where a black hole was; Koda saw Sol's sun over
      // Black Hole 2)
      if (entry && entry.type === 'star' && entry.look !== starLook(sprite.object)) { remove(key); entry = null }
      // (my own ship may wear another hull: stores/config.js SHIP_LOOKS; a new look is a new body)
      const look = sprite.type === 'ship' ? (sprite.object?.isMine ? frame.myLook || 'orbiter8' : otherLook(sprite.object)) : undefined
      if (entry && (entry.type !== sprite.type || (look && entry.body.look !== look))) { remove(key); entry = null }
      if (!entry) {
        entry = { type: sprite.type, object: sprite.object, look: sprite.type === 'star' ? starLook(sprite.object) : undefined, body: factories[sprite.type](sprite.object, { objects, stage, look }) }
        bodies.set(key, entry)
        world.add(entry.body.group)
      } else if (entry.object !== sprite.object) {
        // the system was loaded again: the same body, with whatever changed about it
        entry.object = sprite.object
        entry.body.refresh?.(sprite.object, { objects, stage })
      }
      const group = entry.body.group
      const scale = scaleOf(sprite, objects, frame.drawnPixels)
      group.visible = shown(sprite, scale, frame)
      if (!group.visible) continue
      group.position.set(sprite.position.x, -sprite.position.y, 0)
      group.rotation.set(0, 0, -rad(sprite.telemetry.rotation))
      group.scale.setScalar(scale)
      context.sprite = sprite
      context.scale = scale
      entry.body.update?.(context)
    }
    for (const key of bodies.keys()) if (!sprites[key]) remove(key)
    rings.update(frame, pixels)
    spots.settle((camera.left + camera.right) / 2, (camera.top + camera.bottom) / 2)
    renderer.render(scene, camera)
  }

  function remove(key) {
    const entry = bodies.get(key)
    world.remove(entry.body.group)
    entry.body.dispose?.()
    bodies.delete(key)
  }

  const stage = {
    draw,
    renderer,
    /** The body drawn for a sprite, if any (a ship finding the station it docks at). */
    bodyOf: (key) => bodies.get(key)?.body ?? null,
    /** What's drawn, for the console and the harness: each body's type, whether it's shown, its place and scale. */
    report: () => [...bodies].map(([key, { type, body: { group } }]) => ({ key, type, shown: group.visible, x: +group.position.x.toFixed(2), y: +group.position.y.toFixed(2), scale: +group.scale.x.toFixed(4) })),
    world,
    /** Lights a small spotlight this frame (three/spots.js), in the scene's units. */
    shine: spots.shine,
    dispose() {
      for (const key of [...bodies.keys()]) remove(key)
      rings.dispose()
      renderer.dispose()
    }
  }
  return stage
}

/** What a star's body is made as (bodies/star.js, bodies/black-hole.js): a change of it takes a new body. */
const starLook = (object) => (object?.blackHole ? 'black hole' : (object?.spectral ?? 'G'))

/** spriteScaleOf, remembered: an object's scale is fixed for as long as that object lasts (a reloaded system makes new ones). */
const remembered = new WeakMap()
function artScale(object, objects) {
  let scale = remembered.get(object)
  if (scale === undefined) remembered.set(object, (scale = spriteScaleOf(object, objects)))
  return scale
}

/** World units per art unit, as its SVG sprite is scaled (sprite-transform.svg.vue spriteScale and visitScale). */
function scaleOf(sprite, objects, drawnPixels) {
  if (sprite.type === 'ship' && sprite.visit) {
    // my ship visiting another planet in my own view: the size it has there
    const planet = objects[sprite.visit]
    return spriteScaleOf({ ...sprite.object, orbiting: sprite.visit, orbit: { radius: shipOrbitRadius(Number(planet?.size ?? 0)) } }, objects)
  }
  const scale = artScale(sprite.object, objects)
  const minimum = MIN_RADIUS_PX[sprite.type]
  if (!minimum) return scale
  return scale * Math.max(1, minimum / (ART[sprite.type] * scale * drawnPixels))
}

/** Whether a body is drawn this frame: on screen, big enough to be more than a dot, not folded into its planet. */
function shown(sprite, scale, { drawnPixels, sprites, objects, selected, isOnScreen }) {
  const reach = (SELECTOR[sprite.type] ?? (ART[sprite.type] ?? ART.planet) * 1.4) * scale
  const isSelected = sprite.key === selected
  if (!MIN_RADIUS_PX[sprite.type] && 2 * reach * drawnPixels < TINY_DIAMETER) return false
  const planet = sprites[sprite.orbiting]
  const isMyShip = sprite.type === 'ship' && sprite.object.isMine
  if (planet?.type === 'planet' && !isSelected && !isMyShip && !sprite.transit) {
    const radius = Math.max(ART.planet * artScale(planet.object, objects) * drawnPixels, MIN_PLANET_RADIUS_PX)
    if (sprite.object.orbit.radius * drawnPixels < radius + FOLD_MARGIN_PX) return false
  }
  return isSelected || isOnScreen(sprite.position.x, sprite.position.y, reach * 3 + 10)
}
