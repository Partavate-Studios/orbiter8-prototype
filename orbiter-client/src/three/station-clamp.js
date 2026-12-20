// A station pad's docking clamp (docs/mockups/station-3d/docking.html): a sleeve on the pad's face, a
// boom of two tubes (the thin one sliding out of the thick one), a head plate where it touches the
// ship, and two fingers that slide out past it, open, and close above and below what it holds. Lights
// on the fingers come on when it's locked.
//
// Built in the station art's units, in the pad's own directions: x out from the station through the
// pad, y along the pad's face, z up out of the orbital plane. It eases toward the last state it was
// given (bodies/index.js, setClamp), and folds back against the face when nobody has set it for a while.
import * as THREE from 'three'

const FORGET = 500 // ms without a set before it retracts by itself
const RATE = 4 // per second: how fast it closes on the state it was given
const WIDE = 0.42 // the head and fingers, along the pad's face
const REST = { grip: 0.32, deep: 0.02, open: 0, lit: 0 } // retracted: fingers folded in, lights out
const WINDOWS = 0xffdb9e // the amber of the station's windows
const LAMP_DIM = 0.1
const LAMP_LIT = 2.7

const alongX = (geometry) => geometry.rotateZ(-Math.PI / 2) // a cylinder made upright, laid along x
const GEOMETRY = {
  sleeve: alongX(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 20)),
  thick: alongX(new THREE.CylinderGeometry(0.3, 0.3, 1, 20).translate(0, 0.5, 0)),
  thin: alongX(new THREE.CylinderGeometry(0.22, 0.22, 1, 20).translate(0, 0.5, 0)),
  plate: new THREE.BoxGeometry(0.16, WIDE + 0.2, 1), // its height is set by the grip
  bar: new THREE.BoxGeometry(1, WIDE, 0.12).translate(0.5, 0, 0), // its length is set by how far it's slid
  pad: new THREE.BoxGeometry(0.3, WIDE - 0.08, 0.05),
  light: new THREE.BoxGeometry(0.16, WIDE * 0.5, 0.03)
}
const MATERIAL = {
  paint: new THREE.MeshStandardMaterial({ color: 0xf1eef6, roughness: 0.8 }),
  trim: new THREE.MeshStandardMaterial({ color: 0xb3a8c9, roughness: 0.8 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2a2340, roughness: 0.9 })
}
const seats = new Map() // the head's seat, by its size (it's narrower on a thin hull)

/** One clamp, its face `face` out from the station's middle. */
export function createClamp(face) {
  const rest = { reach: face + 0.16, ...REST }
  const group = new THREE.Group()
  // its own lamp material: each clamp's lights come on by themselves
  const lamp = new THREE.MeshStandardMaterial({ color: WINDOWS, emissive: WINDOWS, emissiveIntensity: LAMP_DIM })

  const sleeve = new THREE.Mesh(GEOMETRY.sleeve, MATERIAL.trim)
  sleeve.position.x = face + 0.1
  const thick = new THREE.Mesh(GEOMETRY.thick, MATERIAL.paint)
  const thin = new THREE.Mesh(GEOMETRY.thin, MATERIAL.paint)
  thick.position.x = thin.position.x = face - 0.2
  // the head; its origin is where it touches the ship
  const head = new THREE.Group()
  const plate = new THREE.Mesh(GEOMETRY.plate, MATERIAL.trim)
  plate.position.x = -0.08
  const seat = new THREE.Mesh(seatOf(rest.grip), MATERIAL.dark)
  seat.position.x = 0.02
  head.add(plate, seat)
  const fingers = [1, -1].map((side) => {
    const pivot = new THREE.Group()
    const bar = new THREE.Mesh(GEOMETRY.bar, MATERIAL.paint)
    const tip = new THREE.Group()
    const pad = new THREE.Mesh(GEOMETRY.pad, MATERIAL.dark)
    pad.position.set(-0.17, 0, -side * 0.075)
    const light = new THREE.Mesh(GEOMETRY.light, lamp)
    light.position.set(-0.17, 0, side * 0.07)
    tip.add(pad, light)
    pivot.add(bar, tip)
    head.add(pivot)
    return { pivot, bar, tip, side }
  })
  group.add(sleeve, thick, thin, head)
  // (in the station's docking lamps, its arms throw shadows on the ship: three/spots.js)
  group.traverse((child) => { if (child.isMesh) child.castShadow = true })

  const now = { ...rest } // as it's drawn
  let target = rest
  let setAt = -Infinity
  let fresh = false
  let then = null

  function pose() {
    head.position.set(now.reach, 0, 0)
    const length = now.reach - 0.16 - (face - 0.2)
    thick.scale.x = Math.max(0.05, Math.min(length, 0.75))
    thin.scale.x = Math.max(0.05, length)
    plate.scale.z = 2 * now.grip + 0.34
    const seatGeometry = seatOf(now.grip)
    if (seat.geometry !== seatGeometry) seat.geometry = seatGeometry
    const slid = 0.12 + Math.max(0, now.deep + 0.1 - 0.12)
    for (const { pivot, bar, tip, side } of fingers) {
      pivot.position.set(0, 0, side * (now.grip + 0.07))
      bar.scale.x = slid
      tip.position.x = slid
      pivot.rotation.y = -side * 0.5 * now.open
    }
    lamp.emissiveIntensity = LAMP_DIM + (LAMP_LIT - LAMP_DIM) * now.lit
  }
  pose()

  return {
    group,
    /** The state to ease toward (bodies/index.js, setClamp); null retracts it. */
    set(state) {
      target = state ? { ...rest, ...state } : rest
      fresh = Boolean(state)
    },
    update(time) {
      if (fresh) {
        setAt = time
        fresh = false
      }
      if (time - setAt > FORGET) target = rest
      const step = then == null ? 0 : Math.min(0.1, (time - then) / 1000)
      then = time
      const k = 1 - Math.exp(-RATE * step)
      let moved = false
      for (const key of Object.keys(now)) {
        const gap = target[key] - now[key]
        if (Math.abs(gap) < 1e-4) {
          now[key] = target[key]
          continue
        }
        now[key] += gap * k
        moved = true
      }
      if (moved) pose()
      // (back against the pad with nothing asking for it: the station can put it away)
      return !moved && target === rest
    },
    dispose() {
      lamp.dispose()
    }
  }
}

/** The head's seat for a grip, shared between clamps holding the same (rounded) size. */
function seatOf(grip) {
  const radius = Math.round(Math.min(grip * 0.7, 0.3) * 50) / 50
  if (!seats.has(radius)) seats.set(radius, alongX(new THREE.CylinderGeometry(radius, 0.34, 0.14, 20)))
  return seats.get(radius)
}
