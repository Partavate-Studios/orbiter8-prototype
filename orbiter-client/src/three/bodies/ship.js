// A ship in 3D. (A stand-in: a plain cone.) The SVG ship is drawn nose down its sprite's y (turned
// 180°, sprite-transform.svg.vue), which is +y here.
import * as THREE from 'three'
import { SHIP_LENGTH } from '@/libs/sprite-types'

const cone = new THREE.ConeGeometry(SHIP_LENGTH * 0.25, SHIP_LENGTH, 16)
const material = new THREE.MeshStandardMaterial({ color: 0xf1eef6, roughness: 0.8 })

export function createShip() {
  const group = new THREE.Group()
  group.add(new THREE.Mesh(cone, material))
  return { group }
}
