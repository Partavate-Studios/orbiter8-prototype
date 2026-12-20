// Small spotlights that bodies shine on themselves and each other: a ship's own lamp on its lettering,
// a station's lamp on the ship coming in to dock. A fixed few are kept in the scene, dark when not
// asked for: adding or removing a light makes three.js rebuild every material's shader, and each one
// costs a little in every lit pixel. Some of them cast shadows (Koda, 2026-12-20: the clamp's arms on
// the ship they hold): each of those draws what's in its beam once more a frame while it's lit, so
// they are fewer still, and only what's marked `castShadow` is drawn for them. Asked for again every frame; when more are
// wanted than there are, they go to my ship and the selected one first, then to whatever is nearest
// the middle of the view (so every ship at the port I'm looking at is lit, and far ones go without).
import * as THREE from 'three'

const SHADOW_MAP = 512
export function createSpots(scene, count = 6, shadows = 0) {
  const lamps = Array.from({ length: count + shadows }, (_, i) => {
    // (decay 0: as bright all along its reach, fading out only toward its end)
    const lamp = new THREE.SpotLight(0xffffff, 0, 1, 0.4, 0.8, 0)
    if (i >= count) {
      lamp.castShadow = true
      lamp.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP)
      lamp.shadow.bias = -0.0015
      lamp.shadow.autoUpdate = false // (drawn only in a frame it's lit: settle)
    }
    scene.add(lamp, lamp.target)
    return lamp
  })
  const asked = []
  let used = 0
  return {
    /** Before the bodies are updated: every lamp goes dark until asked for again. */
    reset() {
      used = 0
      for (const lamp of lamps) lamp.intensity = 0
    },
    /**
     * Asks for a lamp this frame; `settle` hands them out.
     * @param {object} lamp
     * @param {THREE.Vector3} lamp.from  where it is, in the scene's units
     * @param {THREE.Vector3} lamp.at  what it points at
     * @param {number} lamp.reach  how far its light goes, in the scene's units
     * @param {number} lamp.strength
     * @param {number|string} [lamp.color]
     * @param {number} [lamp.angle]  half its cone, in radians
     * @param {boolean} [lamp.first]  ahead of the others when lamps run short
     * @param {boolean} [lamp.shadow]  casts shadows, if a lamp that can is free
     */
    shine({ from, at, reach, strength, color = 0xffffff, angle = 0.4, first = false, shadow = false }) {
      if (!(strength > 0)) return
      // (the askers reuse their vectors, so each request keeps its own copies)
      const ask = asked[used] ??= { from: new THREE.Vector3(), at: new THREE.Vector3() }
      used++
      ask.from.copy(from)
      ask.at.copy(at)
      Object.assign(ask, { reach, strength, color, angle, first, shadow })
    },
    /** After the bodies are updated: lights the lamps asked for, nearest (x, y) in the scene first. */
    settle(x, y) {
      const wanted = asked.slice(0, used)
      for (const ask of wanted) ask.far = ask.first ? -1 : Math.hypot(ask.at.x - x, ask.at.y - y)
      wanted.sort((a, b) => a.far - b.far)
      let plain = 0
      let casting = count
      for (const ask of wanted) {
        // (one that would cast shadows makes do with a plain lamp when the casting ones are taken)
        const lamp = ask.shadow && casting < lamps.length ? lamps[casting++] : plain < count ? lamps[plain++] : null
        if (!lamp) continue
        lamp.position.copy(ask.from)
        lamp.target.position.copy(ask.at)
        lamp.target.updateMatrixWorld()
        lamp.distance = ask.reach
        lamp.angle = ask.angle
        lamp.color.set(ask.color)
        lamp.intensity = ask.strength
        if (lamp.castShadow) {
          // (the scene's units are pixels: a near plane that suits the beam, for the depth it can tell apart)
          lamp.shadow.camera.near = ask.reach * 0.08
          lamp.shadow.camera.updateProjectionMatrix()
          lamp.shadow.needsUpdate = true
        }
      }
    }
  }
}
