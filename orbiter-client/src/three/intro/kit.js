// Small helpers the intro's scene is built with: eases, boxes placed by their corner, canvas textures,
// and one disposer for a whole tree. Units are metres, y up.
import * as THREE from 'three'

export const clamp01 = (x) => Math.min(1, Math.max(0, x))
export const lerp = (a, b, t) => a + (b - a) * t
/** Smoothstep and smootherstep over 0..1 (clamped): the second starts and stops with no jolt at all. */
export const ease = (x) => {
  const t = clamp01(x)
  return t * t * (3 - 2 * t)
}
export const smoother = (x) => {
  const t = clamp01(x)
  return t * t * t * (t * (t * 6 - 15) + 10)
}
/** How far t is through a..b, clamped to 0..1. */
export const span = (t, a, b) => clamp01((t - a) / (b - a))
export const rad = THREE.MathUtils.degToRad

/** A seeded random stream, so the room and the city are the same every visit. */
export function stream(seed) {
  let s = seed >>> 0
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
}

export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o })
export const glow = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o })

export function textureOf(canvas, o = {}) {
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = o.anisotropy ?? 8
  if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}
export function makeCanvas(w, h, paint) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h })
  paint?.(c.getContext('2d'), w, h)
  return c
}
export const canvasTexture = (w, h, paint, o) => textureOf(makeCanvas(w, h, paint), o)

/** Builders that add to one parent: meshes cast and receive shadows unless told not to. */
export function builders(root) {
  function add(geometry, material, x, y, z, o = {}) {
    const m = new THREE.Mesh(geometry, material)
    m.position.set(x, y, z)
    m.castShadow = o.cast ?? true
    m.receiveShadow = o.receive ?? true
    if (o.rx) m.rotation.x = o.rx
    if (o.ry) m.rotation.y = o.ry
    if (o.rz) m.rotation.z = o.rz
    ;(o.parent ?? root).add(m)
    return m
  }
  /** A box from its lowest corner and its size. */
  const block = (x, y, z, w, h, d, material, o) =>
    add(new THREE.BoxGeometry(w, h, d), material, x + w / 2, y + h / 2, z + d / 2, o)
  return { add, block }
}

/** Frees every geometry, material and texture under a root. */
export function disposeTree(root) {
  const seen = new Set()
  const free = (x) => {
    if (x && !seen.has(x)) {
      seen.add(x)
      x.dispose?.()
    }
  }
  root.traverse((node) => {
    free(node.geometry)
    for (const material of [].concat(node.material ?? [])) {
      for (const value of Object.values(material)) if (value?.isTexture) free(value)
      for (const uniform of Object.values(material.uniforms ?? {})) if (uniform?.value?.isTexture) free(uniform.value)
      free(material)
    }
    node.shadow?.map?.dispose?.()
  })
}
