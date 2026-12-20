// Small spotlights that bodies shine on themselves and each other: a ship's own lamp on its lettering,
// a station's lamp on the ship coming in to dock (only for my ship and the one selected: bodies/ship.js). A fixed few are kept in the scene, dark when not
// asked for: adding or removing a light makes three.js rebuild every material's shader, and each one
// costs a little in every lit pixel. They cast no shadows. Asked for again every frame; when more are
// wanted than there are, the later ones go without.
import * as THREE from 'three'

export function createSpots(scene, count = 3) {
  const lamps = Array.from({ length: count }, () => {
    // (decay 0: as bright all along its reach, fading out only toward its end)
    const lamp = new THREE.SpotLight(0xffffff, 0, 1, 0.4, 0.8, 0)
    scene.add(lamp, lamp.target)
    return lamp
  })
  let used = 0
  return {
    /** Before the bodies are updated: every lamp goes dark until asked for again. */
    reset() {
      used = 0
      for (const lamp of lamps) lamp.intensity = 0
    },
    /**
     * Lights a lamp this frame.
     * @param {object} lamp
     * @param {THREE.Vector3} lamp.from  where it is, in the scene's units
     * @param {THREE.Vector3} lamp.at  what it points at
     * @param {number} lamp.reach  how far its light goes, in the scene's units
     * @param {number} lamp.strength
     * @param {number|string} [lamp.color]
     * @param {number} [lamp.angle]  half its cone, in radians
     */
    shine({ from, at, reach, strength, color = 0xffffff, angle = 0.4 }) {
      if (used >= lamps.length || !(strength > 0)) return
      const lamp = lamps[used++]
      lamp.position.copy(from)
      lamp.target.position.copy(at)
      lamp.target.updateMatrixWorld()
      lamp.distance = reach
      lamp.angle = angle
      lamp.color.set(color)
      lamp.intensity = strength
    }
  }
}
