// A planet in 3D: a ball wearing the planet's own map (libs/planet-texture.js, the map its SVG face
// is painted from), turning slowly under its clouds, with a pale rim of air where it has air, and its
// rings. Its moons throw their shadows on it as they pass between it and the star
// (three/planet-shading.js). With `?maps=off` it's a plain ball in its class's colour.
import * as THREE from 'three'
import { ART, spriteScaleOf } from '@/libs/sprite-types'
import { PLANET_COLORS } from '@/libs/palette'
import { planetSphere } from '@/libs/planet-texture'
import { LEAN, ROLL, MAX_CASTERS, later, planeMatrix, shadowUniforms, shadowed, towardStar } from '../planet-shading.js'

const ball = new THREE.SphereGeometry(ART.planet, 128, 64)
const CLOUDS_HIGH = 1.012 // the clouds' ball, next to the ground's
const TURN_SECONDS = 180 // about one turn in this long, each planet a little faster or slower
const CLOUDS_DRIFT = 1.2 // the clouds go round this much faster than the ground
const AIRLESS = [1, 7] // Rocky and Ferrous worlds have no rim of air (sprites/planet.svg.vue)
const RIM = 0.55
const LAVA = 8 // a Lava world glows by itself, on its night side too
// A moon's shadow. The star's light runs along the orbital plane, so seen from above its true shadow
// would be a sliver on the planet's very edge. The stage lifts the light toward the viewer to shade
// what faces us (stage.js, "Light"); the shadow is lifted with it: it falls when the moon truly
// crosses between the planet and the star, and moves across as the moon does, but lands this far up
// the lit side, where it can be seen.
const SHADOW_LIFT = (35 * Math.PI) / 180
const SHADOW = { depth: 0.9, soft: 0.25, facing: true }
// The rings, as the SVG planet's (sprites/planet.svg.vue): a band 20 out, wider with more rings.
const RING_RADIUS = 20
const ringWidth = (rings) => Math.max(0.6, Number(rings) * 0.55)

const ringSheets = new Map()
/** A ring band's picture, from its inner edge (left) to its outer: the class's pale colour running to
 *  its middle one, soft at both edges, with a few thin gaps. Painted once for each class. */
function ringSheet(planetClass) {
  if (!ringSheets.has(planetClass)) {
    const colors = PLANET_COLORS[planetClass] ?? PLANET_COLORS[1]
    const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 4 })
    const ctx = canvas.getContext('2d')
    const band = ctx.createLinearGradient(0, 0, 128, 0)
    band.addColorStop(0, colors.light)
    band.addColorStop(1, colors.mid)
    ctx.fillStyle = band
    ctx.fillRect(0, 0, 128, 4)
    ctx.globalCompositeOperation = 'destination-in'
    const edges = ctx.createLinearGradient(0, 0, 128, 0)
    for (const [at, alpha] of [
      [0, 0],
      [0.1, 0.8],
      [0.3, 0.9],
      [0.36, 0.35],
      [0.42, 0.9],
      [0.62, 0.75],
      [0.67, 0.3],
      [0.72, 0.7],
      [0.9, 0.55],
      [1, 0]
    ])
      edges.addColorStop(at, `rgba(0,0,0,${alpha})`)
    ctx.fillStyle = edges
    ctx.fillRect(0, 0, 128, 4)
    const sheet = new THREE.CanvasTexture(canvas)
    sheet.colorSpace = THREE.SRGBColorSpace
    ringSheets.set(planetClass, sheet)
  }
  return ringSheets.get(planetClass)
}

const ringShapes = new Map()
/** A flat band in the planet's equator, its picture laid from its inner edge to its outer. One for each width. */
function ringShape(width) {
  if (!ringShapes.has(width)) {
    const inner = RING_RADIUS - width / 2
    const shape = new THREE.RingGeometry(inner, inner + width, 128, 1)
    const { position, uv } = shape.attributes
    for (let i = 0; i < position.count; i++)
      uv.setXY(i, (Math.hypot(position.getX(i), position.getY(i)) - inner) / width, 0.5)
    shape.rotateX(Math.PI / 2)
    ringShapes.set(width, shape)
  }
  return ringShapes.get(width)
}

