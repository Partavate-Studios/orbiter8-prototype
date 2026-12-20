// A space station (or one still being built: a shell) in 3D. (A stand-in: a plain six-sided slab.)
import * as THREE from 'three'
import { ART } from '@/libs/sprite-types'

const slab = new THREE.CylinderGeometry(ART.station, ART.station, 2, 6).rotateX(Math.PI / 2)
const material = new THREE.MeshStandardMaterial({ color: 0xf1eef6, roughness: 0.8 })

export function createStation() {
  const group = new THREE.Group()
  group.add(new THREE.Mesh(slab, material))
  return { group }
}
