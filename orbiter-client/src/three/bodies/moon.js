// A moon in 3D. (A stand-in: a plain lavender ball.)
import * as THREE from 'three'
import { ART } from '@/libs/sprite-types'

const ball = new THREE.SphereGeometry(ART.moon, 32, 16)
const material = new THREE.MeshStandardMaterial({ color: 0xe5cfff, roughness: 1 })

export function createMoon() {
  const group = new THREE.Group()
  group.add(new THREE.Mesh(ball, material))
  return { group }
}
