// The flying car: one plain model for every car in the street (only the paint differs), and the buzz
// one makes going past. Metres, y up, nose towards +z; about 4 m long.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** The paints: muted, as everything is down here. A car's colour is the only thing its own. */
export const FLYER_PAINTS = ['#463d6e', '#2f4a5c', '#6b3a4a', '#77726a', '#3c5a48', '#86683c']

const smooth = (a, b, x) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return k * k * (3 - 2 * k)
}

/** Paints a part: the instance's colour is multiplied by this (1 takes the paint, dark stays dark). */
function shade(geometry, level) {
  const count = geometry.attributes.position.count
  const colors = new Float32Array(count * 3).fill(level)
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geometry
}

/**
 * The car's parts, to draw as instances that share one matrix:
 * `body` (takes the instance colour; has vertex colours), `heads`, `tails` and `under` (the glow beneath and
 * the two thrusters: vertex colours, to draw added on).
 */
export function flyerParts() {
  // the hull: a wedge, narrow and low at the nose, pinched a little at the tail, tucked in underneath
  const hull = new THREE.BoxGeometry(1.8, 0.6, 4, 2, 1, 6)
  const at = hull.attributes.position
  for (let i = 0; i < at.count; i++) {
    const u = at.getZ(i) / 2
    const nose = smooth(0.1, 1, u)
    const tail = smooth(0.55, 1, -u)
    let x = at.getX(i) * (1 - 0.6 * nose - 0.22 * tail)
    let y = at.getY(i)
    if (y > 0) y = y * (1 - 0.75 * nose - 0.3 * tail) + (x === 0 ? 0.06 : 0)
    else {
      x *= 0.78
      y = y * (1 - 0.45 * nose) + 0.12 * tail
    }
    at.setXYZ(i, x, y, at.getZ(i))
  }
  // the canopy: dark glass, raked back
  const canopy = new THREE.BoxGeometry(1.1, 0.42, 1.9, 1, 1, 1)
  const glass = canopy.attributes.position
  for (let i = 0; i < glass.count; i++) {
    if (glass.getY(i) < 0) continue
    const z = glass.getZ(i)
    glass.setXYZ(i, glass.getX(i) * 0.58, glass.getY(i), z > 0 ? z - 0.75 : z + 0.35)
  }
  canopy.translate(0, 0.44, 0.15)
  // a pod each side at the back, where the lift comes from
  const pods = [-1, 1].map((side) =>
    shade(new THREE.CylinderGeometry(0.2, 0.26, 1.5, 6).rotateX(Math.PI / 2).translate(side * 0.92, -0.05, -1.05), 0.5)
  )
  const body = mergeGeometries([shade(hull, 1), shade(canopy, 0.07), ...pods].map((g) => g.toNonIndexed()))
  body.computeVertexNormals()

  // the glow underneath: bright in the middle, nothing at the edge (drawn added on, so it reads as light)
  const pool = new THREE.PlaneGeometry(2.2, 4.4, 2, 2).rotateX(Math.PI / 2).translate(0, -0.36, -0.2)
  const poolColors = new Float32Array(pool.attributes.position.count * 3)
  poolColors.set([0.5, 0.5, 0.5], 4 * 3)
  pool.setAttribute('color', new THREE.BufferAttribute(poolColors, 3))
  const burners = [-1, 1].map((side) =>
    shade(new THREE.CircleGeometry(0.17, 6).rotateY(Math.PI).translate(side * 0.92, -0.05, -1.81), 1)
  )
  const under = mergeGeometries([pool, ...burners].map((g) => g.toNonIndexed()))

  return {
    body,
    heads: new THREE.BoxGeometry(0.62, 0.07, 0.05).translate(0, 0.02, 2.0),
    tails: new THREE.BoxGeometry(1.2, 0.09, 0.05).translate(0, 0.16, -2.0),
    under
  }
}

/**
 * The buzz of a car going past: two saws a little apart through a filter, falling in pitch as it goes by,
 * crossing from one ear to the other. It's ambience: quiet, and quieter with distance.
 * Makes no sound before the player has touched the page (browsers wouldn't let it anyway).
 * @returns {{ play: (pass: { distance: number, pan?: number, sweep?: number, speed?: number, in?: number }, volume: number, scale?: { loud?: number, long?: number, reach?: number }) => void, dispose: () => void }}
 *   `volume` is the game's effects volume, 0 to 1
 */
export function flybySound() {
  let ctx = null
  return {
    /** `loud`, `long` and `reach` scale it (outside on the balcony it's louder, longer and heard further than
     *  through the glass). `in`: seconds until the car is level with you; the swell peaks then. Passes overlap. */
    play({ distance, pan = 0, sweep = 0, speed = 12, in: soon = 0 }, volume, { loud = 1, long = 1, reach = 1 } = {}) {
      if (!(volume > 0) || typeof AudioContext === 'undefined') return
      if (globalThis.navigator?.userActivation && !globalThis.navigator.userActivation.hasBeenActive) return
      try {
        ctx ??= new AudioContext()
        if (ctx.state !== 'running') {
          // (not this one: by the time it's running the car has gone)
          ctx.resume()?.catch?.(() => {})
          return
        }
        const near = Math.max(0, 1 - distance / (20 * reach))
        const peak = Math.min(0.6, 0.11 * loud * volume * near * near)
        if (peak < 0.002) return
        const T = Math.max(1.2, Math.min(2.6, 26 / speed)) * long
        const t = ctx.currentTime + Math.max(0, soon - T * 0.4)
        const pitch = 70 + speed * 3.2
        const out = ctx.createGain()
        out.gain.setValueAtTime(0.0001, t)
        out.gain.exponentialRampToValueAtTime(peak, t + T * 0.4)
        out.gain.exponentialRampToValueAtTime(0.0001, t + T)
        const filter = ctx.createBiquadFilter()
        filter.type = 'lowpass'
        filter.Q.value = 2
        filter.frequency.setValueAtTime(500, t)
        filter.frequency.exponentialRampToValueAtTime(600 + 1400 * near, t + T * 0.4)
        filter.frequency.exponentialRampToValueAtTime(300, t + T)
        let last = filter
        if (ctx.createStereoPanner) {
          const side = ctx.createStereoPanner()
          const clamp = (x) => Math.max(-1, Math.min(1, x))
          side.pan.setValueAtTime(clamp(pan - sweep * 0.7), t)
          side.pan.linearRampToValueAtTime(clamp(pan + sweep * 0.7), t + T)
          filter.connect(side)
          last = side
        }
        last.connect(out).connect(ctx.destination)
        for (const detune of [1, 1.507]) {
          const saw = ctx.createOscillator()
          saw.type = 'sawtooth'
          // (higher coming, lower going: more than the real thing, so it reads)
          saw.frequency.setValueAtTime(pitch * detune * 1.1, t)
          saw.frequency.setValueAtTime(pitch * detune * 1.1, t + T * 0.3)
          saw.frequency.exponentialRampToValueAtTime(pitch * detune * 0.84, t + T * 0.6)
          saw.connect(filter)
          saw.start(t)
          saw.stop(t + T + 0.05)
          saw.onended = () => saw.disconnect()
        }
        setTimeout(() => out.disconnect(), (t - ctx.currentTime + T + 0.2) * 1000)
      } catch {
        // no audio here: fine
      }
    },
    dispose() {
      ctx?.close?.().catch?.(() => {})
      ctx = null
    }
  }
}
