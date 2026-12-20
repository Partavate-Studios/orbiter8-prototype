// A space station (or one still being built: a shell) in 3D: the model of docs/mockups/station-3d/
// (station-parts-build.mjs), showing the parts the station has, and a docking clamp at each pad.
//
// The model is already in the station art's units (14.5 across the flats) and seen from +z, its
// buildings on the same faces as the SVG station's attachments. Its parts, by node: `frame` always;
// `bracket-X` while building X isn't built; `X` once it is; `complete` with all three. A shell (no
// port yet) is the frame alone.
import * as THREE from 'three'
import { DOCK_3D } from '@/libs/three-mode'
import { PADS } from '@orbiter8/sdk/game/docking'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { loadModel, loadSheet } from '../assets.js'
import modelUrl from '@/assets/models/station-parts.glb?url'
import platingUrl from '@/assets/models/station-plating.svg?url'
import platingBumpUrl from '@/assets/models/station-plating-bump.svg?url'
import platesUrl from '@/assets/models/station-plates.svg?url'
import platesBumpUrl from '@/assets/models/station-plates-bump.svg?url'
import { createClamp } from '../station-clamp.js'
import { CRAFT_LENGTH, createTraffic, flyTraffic, trafficOf } from '../station-traffic.js'

const BUILDINGS = ['yard', 'armory', 'autofactory']
// The painted skin, by the model's material names: the ring's thirds and the blocks and towers.
const SKINS = {
  Plating: { map: platingUrl, bump: platingBumpUrl, width: 2048, height: 1024 },
  Plates: { map: platesUrl, bump: platesBumpUrl, width: 1024, height: 1024 }
}
const BUMP = 1.5
// The model and its sheets are the Orbiter 8's own near-white. Koda (2026-12-20): the station a tad
// greyer than the ship, so the two read apart under the same star.
// Its plating leans blue and its frame as far toward red, so the two read apart as well.
const PAINT = { Hull: 0xdcc6c0, Plating: 0xbcc6e0, Plates: 0xbcc6e0 }
const rad = (degrees) => (degrees * Math.PI) / 180
// Its little craft are drawn once they'd be this many pixels long (smaller, they're only shimmer).
const TRAFFIC_FROM_PX = 2.5
const seedOf = (object) => [...String(object.id ?? object.orbiting ?? '')].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7)

// Floodlights on the plating: two pools of light to each of the hexagon's six sides, on the viewer's
// side. Not lights: with fifteen stations that would be 180 of them. The pools are worked out in the
// plating's own shader from where a point is on the station, so they cost next to nothing, and a
// side with no plating (its building not built) simply has nothing to show them.
const FLOOD = { middle: 5.75, deep: 1.05, wide: 0.8, strength: 0.9, color: 0xffe6bf }
function floodlit(material) {
  if (material.userData.floodlit) return
  material.userData.floodlit = true
  const color = new THREE.Color(FLOOD.color)
  const glsl = (n) => n.toFixed(4)
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStation;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStation = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStation;')
      .replace(
        '#include <opaque_fragment>',
        `{
          // (a lamp every 30 degrees, 15 either side of each side's middle)
          float around = mod(atan(vStation.y, vStation.x), 0.5235988) - 0.2617994;
          float out_ = length(vStation.xy);
          float across = around * out_ / ${glsl(FLOOD.wide)};
          float along = (out_ - ${glsl(FLOOD.middle)}) / ${glsl(FLOOD.deep)};
          float pool = exp(-(across * across + along * along)) * step(0.0, vStation.z);
          outgoingLight += diffuseColor.rgb * vec3(${glsl(color.r)}, ${glsl(color.g)}, ${glsl(color.b)}) * pool * ${glsl(FLOOD.strength)};
        }
        #include <opaque_fragment>`
      )
  }
  material.needsUpdate = true
}

let model = null
/** The model with its skin, once for every station (clones share its geometry and materials). */
function station() {
  model ??= (async () => {
    const [scene, sheets] = await Promise.all([
      loadModel(modelUrl),
      Promise.all(Object.entries(SKINS).map(async ([name, { map, bump, width, height }]) => [name, await Promise.all([loadSheet(map, { width, height }), loadSheet(bump, { width, height, color: false })])]))
    ])
    const skins = Object.fromEntries(sheets)
    scene.traverse((child) => {
      if (child.isMesh && PAINT[child.material.name]) child.material.color.set(PAINT[child.material.name])
      if (child.isMesh && child.material.name === 'Plating') floodlit(child.material)
      // (where the frame lies in the same plane as the plating, the plating shows: drawn at the same
      // depth, the two flickered through each other in stripes)
      if (child.isMesh && child.material.name === 'Hull') Object.assign(child.material, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })
      const skin = child.isMesh && skins[child.material.name]
      if (!skin || child.material.map) return
      child.material.map = skin[0]
      child.material.bumpMap = skin[1]
      child.material.bumpScale = BUMP
      child.material.needsUpdate = true
    })
    return scene
  })()
  return model
}

