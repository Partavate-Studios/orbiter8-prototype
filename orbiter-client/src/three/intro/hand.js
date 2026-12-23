// Your hand, seen only while it holds something: the vape, or your ID card at the hallway reader.
//
// It's a right hand built from soft capsules (a palm, four fingers of three joints, a thumb of two), drawn
// in ink: a near-black silhouette with a light lavender edge, like the title's crew (Koda chose it,
// 2026-12-23, over the solid lavender and a see-through yellow outline, which `look` still draws). The joints
// really curl, so it grips what it holds instead of hiding a fist behind it. Its own axes: the fingers
// point along +y, the thumb is on +x, the palm faces +z. It hangs from the camera, low and to the right.
import * as THREE from 'three'
import { ease, lerp, span, std, textureOf } from './kit.js'
import { cardFace, puff } from './screens.js'

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const Y = v(0, 1, 0)

/** Finger lengths and places across the knuckles, index to little finger. */
const FINGERS = [
  { x: 0.03, y: 0.094, length: 0.082, r: 0.0098 },
  { x: 0.0095, y: 0.098, length: 0.09, r: 0.01 },
  { x: -0.011, y: 0.095, length: 0.083, r: 0.0096 },
  { x: -0.031, y: 0.087, length: 0.066, r: 0.0086 }
]
/** How it holds each thing: each finger's three curls, the thumb's aim and curl, and where the arm is. */
const GRIPS = {
  vape: {
    curls: [
      [1.3, 1.5, 0.9],
      [1.35, 1.5, 0.9],
      [1.4, 1.5, 0.9],
      [1.45, 1.5, 0.9]
    ],
    thumb: { aim: v(0.12, 0.74, 0.66), curl: 0.55 },
    wrist: v(0.25, -0.3, -0.47),
    across: v(-0.3, 0.85, 0.35),
    along: v(-0.25, 0.35, -0.9)
  },
  card: {
    curls: [
      [0.85, 1.2, 0.6],
      [1.2, 1.45, 0.8],
      [1.3, 1.5, 0.9],
      [1.4, 1.5, 0.9]
    ],
    thumb: { aim: v(0.14, 0.93, 0.34), curl: 0.2 },
    wrist: v(0.2, -0.25, -0.44),
    across: v(0.25, 0.9, 0.3),
    along: v(-0.32, 0.3, -0.9)
  }
}
/** The vape's mouthpiece, in the hand's axes; and where your mouth is, from the camera. */
const MOUTHPIECE = v(0.092, 0.084, 0.024)
const MOUTH = v(0.0, -0.068, -0.1)
const AT_MOUTH = { across: v(-0.72, 0.5, 0.48), along: v(-0.42, 0.25, -0.87) }
const HIT = { raise: 1.0, hold: 1.25, lower: 1.5 }

function basis(across, along, out = new THREE.Quaternion()) {
  const x = across.clone().normalize()
  const y = along.clone().addScaledVector(x, -along.dot(x)).normalize()
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, v().crossVectors(x, y)))
}

/**
 * Other looks for the hand, to compare (Koda: the shape is good, the rendering isn't; an outline?):
 * `ink` a dark silhouette with a light edge, like the title's crew; `outline` only its edge, see-through.
 * Each draws the hand's depth first, so only the nearest edge of each part shows, not the ones behind it.
 */
const LOOKS = {
  ink: { fill: '#14111f', sleeve: '#0c0a14', alpha: 1, edge: '#d4c8ff', from: 0.5, to: 0.78 },
  outline: { fill: '#1a1530', sleeve: '#1a1530', alpha: 0.18, edge: '#e8f08a', from: 0.55, to: 0.8 }
}
function lineMaterial(fill, look) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthFunc: THREE.LessEqualDepth,
    uniforms: {
      fill: { value: new THREE.Color(fill) },
      edge: { value: new THREE.Color(look.edge) },
      alpha: { value: look.alpha },
      band: { value: new THREE.Vector2(look.from, look.to) }
    },
    vertexShader: `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 at = modelViewMatrix * vec4(position, 1.0);
        vN = normalMatrix * normal;
        vV = -at.xyz;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform vec3 fill;
      uniform vec3 edge;
      uniform float alpha;
      uniform vec2 band;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float side = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float e = smoothstep(band.x, band.y, side);
        gl_FragColor = vec4(mix(fill, edge, e), mix(alpha, 1.0, e));
      }`
  })
}
const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true })

