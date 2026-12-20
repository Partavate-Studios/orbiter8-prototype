// What planets and moons share in the 3D layer (three/bodies/planet.js, moon.js): how they stand, the
// shadows they throw on each other, and a queue for painting their maps.
//
// Shadows are worked out in the shader, not with shadow maps: each surface is given the few balls
// that could shade it (a planet its moons, a moon its planet), and a point is dark where the line
// from it toward the star passes through one of them. Everything is measured from the shaded body's
// own middle, in world units with y up (three/stage.js, "Coordinates"), so the numbers stay small.
import * as THREE from 'three'

/**
 * How bodies stand. The map is seen from straight above, but a planet seen pole-on shows little of
 * its face, so planets and moons stand as their SVG art does: north up the screen, leaning toward
 * the viewer by as much as the SVG rings are tipped (an ellipse 20 by 6), and rolled as those are.
 */
export const LEAN = Math.asin(6 / 20)
export const ROLL = (18 * Math.PI) / 180

/** The most balls one surface is shaded by (the most moons a planet has is a handful). */
export const MAX_CASTERS = 8

/**
 * The uniforms a shaded material needs, to be filled every frame.
 * @param {object} [options]
 * @param {number} [options.depth]  how dark a shadow is: 1 leaves only the night's own light
 * @param {number} [options.soft]  how much of a shadow's radius its edge fades over
 * @param {boolean} [options.facing]  shade only the side toward the star (a ball shaded by something
 *   smaller than itself: the line toward the star comes out of its far side too)
 * @param {number} [options.rim]  the pale rim of air at the limb, 0 for none
 */
export function shadowUniforms({ depth = 1, soft = 0.1, facing = false, rim = 0 } = {}) {
  return {
    uPlane: { value: new THREE.Matrix4() },
    uSun: { value: new THREE.Vector3(1, 0, 0) },
    uCasters: { value: Array.from({ length: MAX_CASTERS }, () => new THREE.Vector4()) },
    uCount: { value: 0 },
    uDepth: { value: depth },
    uSoft: { value: soft },
    uFacing: { value: facing ? 1 : 0 },
    uRim: { value: rim }
  }
}

/**
 * Teaches a material the shadows (and the rim of air). `lit`: a material the stage's lights shade
 * (a shadow leaves it the night's light); otherwise a plain one (a shadow just darkens it).
 */
export function shadowed(material, uniforms, lit = true) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uPlane;\nvarying vec3 vPlane;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlane = (uPlane * vec4(position, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSun;
        uniform vec4 uCasters[${MAX_CASTERS}];
        uniform int uCount;
        uniform float uDepth;
        uniform float uSoft;
        uniform float uFacing;
        uniform float uRim;
        varying vec3 vPlane;`
      )
      .replace(
        '#include <map_fragment>',
        lit
          ? `#include <map_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), uRim * pow(1.0 - clamp(normalize(vNormal).z, 0.0, 1.0), 4.0));`
          : '#include <map_fragment>'
      )
      .replace(
        '#include <opaque_fragment>',
        `float shade = 0.0;
        for (int i = 0; i < ${MAX_CASTERS}; i++) {
          if (i >= uCount) break;
          vec3 to = uCasters[i].xyz - vPlane;
          float along = dot(to, uSun);
          float radius = uCasters[i].w;
          float miss = length(to - along * uSun);
          shade = max(shade, step(0.0, along) * (1.0 - smoothstep(radius * (1.0 - uSoft), radius * (1.0 + uSoft), miss)));
        }
        shade *= uDepth * mix(1.0, smoothstep(0.0, 0.2, dot(normalize(vPlane), uSun)), uFacing);
        outgoingLight = mix(outgoingLight, ${lit ? 'diffuseColor.rgb * ambientLightColor * RECIPROCAL_PI' : 'outgoingLight * 0.12'}, shade);
        #include <opaque_fragment>`
      )
  }
  // (one program for all of a kind, whatever their uniforms hold)
  material.customProgramCacheKey = () => 'body-shadows-' + (lit ? 'lit' : 'plain')
  return material
}

const step = new THREE.Matrix4()
/**
 * Writes the matrix that takes a mesh's own points to world units from its body's middle: the body's
 * group as the stage has just placed it (its turn and scale, not its place), then each node down to
 * the mesh.
 * @param {THREE.Matrix4} target
 * @param {THREE.Group} group  the body's group
 * @param {...THREE.Object3D} nodes  the nodes between the group and the mesh, outermost first
 */
export function planeMatrix(target, group, ...nodes) {
  target.makeRotationZ(group.rotation.z).scale(group.scale)
  for (const node of nodes) {
    node.updateMatrix()
    target.multiply(step.copy(node.matrix))
  }
  return target
}

/** The direction from a place in the world (a sprite's position: y down) to the star, in the stage's frame. */
export function towardStar(target, position) {
  const far = Math.hypot(position.x, position.y) || 1
  return target.set(-position.x / far, position.y / far, 0)
}

/** A number from a body's key, the same every time: what makes one moon unlike the next. */
export function seedOf(key) {
  let hash = 2166136261
  for (const char of String(key)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return hash >>> 0
}

/** A small seeded random stream. */
export function stream(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Painting a map takes a few milliseconds to a few tens: a system's worth in one frame would be a
// hitch, so they are painted one at a time, between frames.
const jobs = []
function run() {
  const job = jobs.shift()
  try {
    job()
  } finally {
    if (jobs.length) setTimeout(run)
  }
}
/** Runs a job soon, after those already waiting. */
export function later(job) {
  jobs.push(job)
  if (jobs.length === 1) setTimeout(run)
}
