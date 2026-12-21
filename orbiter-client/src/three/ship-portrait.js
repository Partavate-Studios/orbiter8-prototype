// A ship's picture for its card: a still of its real 3D body (three/bodies/ship.js), so the card shows
// the ship that's in the world: what's fitted, its damage, and for my own ship the hull I chose
// (stores/config.js shipLook). Koda, 2026-12-21: "the ship on its card should look like the ship".
//
// Drawn once for each ship there is to show (a hull and what's fitted to it), to a picture kept by
// that key; nothing is drawn per frame. One renderer on one canvas of its own, made when first asked
// and kept (browsers allow only a few WebGL contexts), drawing one picture at a time.
//
// The pose is the card's, not the map's: three-quarters from above its nose, the nose up and to the
// right, lit from the upper left with a lavender rim from behind, its own lamp on its lettering and
// its engines idling. Nothing behind it: the card's own face shows through.
import * as THREE from 'three'
import { reactive } from 'vue'
import { SHIP_LENGTH } from '@/libs/sprite-types'
import { NIGHT } from './stage.js'
import { createShip } from './bodies/ship.js'
import { createSpots } from './spots.js'

const rad = (degrees) => (degrees * Math.PI) / 180

/** The picture's shape (3 wide to 2 high). (`lengths`: the view before it's fitted to the ship.) */
export const PORTRAIT = { width: 720, height: 480, lengths: 1.5 }
// The pose: the nose `climb` degrees above straight right; rolled toward the viewer to show its side,
// and its nose lifted toward the viewer. The engines' light trails off the picture's lower left.
const POSE = { climb: 24, roll: 26, lift: 20, ahead: 0.06, power: 0.55, fills: 0.84 }
const KEY = { color: 0xfff6ea, strength: 2.7, from: [-0.55, 0.65, 0.9] }
const RIM = { color: 0xb79cff, strength: 1.5, from: [0.7, -0.45, -0.35] }
const FILL = { color: NIGHT.color, strength: 0.9 }
const FADE = 0.16 // of the picture's width and height, at its left and its foot
const KEPT = 48 // pictures kept; the oldest goes first

let studio = null
function createStudio() {
  const canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(1)
  renderer.setSize(PORTRAIT.width, PORTRAIT.height, false)
  const scene = new THREE.Scene()
  const wide = (SHIP_LENGTH * PORTRAIT.lengths) / 2
  const high = (wide * PORTRAIT.height) / PORTRAIT.width
  const camera = new THREE.OrthographicCamera(-wide, wide, high, -high, -1000, 1000)
  const key = new THREE.DirectionalLight(KEY.color, KEY.strength)
  key.position.set(...KEY.from)
  const rim = new THREE.DirectionalLight(RIM.color, RIM.strength)
  rim.position.set(...RIM.from)
  // turned: the nose to the upper right; tilted: rolled and lifted toward the viewer
  const turned = new THREE.Group()
  const tilted = new THREE.Group()
  // (unturned, the body's nose points down the picture: three/bodies/ship.js)
  turned.rotation.z = rad(90 + POSE.climb)
  // (a little ahead of the middle: room behind for its engines' light)
  turned.position.set(SHIP_LENGTH * POSE.ahead * Math.cos(rad(POSE.climb)), SHIP_LENGTH * POSE.ahead * Math.sin(rad(POSE.climb)), 0)
  tilted.rotation.order = 'XYZ'
  tilted.rotation.x = -rad(POSE.lift)
  tilted.rotation.y = rad(POSE.roll)
  turned.add(tilted)
  scene.add(key, rim, new THREE.AmbientLight(FILL.color, FILL.strength), turned)
  const spots = createSpots(scene, 1)
  // (the picture is finished in 2D: draw)
  const paper = Object.assign(document.createElement('canvas'), { width: PORTRAIT.width, height: PORTRAIT.height })
  return { canvas, paper, renderer, scene, camera, tilted, spots }
}

