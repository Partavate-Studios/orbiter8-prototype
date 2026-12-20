// A belt's large asteroid in 3D. (A stand-in: a plain rough ball in its composition's colour.)
import * as THREE from 'three'
import { ART } from '@/libs/sprite-types'
import { BELT } from '@/libs/palette'

const rock = new THREE.IcosahedronGeometry(ART.asteroid, 2)

export function createAsteroid(object) {
  const group = new THREE.Group()
  group.add(new THREE.Mesh(rock, new THREE.MeshStandardMaterial({ color: BELT.rock[object.composition] ?? BELT.rock[0], roughness: 1, flatShading: true })))
  return { group }
}
