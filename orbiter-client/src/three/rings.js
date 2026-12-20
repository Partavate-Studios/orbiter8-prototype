// Orbit rings and trails in the 3D layer (Koda, 2026-12-20: "move them to the 3d rendering so
// everything on that layer is rendering that way"). The same rules as the SVG map's
// (components/star-map/guides-canvas.vue for what circles the star, sprites/orbit-ring.svg.vue for what
// circles a planet): an ordinary orbit shows only the stretch its body has just covered, fading out
// behind it; the selected or hovered one shows its whole ring, dotted, bright and thicker; a planet's
// is solid, in its class colour. Tiny rings fade out.
//
// Each is a strip of triangles bent round its circle in the vertex shader, so one geometry serves
// every ring and a turning trail costs two numbers a frame, not a redraw. They lie far behind the
// bodies, which hide them where they cross.
import * as THREE from 'three'
import { ORBIT_TRAILS, TRAIL_DEGREES, TRAIL_BRIGHTER, RING_COLOR, RING_FAINT, ringOpacity, ringWidth } from '@/libs/sprite-types'
import { PLANET_COLORS } from '@/libs/palette'

const STEPS = 720 // round a whole ring: half a degree each
const BEHIND = 60000 // pixels behind the map (the stage draws 200,000 each way)
// Dotted rings: 0.5 on, 1 off (world units); under this many pixels a period the dots blur, so solid and dimmer.
const DOT_ON = 0.5
const DOT_OFF = 1
const MIN_DOT_PERIOD_PX = 3
const TRAIL = (TRAIL_DEGREES * Math.PI) / 180

const geometry = (() => {
  const along = new Float32Array((STEPS + 1) * 4)
  const index = []
  for (let i = 0; i <= STEPS; i++) {
    along.set([i / STEPS, -1, i / STEPS, 1], i * 4)
    if (i < STEPS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  const strip = new THREE.BufferGeometry()
  strip.setAttribute('along', new THREE.BufferAttribute(along, 2))
  // (three wants a position; the shader places every corner itself)
  strip.setAttribute('position', new THREE.BufferAttribute(new Float32Array((STEPS + 1) * 6), 3))
  strip.setIndex(index)
  return strip
})()

const vertexShader = `
  attribute vec2 along; // how far round (0 to 1), and which edge (-1 inner, 1 outer)
  uniform float radius; // world units
  uniform float from;   // radians, where it starts
  uniform float sweep;  // radians, how far round it goes (signed)
  uniform float half_;  // half its width, world units, with room for a soft edge
  varying vec2 vAlong;
  void main() {
    vAlong = along;
    float angle = from + sweep * along.x;
    float r = radius + along.y * half_;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(cos(angle) * r, sin(angle) * r, 0.0, 1.0);
  }`
const fragmentShader = `
  uniform vec3 color;
  uniform float opacity;
  uniform float fade;    // 1: fades out along its length (a trail)
  uniform float halfPx;  // half its width in pixels, with the soft edge
  uniform float dots;    // dot periods round the whole sweep, or 0 for a solid line
  varying vec2 vAlong;
  void main() {
    float edge = clamp(halfPx * (1.0 - abs(vAlong.y)), 0.0, 1.0);
    float dot_ = dots > 0.0 ? step(fract(vAlong.x * dots), ${(DOT_ON / (DOT_ON + DOT_OFF)).toFixed(4)}) : 1.0;
    float alpha = opacity * edge * dot_ * (1.0 - fade * vAlong.x);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(color, alpha);
  }`

function createRing() {
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      radius: { value: 1 }, from: { value: 0 }, sweep: { value: Math.PI * 2 }, half_: { value: 1 },
      color: { value: new THREE.Color() }, opacity: { value: 1 }, fade: { value: 0 }, halfPx: { value: 1 }, dots: { value: 0 }
    }
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false // (its corners are placed in the shader)
  mesh.renderOrder = -10 // before the bodies' own see-through parts
  return mesh
}

/** @param {THREE.Group} world  the stage's world group */
export function createRings(world) {
  const pool = []
  let used = 0

  function ring() {
    let mesh = pool[used]
    if (!mesh) world.add((mesh = pool[used] = createRing()))
    used++
    mesh.visible = true
    return mesh
  }

  return {
    /**
     * Places this frame's rings.
     * @param {object} frame  the stage's (three/stage.js draw), with `hovered`
     * @param {number} pixels  per world unit, for the live camera
     */
    update({ sprites, objects, selected, hovered, plain }, pixels) {
      used = 0
      for (const key in objects) {
        const object = objects[key]
        const radius = Number(object.orbit?.radius)
        if (!radius || object.type === 'asteroid' || object.type === 'section') continue
        const parent = object.orbiting === 'star' ? null : sprites[object.orbiting]
        if (object.orbiting !== 'star' && parent?.type !== 'planet') continue
        // (`plain`: the HUD is put away, and the whole dotted rings with it; every orbit keeps its trail)
        const emphasized = !plain && (key === selected || key === hovered)
        let opacity = ringOpacity(radius * pixels) * (emphasized ? 1 : RING_FAINT)
        if (opacity === 0) continue

        // where the body is on its orbit, for a trail (none while it's off it: a ship at a station's pad)
        let from = 0
        let sweep = Math.PI * 2
        const trail = ORBIT_TRAILS && !emphasized
        if (trail) {
          const telemetry = sprites[key]?.telemetry
          const x = telemetry?.translatex ?? 0
          const y = telemetry?.translatey ?? 0
          if ((!x && !y) || Math.abs(Math.hypot(x, y) - radius) > radius * 0.02) continue
          from = Math.atan2(-y, x)
          // (a positive speed turns toward larger angles on the map, whose y runs down: smaller ones here)
          sweep = Number(object.orbit.speed ?? 1) >= 0 ? TRAIL : -TRAIL
        }

        let color
        let dots = 0
        if (object.type === 'planet') {
          color = (PLANET_COLORS[object.class] ?? PLANET_COLORS[1]).light
          opacity = emphasized ? 0.6 : opacity * 0.55
        } else {
          color = emphasized ? RING_COLOR.bright : RING_COLOR.faint
          if (!trail) {
            if ((DOT_ON + DOT_OFF) * pixels >= MIN_DOT_PERIOD_PX) dots = Math.round((radius * Math.PI * 2) / (DOT_ON + DOT_OFF))
            else opacity *= DOT_ON / (DOT_ON + DOT_OFF)
          }
        }
        if (trail) opacity = Math.min(1, opacity * TRAIL_BRIGHTER)

        const mesh = ring()
        const halfPx = (ringWidth(emphasized, pixels) * pixels) / 2 + 0.5
        const uniforms = mesh.material.uniforms
        uniforms.radius.value = radius
        uniforms.from.value = from
        uniforms.sweep.value = sweep
        uniforms.half_.value = halfPx / pixels
        uniforms.halfPx.value = halfPx
        uniforms.color.value.set(color)
        uniforms.opacity.value = opacity
        uniforms.fade.value = trail ? 1 : 0
        uniforms.dots.value = dots
        mesh.position.set(parent ? parent.position.x : 0, parent ? -parent.position.y : 0, -BEHIND / pixels)
      }
      for (let i = used; i < pool.length; i++) pool[i].visible = false
    },
    dispose() {
      for (const mesh of pool) { world.remove(mesh); mesh.material.dispose() }
      pool.length = 0
    }
  }
}