/** Draws one ship and gives its picture's address (a blob's), or throws where it can't be drawn. */
async function draw(fitted, look) {
  studio ??= createStudio()
  const { canvas, paper, renderer, scene, camera, tilted, spots } = studio
  if (renderer.getContext().isContextLost()) throw new Error('no WebGL')
  const ship = createShip({ fitted }, { look })
  // (the hull and what's on it, its shield too; not its engines' light)
  const solid = (child) => child.isMesh && !child.userData.engineLight
  try {
    await ship.ready
    tilted.add(ship.group)
    const frame = { sprite: { transit: false, power: POSE.power }, sprites: {}, objects: {}, stage: { bodyOf: () => null, shine: spots.shine }, now: 0, scale: 1 }
    spots.reset()
    ship.update(frame)
    // The body sits ahead of its sprite's middle in flight, and hulls differ in size (pods out to
    // the sides, a shield round it): moved to the middle of the pose, and the picture drawn as big as
    // holds all of it.
    scene.updateMatrixWorld(true)
    const box = new THREE.Box3()
    // (by every corner of it: boxes round its turned parts would leave it small in the picture)
    ship.group.traverse((child) => { if (solid(child)) box.expandByObject(child, true) })
    if (!box.isEmpty()) {
      ship.group.position.sub(tilted.worldToLocal(box.getCenter(new THREE.Vector3())))
      const size = box.getSize(new THREE.Vector3())
      camera.zoom = POSE.fills * Math.min((camera.right - camera.left) / size.x, (camera.top - camera.bottom) / size.y)
      camera.updateProjectionMatrix()
    }
    scene.updateMatrixWorld(true)
    // (again, for its lamp: where the hull is now)
    spots.reset()
    ship.update({ ...frame, now: 1 })
    spots.settle(0, 0)
    renderer.render(scene, camera)
    // Its engines' light runs off the lower left: faded out toward those two edges, so the picture
    // has no straight cut where it ends on the card.
    const { width, height } = PORTRAIT
    const pen = paper.getContext('2d')
    pen.globalCompositeOperation = 'copy'
    pen.drawImage(canvas, 0, 0)
    pen.globalCompositeOperation = 'destination-in'
    for (const [x, y] of [[width * FADE, 0], [0, -height * FADE]]) {
      const fade = pen.createLinearGradient(0, height, x, height + y)
      fade.addColorStop(0, 'rgba(0, 0, 0, 0)')
      fade.addColorStop(1, '#000')
      pen.fillStyle = fade
      pen.fillRect(0, 0, width, height)
    }
    const blob = await new Promise((resolve) => paper.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('no picture')
    return URL.createObjectURL(blob)
  } finally {
    tilted.remove(ship.group)
    ship.dispose()
  }
}

// The pictures, by ship: its address once drawn, `false` if it couldn't be (the card falls back to
// the SVG ship). Reactive, so a card waiting on one is redrawn when it arrives.
const pictures = reactive({})
const asked = new Set()
const order = []
let queue = Promise.resolve()

const keyOf = (fitted, look) => (look || 'orbiter8') + '|' + (look && look !== 'orbiter8' ? '' : JSON.stringify(fitted ?? null))

/**
 * A ship's picture for a card: its address (for an `<image>` or `<img>`), `null` while it's being
 * drawn, or `false` where it can't be (no WebGL): draw the SVG ship instead. Read it in a template
 * or a computed value: it changes when the picture arrives.
 * @param {object|null} fitted  what's fitted to it (sdk/system.js; sdk/ship-art.js)
 * @param {string} [look]  the hull (stores/config.js SHIP_LOOKS); the others wear no fittings
 */
export function shipPortrait(fitted, look = 'orbiter8') {
  const key = keyOf(fitted, look)
  if (!asked.has(key)) {
    asked.add(key)
    // (a copy: the ship's own record may change before its turn comes)
    const copy = fitted ? JSON.parse(JSON.stringify(fitted)) : null
    queue = queue.then(() => draw(copy, look)).then(
      (url) => {
        pictures[key] = url
        order.push(key)
        if (order.length > KEPT) {
          const old = order.shift()
          URL.revokeObjectURL(pictures[old])
          delete pictures[old]
          asked.delete(old)
        }
      },
      (error) => {
        console.warn('ship portrait:', error)
        pictures[key] = false
      }
    )
  }
  return pictures[key] ?? null
}