export function createPlanet(object) {
  const group = new THREE.Group()
  const planetClass = Number(object.class)
  const colors = PLANET_COLORS[planetClass] ?? PLANET_COLORS[1]
  const id = Number(object.id ?? object.objectId ?? 0)

  // stands as its SVG art does (planet-shading.js LEAN): `axis` holds that pose against the turn the
  // stage gives the group; the ground and the clouds turn about it, the rings lie across it
  const axis = new THREE.Group()
  axis.rotation.order = 'ZXY'
  axis.rotation.x = LEAN
  group.add(axis)

  const uniforms = shadowUniforms({ ...SHADOW, rim: AIRLESS.includes(planetClass) ? 0 : RIM })
  const material = shadowed(new THREE.MeshStandardMaterial({ color: colors.mid, roughness: 1, metalness: 0 }), uniforms)
  const ground = new THREE.Mesh(ball, material)
  axis.add(ground)

  let clouds = null
  let cloudUniforms = null
  let ring = null
  let ringUniforms = null
  let textures = []
  let gone = false

  if (Number(object.rings) > 0) {
    // (its own light, as the SVG rings: the stage's light would leave a band this thin dark edge-on)
    ringUniforms = shadowUniforms({ soft: 0.03 })
    ring = new THREE.Mesh(
      ringShape(ringWidth(object.rings)),
      shadowed(
        new THREE.MeshBasicMaterial({
          map: ringSheet(planetClass),
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false
        }),
        ringUniforms,
        false
      )
    )
    ring.renderOrder = 2 // after the clouds, which it passes in front of
    axis.add(ring)
  }

  // the map takes a while to paint: a plain ball in the class's colour until it has
  later(() => {
    if (gone) return
    const sphere = planetSphere(id, planetClass, object.size)
    if (!sphere) return
    const map = new THREE.CanvasTexture(sphere.map)
    map.colorSpace = THREE.SRGBColorSpace
    map.wrapS = THREE.RepeatWrapping
    map.anisotropy = 8
    textures.push(map)
    material.map = map
    material.color.set(0xffffff)
    if (planetClass === LAVA) {
      material.emissiveMap = map
      material.emissive.set(0xffffff)
      material.emissiveIntensity = 0.45
    }
    material.needsUpdate = true
    if (sphere.clouds) {
      const sheet = new THREE.CanvasTexture(sphere.clouds)
      sheet.colorSpace = THREE.SRGBColorSpace
      sheet.wrapS = THREE.RepeatWrapping
      textures.push(sheet)
      cloudUniforms = shadowUniforms({ ...SHADOW, rim: RIM })
      clouds = new THREE.Mesh(
        ball,
        shadowed(
          new THREE.MeshStandardMaterial({ map: sheet, transparent: true, roughness: 1, metalness: 0 }),
          cloudUniforms
        )
      )
      clouds.scale.setScalar(CLOUDS_HIGH)
      clouds.renderOrder = 1
      axis.add(clouds)
    }
  })

  const start = ((id * 37) % 100) / 100
  const period = TURN_SECONDS * 1000 * (0.75 + ((id * 53) % 100) / 200)
  const casters = uniforms.uCasters.value

  return {
    group,
    update({ sprite, sprites, objects, gameTime, scale }) {
      axis.rotation.z = ROLL - group.rotation.z
      ground.rotation.y = ((gameTime / period + start) % 1) * Math.PI * 2
      planeMatrix(uniforms.uPlane.value, group, axis, ground)
      towardStar(uniforms.uSun.value, sprite.position)

      // its moons, as the balls that shade it: each from the planet's middle, lifted (SHADOW_LIFT)
      const radius = ART.planet * scale
      let count = 0
      for (const moon of Object.values(sprites)) {
        if (moon.type !== 'moon' || moon.orbiting !== sprite.key || count === MAX_CASTERS) continue
        const size = ART.moon * spriteScaleOf(moon.object, objects)
        // (not while the planet is drawn bigger than it is, with its moons folded inside it)
        if (moon.object.orbit.radius < radius + size) continue
        casters[count++].set(
          moon.position.x - sprite.position.x,
          -(moon.position.y - sprite.position.y),
          radius * Math.sin(SHADOW_LIFT),
          size
        )
      }
      uniforms.uCount.value = count

      if (clouds) {
        clouds.rotation.y = (((gameTime * CLOUDS_DRIFT) / period + start) % 1) * Math.PI * 2
        planeMatrix(cloudUniforms.uPlane.value, group, axis, clouds)
        cloudUniforms.uSun.value.copy(uniforms.uSun.value)
        cloudUniforms.uCasters.value.forEach((caster, i) => caster.copy(casters[i]))
        cloudUniforms.uCount.value = count
      }
      if (ring) {
        // the planet's own shadow across its rings, behind it from the star
        planeMatrix(ringUniforms.uPlane.value, group, axis)
        ringUniforms.uSun.value.copy(uniforms.uSun.value)
        ringUniforms.uCasters.value[0].set(0, 0, 0, radius)
        ringUniforms.uCount.value = 1
      }
    },
    dispose() {
      gone = true
      textures.forEach((texture) => texture.dispose())
      material.dispose()
      clouds?.material.dispose()
      ring?.material.dispose()
    }
  }
}