/** Whether a part of the model shows on this station. */
function shows(part, object) {
  if (part === 'frame') return true
  if (object.type === 'shell') return false
  const built = BUILDINGS.filter((building) => object[building])
  if (part === 'complete') return built.length === BUILDINGS.length
  if (part.startsWith('bracket-')) return !built.includes(part.slice('bracket-'.length))
  return built.includes(part)
}

// The model's parts that show for a station's state, joined into one mesh for each material: a dozen
// and more pieces a station become five at most, and every station in the same state shares them.
const assembled = new Map()
function assemble(scene, object) {
  const parts = scene.children.filter((node) => shows(node.name, object))
  const key = parts.map((node) => node.name).join('+')
  if (!assembled.has(key)) {
    scene.updateMatrixWorld(true)
    const byMaterial = new Map()
    for (const part of parts) {
      part.traverse((child) => {
        if (!child.isMesh) return
        if (!byMaterial.has(child.material)) byMaterial.set(child.material, [])
        byMaterial.get(child.material).push(child.geometry.clone().applyMatrix4(child.matrixWorld))
      })
    }
    const whole = new THREE.Group()
    for (const [material, pieces] of byMaterial) {
      const joined = pieces.length > 1 ? mergeGeometries(pieces) : pieces[0]
      // (pieces that can't be joined, their attributes differing, stay as they are)
      for (const geometry of joined ? [joined] : pieces) whole.add(new THREE.Mesh(geometry, material))
    }
    assembled.set(key, whole)
  }
  return assembled.get(key)
}

export function createStation(object) {
  const group = new THREE.Group()
  let current = object
  let copy = null
  let scene = null
  let disposed = false

  const showParts = () => {
    if (!scene) return
    if (copy) group.remove(copy)
    copy = assemble(scene, current).clone()
    group.add(copy)
  }
  // The little craft about it (three/station-traffic.js): made the first time they'd be big enough
  // to see, and again when the station has grown.
  let traffic = null
  let trafficCount = 0
  const fly = (seen) => {
    const count = seen ? trafficOf(current) : trafficCount
    if (seen && (!traffic || count !== trafficCount)) {
      if (traffic) { group.remove(traffic.mesh); traffic.dispose() }
      traffic = createTraffic((trafficCount = count), seedOf(current))
      group.add(traffic.mesh)
    }
    if (traffic) traffic.mesh.visible = seen
  }
  station().then((loaded) => {
    if (disposed) return
    scene = loaded
    showParts()
  })

  // A clamp at a pad, in its own turned group (x out through the pad, y along its face, z up). Made
  // when a ship first asks for it and put away once it's back against the pad: fifteen stations'
  // worth of idle clamps was a lot of pieces to walk every frame.
  const clamps = new Map()
  const clampAt = (pad) => {
    if (!clamps.has(pad) && PADS.includes(pad)) {
      const clamp = createClamp(DOCK_3D.face)
      clamp.group.rotation.z = -rad(pad)
      group.add(clamp.group)
      clamps.set(pad, clamp)
    }
    return clamps.get(pad)
  }

  return {
    group,
    setClamp(pad, state) {
      ;(state ? clampAt(pad) : clamps.get(pad))?.set(state)
    },
    update({ now, stage, sprite, scale, pixels = 1 }) {
      flyTraffic(now)
      fly(CRAFT_LENGTH * scale * pixels >= TRAFFIC_FROM_PX)
      for (const [pad, clamp] of clamps) {
        if (!clamp.update(now)) continue
        group.remove(clamp.group)
        clamp.dispose()
        clamps.delete(pad)
      }
      // on an asteroid: stand on its deck and turn with it, not on its own
      const rock = current.onAsteroid ? stage.bodyOf(sprite.orbiting) : null
      if (rock) {
        group.rotation.z = rock.group.rotation.z
        if (rock.deck != null) group.position.z = rock.deck * rock.group.scale.x
      }
    },
    refresh(next) {
      current = next
      showParts()
    },
    dispose() {
      disposed = true
      for (const clamp of clamps.values()) clamp.dispose()
      traffic?.dispose()
    }
  }
}
