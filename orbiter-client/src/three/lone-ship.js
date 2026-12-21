// One Orbiter 8 by itself on a canvas, for a screen that isn't the star system: the galaxy map's ship
// circling its star (components/star-map/galaxy-map.vue), in the 3D trial. Drawn as the system's ships
// are (three/stage.js): from straight above, lit from the star's place in the star's own color.
import * as THREE from 'three'
import { SHIP_LENGTH } from '@/libs/sprite-types'
import { LIFT, STRENGTH, NIGHT } from './stage.js'
import { createShip } from './bodies/ship.js'
import { createSpots } from './spots.js'

const rad = (degrees) => (degrees * Math.PI) / 180

/** @param {{ look?: string }} [options]  look: the hull it's drawn with (stores/config.js SHIP_LOOKS) */
export function createLoneShip(canvas, object = { fitted: null }, { look } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setClearColor(0x000000, 0)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -10000, 10000)
  const starLight = new THREE.PointLight(0xffffff, STRENGTH * Math.cos(rad(LIFT)), 0, 0)
  const lifted = new THREE.DirectionalLight(0xffffff, STRENGTH * Math.sin(rad(LIFT)))
  lifted.position.set(0, 0, 1)
  const ship = createShip(object, { look })
  scene.add(starLight, lifted, new THREE.AmbientLight(NIGHT.color, NIGHT.strength), ship.group)
  const spots = createSpots(scene, 1)
  // (the ship's body asks the stage for the station it docks at, here there is none; and for its lamp)
  const stage = { bodyOf: () => null, shine: spots.shine }
  let size = ''

  return {
    canvas,
    /**
     * Draws one frame, in the canvas's CSS pixels (y down, as the SVG beside it).
     * @param {object} frame
     * @param {number} frame.width
     * @param {number} frame.height
     * @param {number} frame.x  the ship's middle
     * @param {number} frame.y
     * @param {number} frame.heading  degrees clockwise the nose is turned from straight up
     * @param {number} frame.length  the ship's length in pixels (0 hides it)
     * @param {{ x: number, y: number, color?: string }} frame.star  where its light comes from
     * @param {boolean} frame.burning  engines at full, as in a flight
     * @param {number} [frame.power]  0 to 1: the engines cutting out
     * @param {number} [frame.spin]  radians turned about its nose's axis (a corkscrew)
     * @param {{ along: number, across: number }} [frame.stretch]  pulled longer or thinner (a black hole)
     * @param {number} frame.now  performance.now()
     */
    draw({ width, height, x, y, heading, length, star, burning, power = 1, spin = 0, stretch, now }) {
      const dpr = window.devicePixelRatio || 1
      if (size !== width + 'x' + height + '@' + dpr) {
        size = width + 'x' + height + '@' + dpr
        renderer.setPixelRatio(dpr)
        renderer.setSize(width, height, false)
        camera.right = width
        camera.bottom = -height
        camera.updateProjectionMatrix()
      }
      starLight.position.set(star.x, -star.y, 0)
      starLight.color.set(star.color ?? '#ffffff')
      lifted.color.set(star.color ?? '#ffffff')
      const scale = length / SHIP_LENGTH
      ship.group.visible = length > 0
      ship.group.position.set(x, -y, 0)
      // (the body's nose points down the screen unturned, as the system's ship sprites': three/bodies/ship.js)
      ship.group.rotation.z = -rad(heading + 180)
      // (the nose is along the body's y)
      ship.group.scale.set((scale || 1) * (stretch?.across ?? 1), (scale || 1) * (stretch?.along ?? 1), (scale || 1) * (stretch?.across ?? 1))
      spots.reset()
      ship.update({ sprite: { transit: burning, power, spin }, sprites: {}, objects: {}, stage, now, scale })
      spots.settle(0, 0)
      renderer.render(scene, camera)
    },
    dispose() {
      ship.dispose?.()
      renderer.dispose()
    }
  }
}
