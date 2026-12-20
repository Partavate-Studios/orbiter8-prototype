// A moon in 3D: a small cratered ball in the SVG moon's lavender, each with a map of its own
// (three/moon-texture.js), turning slowly. It goes dark while its planet stands between it and the
// star (three/planet-shading.js).
import * as THREE from 'three'
import { ART, spriteScaleOf } from '@/libs/sprite-types'
import { moonMaps } from '../moon-texture.js'
import { LEAN, later, planeMatrix, seedOf, shadowUniforms, shadowed, towardStar } from '../planet-shading.js'

const ball = new THREE.SphereGeometry(ART.moon, 48, 24)
const PLAIN = 0xcbb8e8 // until its map is painted
const TURN_SECONDS = 240 // about one turn in this long, each moon a little faster or slower
const RELIEF = 3 // how strongly the light picks out the craters

export function createMoon(object) {
  const group = new THREE.Group()
  const seed = seedOf(object.key ?? 'moon')
  const uniforms = shadowUniforms({ soft: 0.06, depth: 0.85 })
  const material = shadowed(new THREE.MeshStandardMaterial({ color: PLAIN, roughness: 1, metalness: 0 }), uniforms)
  // stands as the planets do, so its craters cross its face as it turns
  const axis = new THREE.Group()
  axis.rotation.order = 'ZXY'
  axis.rotation.x = LEAN
  axis.add(new THREE.Mesh(ball, material))
  group.add(axis)

  const start = (seed % 1000) / 1000
  const period = TURN_SECONDS * 1000 * (0.7 + ((seed >>> 10) % 100) / 160)
  let maps = null
  let asked = false
  let gone = false

  function paint() {
    if (gone) return
    const { color, height } = moonMaps(seed)
    maps = [new THREE.CanvasTexture(color), new THREE.CanvasTexture(height)]
    maps[0].colorSpace = THREE.SRGBColorSpace
    for (const map of maps) {
      map.wrapS = THREE.RepeatWrapping
      map.anisotropy = 4
    }
    material.map = maps[0]
    material.bumpMap = maps[1]
    material.bumpScale = RELIEF
    material.color.set(0xffffff)
    material.needsUpdate = true
  }

  return {
    group,
    update({ sprite, sprites, objects, gameTime }) {
      // (painted when first seen: most moons of a system are never looked at closely)
      if (!asked) {
        asked = true
        later(paint)
      }
      axis.rotation.z = -group.rotation.z
      axis.rotation.y = ((gameTime / period + start) % 1) * Math.PI * 2
      planeMatrix(uniforms.uPlane.value, group, axis)
      towardStar(uniforms.uSun.value, sprite.position)
      const planet = sprites[sprite.orbiting]
      uniforms.uCount.value = 0
      if (planet?.type !== 'planet') return
      uniforms.uCasters.value[0].set(
        planet.position.x - sprite.position.x,
        -(planet.position.y - sprite.position.y),
        0,
        ART.planet * spriteScaleOf(planet.object, objects)
      )
      uniforms.uCount.value = 1
    },
    dispose() {
      gone = true
      maps?.forEach((map) => map.dispose())
      material.dispose()
    }
  }
}
