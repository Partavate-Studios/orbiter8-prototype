// Little craft flying round a station (Koda, 2026-12-20: "little ships flying around the station",
// "in the most efficient way"). Temporary art: a dart with two pods and a lit tail.
//
// A station's whole swarm is one draw: one small model, instanced, each craft's path (an ellipse
// round the station, tilted its own way, at its own height and pace) held in two attributes and
// flown in the vertex shader from the time alone. Nothing is updated per craft, and every station
// shares the model, the material and its one `time`. Lit by the star like everything else.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** A craft's length, in the station art's units (the station is 14.5 across, the Orbiter 8 7.5 long). */
export const CRAFT_LENGTH = 1
// How many: builders round a shell, then more traffic with the port and each building.
const COUNT = { shell: 3, port: 6, building: 3 }
// Paths, in the station art's units: how far out, how squashed, how high over the station, and how
// long a lap takes (seconds). Slow: this is scenery.
const PATH = { near: 9.5, far: 19, squash: [0.55, 1], height: [2.5, 5.5], lap: [38, 90], size: [0.38, 0.65] }
const PAINT = 0xd6d2e2
const TAIL = new THREE.Color(0xb9a2ff).multiplyScalar(1.1)

// The model: nose along +x, CRAFT_LENGTH long, seen from +z.
const model = (() => {
  const piece = (geometry, glow) => {
    const flat = geometry.toNonIndexed()
    flat.deleteAttribute('uv')
    flat.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(flat.attributes.position.count).fill(glow), 1))
    return flat
  }
  const hull = new THREE.ConeGeometry(0.17, 0.8, 5).rotateZ(-Math.PI / 2).translate(0.1, 0, 0)
  const cabin = new THREE.BoxGeometry(0.34, 0.26, 0.16).translate(-0.2, 0, 0.04)
  const pod = (side) => new THREE.BoxGeometry(0.4, 0.1, 0.1).translate(-0.28, side * 0.24, 0)
  // (seen from above, so the lit tail is a patch on top of each pod's end, not its back face)
  const tail = (side) => new THREE.PlaneGeometry(0.16, 0.1).translate(-0.4, side * 0.24, 0.052)
  const whole = mergeGeometries([
    piece(hull, 0), piece(cabin, 0), piece(pod(1), 0), piece(pod(-1), 0),
    piece(tail(1), 1), piece(tail(-1), 1)
  ])
  whole.computeVertexNormals()
  return whole
})()

const time = { value: 0 }
const material = (() => {
  const made = new THREE.MeshLambertMaterial({ color: PAINT, flatShading: true })
  made.onBeforeCompile = (shader) => {
    shader.uniforms.time = time
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 path; // how far out along and across its ellipse, the ellipse's turn, its height
        attribute vec3 pace; // where on its lap it starts (radians), radians a second (signed), its size
        attribute float glow;
        uniform float time;
        varying float vGlow;`)
      .replace('#include <beginnormal_vertex>', `
        float lap = pace.x + pace.y * time;
        vec2 round_ = vec2(cos(lap), sin(lap));
        vec2 lean = vec2(cos(path.z), sin(path.z));
        mat2 turned = mat2(lean.x, lean.y, -lean.y, lean.x);
        vec2 craftAt = turned * (round_ * path.xy);
        vec2 nose = normalize(turned * (vec2(-round_.y, round_.x) * path.xy)) * sign(pace.y);
        mat2 facing = mat2(nose.x, nose.y, -nose.y, nose.x);
        vGlow = glow;
        #include <beginnormal_vertex>
        objectNormal.xy = facing * objectNormal.xy;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed *= pace.z;
        transformed.xy = facing * transformed.xy + craftAt;
        transformed.z += path.w;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vGlow * vec3(${TAIL.r.toFixed(3)}, ${TAIL.g.toFixed(3)}, ${TAIL.b.toFixed(3)});`)
  }
  made.customProgramCacheKey = () => 'station-traffic'
  return made
})()

/** How many craft a station has about it (libs: its buildings, as bodies/station.js reads them). */
export function trafficOf(object) {
  if (object.type === 'shell') return COUNT.shell
  return COUNT.port + COUNT.building * ['yard', 'armory', 'autofactory'].filter((building) => object[building]).length
}

// (mulberry32: the same station has the same traffic every time)
function random(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * A swarm of `count` craft, to add to a station's group.
 * @param {number} count
 * @param {number} seed
 * @returns {{ mesh: THREE.Mesh, dispose(): void }}
 */
export function createTraffic(count, seed) {
  const next = random(seed * 2654435761 + 97)
  const between = ([low, high]) => low + (high - low) * next()
  const path = new Float32Array(count * 4)
  const pace = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const along = PATH.near + (PATH.far - PATH.near) * next() ** 1.5 // (more of them close in)
    path.set([along, along * between(PATH.squash), next() * Math.PI * 2, between(PATH.height)], i * 4)
    const speed = (Math.PI * 2) / between(PATH.lap)
    pace.set([next() * Math.PI * 2, next() < 0.7 ? speed : -speed, between(PATH.size)], i * 3)
  }
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.setAttribute('position', model.attributes.position)
  geometry.setAttribute('normal', model.attributes.normal)
  geometry.setAttribute('glow', model.attributes.glow)
  geometry.setAttribute('path', new THREE.InstancedBufferAttribute(path, 4))
  geometry.setAttribute('pace', new THREE.InstancedBufferAttribute(pace, 3))
  geometry.instanceCount = count
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false // (its craft are placed in the shader)
  return { mesh, dispose: () => geometry.dispose() }
}

/** How fast the craft fly, 1 as in the game; the title's view slows them (Koda: 40% slower there). */
let pace = 1
export function setTrafficPace(value) {
  pace = value
}

/** Once a frame, by any station: the clock every craft flies by (seconds). */
export function flyTraffic(now) {
  time.value = (now / 1000) * pace
}
