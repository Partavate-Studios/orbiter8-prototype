// A planet in 3D. (A stand-in: a plain ball in the planet's class colour.)
import * as THREE from 'three'
import { ART } from '@/libs/sprite-types'
import { PLANET_COLORS } from '@/libs/palette'

const ball = new THREE.SphereGeometry(ART.planet, 64, 32)

export function createPlanet(object) {
  const group = new THREE.Group()
  const colors = PLANET_COLORS[object.class] ?? PLANET_COLORS[1]
  group.add(new THREE.Mesh(ball, new THREE.MeshStandardMaterial({ color: colors.mid, roughness: 1 })))
  return { group }
}