/** @param {{ look?: 'ink' | 'outline' | 'solid' }} [options]  ink unless asked */
export function buildHand({ look = 'ink' } = {}) {
  const rig = new THREE.Group()
  const arm = new THREE.Group()
  rig.add(arm)
  rig.visible = false
  const lined = LOOKS[look] ?? null

  const skin = lined ? lineMaterial(lined.fill, lined) : std('#6f6696', { roughness: 0.72 })
  if (!lined) skin.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(0.8, 0.95, 0.1) * 0.22 * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);`
    )
  }
  const sleeve = lined ? lineMaterial(lined.sleeve, lined) : std('#2b2442', { roughness: 0.95 })
  const cuff = lined ? sleeve : std('#3a3155', { roughness: 0.9 })
  const part = (geometry, material, parent, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = false
    parent.add(mesh)
    if (lined && (material === skin || material === sleeve)) {
      // the depth first (drawn with the see-through things, after the room, so it hides nothing of it)
      const depth = new THREE.Mesh(geometry, depthOnly)
      depth.renderOrder = 20
      mesh.renderOrder = 21
      mesh.add(depth)
    }
    return mesh
  }
  // the forearm in its sleeve, a cuff, the palm
  part(new THREE.CapsuleGeometry(0.041, 0.44, 6, 18), sleeve, arm, 0, -0.3, -0.004).scale.set(1, 1, 0.82)
  part(
    new THREE.CylinderGeometry(0.039, 0.044, 0.035, 18),
    cuff,
    arm,
    0,
    -0.045,
    -0.004
  ).scale.set(1, 1, 0.8)
  part(new THREE.CapsuleGeometry(0.027, 0.03, 6, 14), skin, arm, 0, -0.012, 0).scale.set(1.05, 1, 0.72)
  part(new THREE.SphereGeometry(0.05, 24, 16), skin, arm, 0, 0.048, 0).scale.set(0.92, 1.08, 0.38)
  part(new THREE.SphereGeometry(0.024, 16, 10), skin, arm, 0.026, 0.022, 0.012).scale.set(1, 1.3, 0.8) // the thumb's heel

  // the fingers: each joint a group, so curling the first carries the rest
  const fingers = FINGERS.map(({ x, y, length, r }) => {
    const joints = []
    let parent = arm
    let at = v(x, y, 0)
    for (const share of [0.44, 0.31, 0.25]) {
      const joint = new THREE.Group()
      joint.position.copy(at)
      parent.add(joint)
      const bone = length * share
      part(new THREE.CapsuleGeometry(r, bone, 4, 10), skin, joint, 0, bone / 2, 0)
      joints.push(joint)
      parent = joint
      at = v(0, bone, 0)
    }
    return joints
  })
  const thumb = new THREE.Group()
  thumb.position.set(0.04, 0.026, 0.014)
  arm.add(thumb)
  part(new THREE.CapsuleGeometry(0.0118, 0.04, 4, 10), skin, thumb, 0, 0.02, 0)
  const thumbTip = new THREE.Group()
  thumbTip.position.set(0, 0.04, 0)
  thumb.add(thumbTip)
  part(new THREE.CapsuleGeometry(0.0108, 0.03, 4, 10), skin, thumbTip, 0, 0.015, 0)

  // the vape: a metal stick through the fist, mouthpiece on the thumb's side, a light in its other end
  const vape = new THREE.Group()
  vape.position.set(0.022, 0.084, 0.024)
  arm.add(vape)
  const metal = std('#b9b0e0', { roughness: 0.4, metalness: 0.35 })
  const stick = part(new THREE.CapsuleGeometry(0.0105, 0.11, 4, 14), metal, vape)
  stick.rotation.z = Math.PI / 2
  // what a click on the vape in your hand hits: a generous invisible box round it
  const vapeHit = part(new THREE.BoxGeometry(0.2, 0.09, 0.09), new THREE.MeshBasicMaterial({ visible: false }), vape)
  vapeHit.castShadow = false
  part(
    new THREE.CylinderGeometry(0.0062, 0.009, 0.022, 12),
    std('#1a1626', { roughness: 0.4 }),
    vape,
    0.074,
    0,
    0
  ).rotation.z = -Math.PI / 2
  const ember = new THREE.MeshBasicMaterial({ color: '#e6dcf5' })
  part(new THREE.CylinderGeometry(0.0109, 0.0109, 0.004, 14), ember, vape, 0.05, 0, 0).rotation.z = Math.PI / 2
  part(new THREE.SphereGeometry(0.0075, 10, 8), ember, vape, -0.064, 0, 0)

  // the card: pinched between the thumb and the side of the first finger, its face up
  const card = new THREE.Group()
  card.position.set(0.046, 0.128, 0.036)
  arm.add(card)
  const paperSide = std('#bdb5d4', { roughness: 0.6 })
  const face = std('#ffffff', {
    roughness: 0.5,
    map: textureOf(cardFace()),
    emissive: '#ffffff',
    emissiveMap: null,
    emissiveIntensity: 0
  })
  const cardMesh = part(
    new THREE.BoxGeometry(0.0016, 0.0856, 0.054),
    [face, paperSide, paperSide, paperSide, paperSide, paperSide],
    card
  )
  // (the face is drawn landscape; turn it so its top is toward the thumb's side of the card)
  const uv = cardMesh.geometry.attributes.uv
  for (const [i, u, w] of [
    [0, 0, 1],
    [1, 0, 0],
    [2, 1, 1],
    [3, 1, 0]
  ])
    uv.setXY(i, u, w)

  // the exhale: soft puffs let go into the room
  const vaporTexture = textureOf(puff())
  const vapor = new THREE.Group()
  const puffs = Array.from({ length: 36 }, () => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: vaporTexture, transparent: true, opacity: 0, depthWrite: false })
    )
    sprite.visible = false
    vapor.add(sprite)
    return { sprite, life: 0, age: 0, velocity: v(), size: 0.1 }
  })
  let puffNext = 0

  const state = { holding: null, wanted: null, shown: 0, hit: null, bob: 0 }
  const hidden = v(0.12, -0.42, 0.1)
  const place = { position: v(), quaternion: new THREE.Quaternion() }
  const mouthTurn = basis(AT_MOUTH.across, AT_MOUTH.along)
  const mouthWrist = MOUTH.clone().sub(MOUTHPIECE.clone().applyQuaternion(mouthTurn))

  function grip(name) {
    const { curls, thumb: t } = GRIPS[name]
    fingers.forEach((joints, f) => joints.forEach((joint, j) => (joint.rotation.x = curls[f][j])))
    thumb.quaternion.setFromUnitVectors(Y, t.aim.clone().normalize())
    thumbTip.rotation.x = t.curl
    vape.visible = name === 'vape'
    card.visible = name === 'card'
  }

  return {
    rig,
    vapor,
    /** The vape in your hand as a usable thing (the scene registers it as 'vape'). */
    vapeThing: { key: 'vape', outline: [stick], hit: [vapeHit] },
    /** What it should hold: null, 'card' or 'vape'. It lowers out of sight to change. */
    hold(what) {
      state.wanted = what ?? null
    },
    holding: () => state.holding,
    /** The vape to the mouth, then the exhale as the arm comes down. Resolves when the arm is back. */
    hit() {
      if (state.hit) return state.hit.promise
      let done
      const promise = new Promise((resolve) => (done = resolve))
      state.hit = { t: 0, promise, done, breathed: 0 }
      return promise
    },
    /**
     * @param {number} dt seconds
     * @param {{ camera: THREE.Camera, reduced: boolean, light: THREE.Color }} view
     */
    update(dt, { camera, reduced, light }) {
      // lower, change what's held, raise
      const change = state.wanted !== state.holding
      const target = change || !state.holding ? 0 : 1
      state.shown +=
        Math.sign(target - state.shown) *
        Math.min(Math.abs(target - state.shown), dt / (reduced ? 0.01 : target ? 0.6 : 0.4))
      if (change && state.shown === 0) {
        state.holding = state.wanted
        if (state.holding) grip(state.holding)
      }
      rig.visible = state.shown > 0 && !!state.holding
      if (rig.visible) {
        const g = GRIPS[state.holding]
        place.position.copy(g.wrist)
        basis(g.across, g.along, place.quaternion)
        let lift = 0
        const hit = state.hit
        if (hit && state.holding === 'vape') {
          hit.t += dt
          const { raise, hold, lower } = HIT
          lift = hit.t < raise + hold ? ease(hit.t / raise) : 1 - ease((hit.t - raise - hold) / lower)
          // the light in its end comes up as you draw
          ember.color.setScalar(
            1 + 3 * span(hit.t, raise * 0.8, raise + 0.3) * (1 - span(hit.t, raise + hold - 0.1, raise + hold + 0.2))
          )
          // breathe out as the arm comes down
          const out = hit.t - raise - hold - 0.15
          if (out > 0 && out < 1.5) {
            hit.breathed += dt
            while (hit.breathed > 0.045) {
              hit.breathed -= 0.045
              const one = puffs[puffNext++ % puffs.length]
              const strength = 1 - out / 1.5
              one.sprite.position
                .copy(MOUTH)
                .add(v(0, -0.01, -0.07))
                .applyMatrix4(camera.matrixWorld)
              one.velocity
                .set((Math.random() - 0.5) * 0.1, 0.02 + Math.random() * 0.06, -(0.25 + 0.45 * strength))
                .transformDirection(camera.matrixWorld)
                .multiplyScalar(0.3 + 0.5 * strength)
              one.age = 0
              one.life = 2.4 + Math.random() * 1.4
              one.size = 0.05 + Math.random() * 0.04
              one.sprite.material.rotation = Math.random() * 6
              one.sprite.visible = true
            }
          }
          if (hit.t > raise + hold + lower) {
            state.hit = null
            ember.color.setScalar(1)
            hit.done()
          }
        }
        if (lift > 0) {
          place.position.lerp(mouthWrist, lift)
          place.quaternion.slerp(mouthTurn, lift)
        }
        state.bob += dt
        const up = ease(state.shown)
        arm.position.copy(place.position).lerp(hidden.clone().add(place.position), 1 - up)
        if (!reduced) arm.position.y += Math.sin(state.bob * 1.1) * 0.0035 * (1 - lift)
        arm.quaternion.copy(place.quaternion)
        arm.rotateX(lerp(0.35, 0, up))
      } else if (state.hit && state.holding !== 'vape' && state.wanted !== 'vape') {
        // (nothing to draw on: don't leave the story waiting)
        state.hit.done()
        state.hit = null
      }
      // the vapor drifts, spreads and thins
      for (const one of puffs) {
        if (!one.sprite.visible) continue
        one.age += dt
        const k = one.age / one.life
        if (k >= 1) {
          one.sprite.visible = false
          continue
        }
        one.sprite.position.addScaledVector(one.velocity, dt)
        one.velocity.multiplyScalar(1 - Math.min(1, dt * 1.4))
        one.velocity.y += dt * 0.012
        one.sprite.scale.setScalar(one.size + k * 0.55)
        one.sprite.material.opacity = 0.2 * Math.min(1, k * 8) * (1 - k) * (1 - k)
        one.sprite.material.color.copy(light)
      }
    }
  }
}
