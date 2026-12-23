// What's outside the unit: our own tower's face with everyone else's balcony on it, the street as a
// canyon between towers, the boards across it (each corporation's advert and its "we need pilots" one,
// and the rest of what's sold here), the signs on our own wall that light the room and never settle,
// the drizzle, and the traffic far below. Metres, y up; the outside is x < 0, the street runs along z.
import * as THREE from 'three'
import { builders, glow, makeCanvas, std, stream, textureOf } from './kit.js'
import { bladeSign, windowsTile, wordBoard } from './screens.js'
import { BALCONY, HALL, ROOM } from './room.js'
import { FLYER_PAINTS, flyerParts } from './flyer.js'

const GROUND = -70
const FOG = { color: '#171236', density: 0.0135 }
/** The signs' lamps: colour and seconds, round and round. The black gaps are the tubes failing to catch. */
const NEON = [
  ['#ff3b6b', 2.3],
  ['#000000', 0.12],
  ['#ff3b6b', 0.25],
  ['#000000', 0.1],
  ['#35e0ff', 1.9],
  ['#ffa63d', 2.6],
  ['#000000', 0.08],
  ['#9d5cff', 1.4],
  ['#35e0ff', 0.3],
  ['#52ff9a', 2.0]
]
const NEON_ALL = NEON.reduce((sum, [, seconds]) => sum + seconds, 0)
const NEON_CALM = NEON.filter(([color]) => color !== '#000000').filter((_, i) => i !== 1 && i !== 5)

const TOWER_SHADER = {
  vertex: /* glsl */ `
    attribute float aSeed;
    varying vec3 vWorld;
    varying vec3 vFace;
    varying float vSeed;
    varying float vDepth;
    void main() {
      vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vWorld = world.xyz;
      vFace = normal;
      vSeed = aSeed;
      vec4 view = viewMatrix * world;
      vDepth = -view.z;
      gl_Position = projectionMatrix * view;
    }`,
  fragment: /* glsl */ `
    uniform sampler2D windows;
    uniform vec3 fogColor;
    uniform float fogDensity;
    varying vec3 vWorld;
    varying vec3 vFace;
    varying float vSeed;
    varying float vDepth;
    void main() {
      // windows keep their size whatever the tower's: one tile is 8 m by 9.6 m, eight each way
      vec2 uv = (abs(vFace.x) > 0.5 ? vWorld.zy : vWorld.xy) / vec2(8.0, 9.6) + vec2(vSeed * 7.13, vSeed * 3.71);
      vec3 lit = texture2D(windows, uv).rgb * (1.0 - step(0.5, abs(vFace.y)));
      // the street's glow climbs the lower floors
      float low = smoothstep(30.0, -70.0, vWorld.y);
      vec3 color = vec3(0.007, 0.006, 0.015) * (1.0 + low * 6.0) + lit * (0.2 + 0.26 * fract(vSeed * 5.3));
      float fog = 1.0 - exp(-fogDensity * fogDensity * vDepth * vDepth);
      vec3 haze = mix(fogColor * 1.5, fogColor * 0.4, smoothstep(-70.0, 90.0, vWorld.y));
      gl_FragColor = vec4(mix(color, haze, fog), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
}

const SKY_SHADER = {
  vertex: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = position;
      gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
    }`,
  fragment: /* glsl */ `
    uniform vec3 fogColor;
    varying vec3 vDir;
    void main() {
      float up = normalize(vDir).y;
      // light from the streets below, a lid of cloud above: no stars, ever
      vec3 color = mix(fogColor * 1.5, fogColor * 0.4, smoothstep(-0.5, 0.35, up));
      color = mix(color, fogColor * 0.22, smoothstep(0.3, 0.95, up));
      gl_FragColor = vec4(color, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
}

const RAIN_SHADER = {
  vertex: /* glsl */ `
    uniform float time;
    attribute float aSeed;
    attribute float aTail;
    varying float vAlpha;
    void main() {
      vec3 p = position;
      float speed = 15.0 + aSeed * 7.0;
      p.y = mod(p.y - time * speed, 70.0) - 35.0 + aTail * (0.5 + aSeed * 0.5);
      p.x += aTail * 0.05;
      vec4 view = viewMatrix * vec4(p, 1.0);
      vAlpha = (0.24 + 0.26 * aSeed) * smoothstep(60.0, 8.0, -view.z);
      gl_Position = projectionMatrix * view;
    }`,
  fragment: /* glsl */ `
    uniform vec3 tint;
    varying float vAlpha;
    void main() {
      gl_FragColor = vec4(tint, vAlpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
}

const TRAFFIC_SHADER = {
  vertex: /* glsl */ `
    uniform float time;
    uniform float scale;
    attribute vec3 aLane; // speed, length of the lane, 1 along z or 0 along x
    varying vec3 vColor;
    void main() {
      vec3 p = position;
      float along = mod((aLane.z > 0.5 ? p.z : p.x) + time * aLane.x + aLane.y * 0.5, aLane.y) - aLane.y * 0.5;
      if (aLane.z > 0.5) p.z = along; else p.x = along;
      vColor = aLane.x > 0.0 ? vec3(1.0, 0.92, 0.75) : vec3(1.0, 0.2, 0.16);
      vec4 view = viewMatrix * vec4(p, 1.0);
      gl_PointSize = clamp(scale * 46.0 / -view.z, 1.0, 5.0);
      gl_Position = projectionMatrix * view;
    }`,
  fragment: /* glsl */ `
    varying vec3 vColor;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      gl_FragColor = vec4(vColor * 1.4, 1.0 - d * 1.6);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
}

/**
 * Builds the city into a group.
 * @param {{ corps: object[], ads: Record<number, { brand: HTMLCanvasElement, pilots: HTMLCanvasElement }> }} art
 */
export function buildCity({ corps, ads }) {
  const root = new THREE.Group()
  const { add, block } = builders(root)
  const rnd = stream(72216)
  const fogColor = new THREE.Color(FOG.color)
  const off = { cast: false, receive: false }

  // ---- the sky: a lid ----
  const sky = add(
    new THREE.SphereGeometry(650, 24, 16),
    new THREE.ShaderMaterial({
      vertexShader: SKY_SHADER.vertex,
      fragmentShader: SKY_SHADER.fragment,
      uniforms: { fogColor: { value: fogColor } },
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    }),
    0,
    0,
    0,
    off
  )
  sky.renderOrder = -10
  sky.frustumCulled = false

  // ---- our own tower: its face round the unit, and its mass behind ----
  const ours = std('#141022')
  const { D, H } = ROOM
  block(-0.1, GROUND, -16, 24, -0.2 - GROUND, 38, ours, off)
  block(-0.1, H + 0.08, -16, 24, 190, 38, ours, off)
  block(-0.1, -0.2, -16, 24, H + 0.28, 15.9, ours, off)
  block(-0.1, -0.2, HALL.z1 + 0.1, 24, H + 0.28, 22 - HALL.z1 - 0.1, ours, off)
  block(-0.1, -0.2, D + 0.1, HALL.x0, H + 0.28, HALL.z1 - D, ours, off)
  block(-0.1, -0.2, -0.1, 0.1, 0.2, D + 0.2, ours, off)
  // everyone else's balcony, above, below and along: a slab, a rail, and sometimes a light on
  const rows = [],
    lit = []
  for (let r = -20; r <= 26; r++)
    for (let c = -4; c <= 4; c++) {
      if (r === 0 && c === 0) continue
      rows.push([r * 3.2, c * 4.4])
      if (rnd() < 0.3) lit.push([r * 3.2, c * 4.4, rnd()])
    }
  const place = new THREE.Object3D()
  const depth = -0.1 - BALCONY.x0,
    length = BALCONY.z1 - BALCONY.z0
  const slabs = new THREE.InstancedMesh(new THREE.BoxGeometry(depth, 0.2, length), std('#1a1628'), rows.length)
  const rails = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.05, 1.05, length),
    std('#2a2540', { roughness: 0.5 }),
    rows.length
  )
  rows.forEach(([dy, dz], i) => {
    place.position.set(BALCONY.x0 + depth / 2, dy - 0.1, BALCONY.z0 + length / 2 + dz)
    place.updateMatrix()
    slabs.setMatrixAt(i, place.matrix)
    place.position.set(BALCONY.x0, dy + 0.52, BALCONY.z0 + length / 2 + dz)
    place.updateMatrix()
    rails.setMatrixAt(i, place.matrix)
  })
  const doors = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.3, 2.2), glow('#ffffff'), lit.length)
  const shade = new THREE.Color()
  place.rotation.y = -Math.PI / 2
  lit.forEach(([dy, dz, pick], i) => {
    place.position.set(-0.11, dy + 1.1, 2.2 + dz)
    place.updateMatrix()
    doors.setMatrixAt(i, place.matrix)
    doors.setColorAt(
      i,
      shade.set(pick < 0.5 ? '#6b4a26' : pick < 0.8 ? '#3d3470' : '#24506a').multiplyScalar(0.5 + pick)
    )
  })
  place.rotation.y = 0
  root.add(slabs, rails, doors)

  // ---- the towers ----
  // the ones that make the street: [x0, z0, across x, along z, top]
  const NEAR = [
    [-38, -16, 14, 19, 150],
    [-40, 5.5, 16, 15.5, 120],
    [-37, -38, 13, 19.5, 95],
    [-39, 24, 15, 18, 180],
    [-8, -40, 31, 21, 130],
    [-10, 25.5, 31, 20.5, 160]
  ]
  const towers = NEAR.map(([x, z, w, d, top]) => [x + w / 2, (GROUND + top) / 2, z + d / 2, w, top - GROUND, d])
  for (let gx = -12; gx <= 10; gx++)
    for (let gz = -12; gz <= 12; gz++) {
      const x = gx * 21 + (rnd() - 0.5) * 6
      const z = gz * 21 + (rnd() - 0.5) * 6
      if (x > -50 && x < 34 && z > -52 && z < 56) continue
      const w = 9 + rnd() * 10,
        d = 9 + rnd() * 10
      const near = Math.hypot(x, z) < 90
      const h = (near ? 110 : 60) + rnd() * (near ? 170 : 220)
      towers.push([x, GROUND + h / 2, z, w, h, d])
    }
  const windows = textureOf(windowsTile(), { repeat: true })
  const towerMaterial = new THREE.ShaderMaterial({
    vertexShader: TOWER_SHADER.vertex,
    fragmentShader: TOWER_SHADER.fragment,
    uniforms: { windows: { value: windows }, fogColor: { value: fogColor }, fogDensity: { value: FOG.density } }
  })
  const box = new THREE.BoxGeometry(1, 1, 1)
  box.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(towers.map(() => rnd())), 1))
  const skyline = new THREE.InstancedMesh(box, towerMaterial, towers.length)
  towers.forEach(([x, y, z, w, h, d], i) => {
    place.position.set(x, y, z)
    place.scale.set(w, h, d)
    place.updateMatrix()
    skyline.setMatrixAt(i, place.matrix)
  })
  place.scale.set(1, 1, 1)
  skyline.frustumCulled = false
  root.add(skyline)
  // the street's floor, far down, and its glow
  add(new THREE.PlaneGeometry(900, 900), glow('#2a2060'), 0, GROUND, 0, { ...off, rx: -Math.PI / 2 })

  // ---- the boards ----
  const boards = []
  /** A lit board on a tower's face, facing along `turn` (radians round y; 0 faces +z). */
  function board(canvas, x, y, z, w, h, turn, bright = 1.35) {
    const material = glow('#ffffff', { map: textureOf(canvas) })
    const mesh = add(new THREE.PlaneGeometry(w, h), material, x, y, z, { ...off, ry: turn })
    const back = add(new THREE.BoxGeometry(w + 0.6, h + 0.6, 0.3), std('#0c0a14'), x, y, z, { ...off, ry: turn })
    back.translateZ(-0.2)
    boards.push({ material, bright, seed: rnd() * 40, rate: 0.5 + rnd() })
    return mesh
  }
  const FACE = -23.7
  const across = Math.PI / 2
  const byKey = Object.fromEntries(corps.map((corp) => [corp.key, ads[corp.id]]))
  const first = ads[corps[0]?.id]
  const art = (key) => byKey[key] ?? first
  // each corporation's "we need pilots", all three in view from the rail (and the first through the glass)
  board(art('X').pilots, FACE, -6, -3.2, 12, 7.7, across)
  board(art('Y').pilots, FACE, 2.4, 12.6, 12, 7.7, across)
  board(art('Z').pilots, FACE, 6.4, -9.8, 12, 7.7, across)
  // and each one's own advert, further off and bigger
  board(art('X').brand, FACE, 3, -28, 15, 9.6, across, 1.2)
  board(art('Y').brand, FACE, 15, 33, 15, 9.6, across, 1.2)
  board(art('Z').brand, FACE, 26, -5, 17, 10.9, across, 1.2)
  // the rest of what's for sale
  const WORDS = [
    ['NUTRI', 'PASTE', '#a45cff', FACE, -8, 14.5, 9, across],
    ['LOAN', 'NOW', '#ff9e4f', FACE, -12, -27.5, 11, across],
    ['OXY+', 'BREATHE', '#3fc8ff', FACE, -5, 33, 12, across],
    ['SYNTH', 'SLEEP', '#5f8bff', -4.2, 5.5, -18.7, 7, 0],
    ['VITA', '24/7', '#56d9d0', -4.2, 0.6, -18.7, 7, 0],
    ['ORBIT', 'BANK', '#7b4fe6', -5.2, 9, 25.2, 8.4, Math.PI],
    ['DEBT?', 'CALL 7', '#ff5f4f', -5.2, 3.6, 25.2, 8.4, Math.PI],
    ['CURFEW', '22–05', '#4f6bff', FACE, 16, 13, 12, across]
  ]
  for (const [a, b, color, x, y, z, w, turn] of WORDS) board(wordBoard(a, b, color), x, y, z, w, w / 2, turn, 0.95)

  // ---- the signs on our own wall, just out of sight from inside ----
  const signs = [
    { word: 'LOANS', z: 3.72, y: 2.9, turn: Math.PI, lead: 0 },
    { word: 'NOODLE', z: -0.62, y: -3.4, turn: 0, lead: 4.1 }
  ].map((sign) => {
    const height = sign.word.length * 1.25
    const material = new THREE.MeshBasicMaterial({
      map: textureOf(bladeSign(sign.word)),
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false
    })
    // (its letters hang between two rails off the wall, nothing behind them)
    for (const x of [-1.58, -0.2])
      block(x, sign.y - height / 2 - 0.2, sign.z - 0.03, 0.05, height + 0.4, 0.06, std('#0c0a14'), off)
    add(new THREE.PlaneGeometry(1.25, height), material, -0.87, sign.y, sign.z, { ...off, ry: sign.turn })
    return { ...sign, material, color: new THREE.Color() }
  })
  // their light, thrown in through the glass and the window
  const neon = new THREE.SpotLight('#ff3b6b', 0, 22, 0.62, 0.55, 1.6)
  neon.position.set(-3.6, 3.1, 4.7)
  neon.target.position.set(2.5, 0.5, 0.9)
  neon.castShadow = true
  neon.shadow.mapSize.set(1024, 1024)
  neon.shadow.bias = -0.0015
  neon.shadow.radius = 3
  neon.shadow.camera.near = 1
  neon.shadow.camera.far = 16
  root.add(neon, neon.target)

  // ---- the drizzle (outside the rail only) ----
  const DROPS = 2600
  const spots = new Float32Array(DROPS * 6),
    seeds = new Float32Array(DROPS * 2),
    tails = new Float32Array(DROPS * 2)
  for (let i = 0; i < DROPS; i++) {
    const x = BALCONY.x0 - 0.25 - rnd() * rnd() * 46,
      y = rnd() * 70,
      z = -32 + rnd() * 68,
      seed = rnd()
    spots.set([x, y, z, x, y, z], i * 6)
    seeds.set([seed, seed], i * 2)
    tails.set([0, 1], i * 2)
  }
  const drops = new THREE.BufferGeometry()
  drops.setAttribute('position', new THREE.BufferAttribute(spots, 3))
  drops.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
  drops.setAttribute('aTail', new THREE.BufferAttribute(tails, 1))
  const rainMaterial = new THREE.ShaderMaterial({
    vertexShader: RAIN_SHADER.vertex,
    fragmentShader: RAIN_SHADER.fragment,
    uniforms: { time: { value: 0 }, tint: { value: new THREE.Color('#a59cdc') } },
    transparent: true,
    depthWrite: false
  })
  const rain = new THREE.LineSegments(drops, rainMaterial)
  rain.frustumCulled = false
  root.add(rain)

  // ---- traffic, far below: slow beads of light ----
  const CARS = 420
  const cars = new Float32Array(CARS * 3),
    lanes = new Float32Array(CARS * 3)
  for (let i = 0; i < CARS; i++) {
    const alongStreet = rnd() < 0.6
    const way = rnd() < 0.5 ? 1 : -1
    const level = GROUND + 1 + (rnd() < 0.25 ? 18 + rnd() * 30 : 0) // (some fly, a few floors up)
    if (alongStreet) cars.set([-12 + way * 4 + (rnd() - 0.5) * 3, level, (rnd() - 0.5) * 400], i * 3)
    else cars.set([(rnd() - 0.5) * 400, level, [-45, 22.5, 52, -110][i % 4] + way * 1.5], i * 3)
    lanes.set([way * (5 + rnd() * 6), 400, alongStreet ? 1 : 0], i * 3)
  }
  const carGeometry = new THREE.BufferGeometry()
  carGeometry.setAttribute('position', new THREE.BufferAttribute(cars, 3))
  carGeometry.setAttribute('aLane', new THREE.BufferAttribute(lanes, 3))
  const trafficMaterial = new THREE.ShaderMaterial({
    vertexShader: TRAFFIC_SHADER.vertex,
    fragmentShader: TRAFFIC_SHADER.fragment,
    uniforms: { time: { value: 0 }, scale: { value: 1 } },
    transparent: true,
    depthWrite: false
  })
  const traffic = new THREE.Points(carGeometry, trafficMaterial)
  traffic.frustumCulled = false
  root.add(traffic)

  // ---- flying cars, near: one plain model (flyer.js), the paint the only difference between them ----
  // Lanes along the street (z), at about your height, some above and below; each car goes one way.
  const FLYERS = 26
  const flyers = []
  const parts = flyerParts()
  const paintwork = std('#ffffff', { roughness: 0.4, metalness: 0.35, vertexColors: true, flatShading: true })
  // (hardly any light reaches them out there: the paint shows a little by itself, more on what faces up)
  paintwork.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\n  totalEmissiveRadiance += diffuseColor.rgb * (0.16 + 0.5 * max(0.0, normal.y * 0.5 + 0.5));'
    )
  }
  const body = new THREE.InstancedMesh(parts.body, paintwork, FLYERS)
  const heads = new THREE.InstancedMesh(parts.heads, glow('#fff4e0'), FLYERS)
  const tailLights = new THREE.InstancedMesh(parts.tails, glow('#ff3050'), FLYERS)
  const under = new THREE.InstancedMesh(
    parts.under,
    glow('#58d8ff', { vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    FLYERS
  )
  const paint = new THREE.Color()
  for (let i = 0; i < FLYERS; i++) {
    const way = i % 2 ? 1 : -1
    flyers.push({
      // (over the street's canyon, x about -12, where the towers leave room)
      x: -7.5 - rnd() * 9,
      y: 1.6 + (rnd() - 0.45) * 24,
      z: (rnd() - 0.5) * 300,
      way,
      speed: 7 + rnd() * 9,
      /** where it was along the street, from the listener, a frame ago (for the pass-by) */
      before: NaN
    })
    body.setColorAt(i, paint.set(FLYER_PAINTS[(i * 5 + (i >> 1)) % FLYER_PAINTS.length]))
  }
  // (one set of matrices for all four parts: they're one car)
  heads.instanceMatrix = tailLights.instanceMatrix = under.instanceMatrix = body.instanceMatrix
  for (const mesh of [body, heads, tailLights, under]) {
    mesh.frustumCulled = false
    root.add(mesh)
  }
  const flyAt = new THREE.Matrix4()
  const turned = new THREE.Matrix4().makeRotationY(Math.PI)
  /** A car further than this to the side isn't reported. Each car is reported `AHEAD` seconds before it's
   *  level with you, so its sound can swell to its loudest as it passes; cars overlap freely (Koda). */
  const HEARD = 26
  const AHEAD = 2.4
  /** @param {{ eye?: THREE.Vector3, onFlyby?: Function }} view  a car about to pass `eye` close by is reported */
  function fly(t, reduced, { eye, onFlyby } = {}) {
    for (let i = 0; i < FLYERS; i++) {
      const f = flyers[i]
      const z = ((((f.z + f.way * f.speed * (reduced ? 0.3 : 1) * t + 150) % 300) + 300) % 300) - 150
      if (f.way > 0) flyAt.identity()
      else flyAt.copy(turned)
      body.setMatrixAt(i, flyAt.setPosition(f.x, f.y, z))
      if (!eye || !onFlyby || reduced) continue
      // seconds until it's level with you: negative coming, positive gone
      const at = (f.way * (z - eye.z)) / f.speed
      if (f.before < -AHEAD && at >= -AHEAD && f.before > -AHEAD - 1.5) {
        const dx = f.x - eye.x,
          dy = f.y - eye.y
        const distance = Math.hypot(dx, dy)
        if (distance < HEARD) onFlyby({ distance, dx, dy, way: f.way, speed: f.speed, in: -at })
      }
      f.before = at
    }
    body.instanceMatrix.needsUpdate = true
  }

  // ---- the street, far below, in a haze (Koda: fog down there, with lights) ----
  // Glows under drifting fog sheets: traffic lights at the crossings cycling red, green, amber; headlights
  // creeping along; signs and windows here and there. Sprites, so they bloom through the fog.
  const haloTexture = textureOf(
    makeCanvas(64, 64, (g) => {
      const halo = g.createRadialGradient(32, 32, 0, 32, 32, 32)
      halo.addColorStop(0, 'rgba(255,255,255,1)')
      halo.addColorStop(0.25, 'rgba(255,255,255,0.55)')
      halo.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = halo
      g.fillRect(0, 0, 64, 64)
    })
  )
  const haloMaterial = (color, opacity = 1) =>
    // (out of the scene's fog: down there the fog would wash them to its own colour; the sheets are the haze)
    new THREE.SpriteMaterial({ map: haloTexture, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
  const halo = (material, x, y, z, size) => {
    const sprite = new THREE.Sprite(material)
    sprite.position.set(x, y, z)
    sprite.scale.setScalar(size)
    root.add(sprite)
    return sprite
  }
  const STREET_X = -12
  const CROSSINGS = [-110, -45, 22.5, 52]
  const SIGNAL = ['#ff2a3c', '#3dff7a', '#ffb52a']
  const signals = []
  for (const z of CROSSINGS)
    for (const [dx, dz] of [
      [-6, -6],
      [6, 6]
    ]) {
      const material = haloMaterial(SIGNAL[0])
      signals.push({ material, phase: rnd() * 12 })
      halo(material, STREET_X + dx, GROUND + 12, z + dz, 6)
    }
  const creepers = []
  for (let i = 0; i < 18; i++) {
    const way = i % 2 ? 1 : -1
    const sprite = halo(haloMaterial(way > 0 ? '#fff1d6' : '#ff4a5a', 0.8), STREET_X + way * 2.2, GROUND + 6, 0, 4)
    creepers.push({ sprite, way, z: (rnd() - 0.5) * 300, speed: 4 + rnd() * 5 })
  }
  const STRAY = ['#b9a0ff', '#58d8ff', '#ff6ab0', '#ffd27a', '#7affc8']
  const strays = []
  for (let i = 0; i < 70; i++) {
    const material = haloMaterial(STRAY[i % STRAY.length], 0.5 + rnd() * 0.4)
    // (in the canyon between our block and the towers across, where you can see down into it)
    const x = STREET_X + (rnd() - 0.5) * 20
    halo(material, x, GROUND + 8 + rnd() * 38, (rnd() - 0.5) * 260, 2.5 + rnd() * 6)
    strays.push({ material, base: material.opacity, rate: 0.3 + rnd() * 2, seed: rnd() * 10, flicker: rnd() < 0.3 })
  }
  // fog sheets over the street, drifting
  const fogTexture = textureOf(
    makeCanvas(256, 256, (g) => {
      for (let i = 0; i < 70; i++) {
        const x = rnd() * 256
        const y = rnd() * 256
        const rr = 20 + rnd() * 60
        const puff = g.createRadialGradient(x, y, 0, x, y, rr)
        puff.addColorStop(0, 'rgba(255,255,255,0.22)')
        puff.addColorStop(1, 'rgba(255,255,255,0)')
        g.fillStyle = puff
        g.fillRect(x - rr, y - rr, rr * 2, rr * 2)
      }
    })
  )
  fogTexture.wrapS = fogTexture.wrapT = THREE.RepeatWrapping
  fogTexture.repeat.set(3, 3)
  // (in the canyon, about halfway down: as deep as you can see from the balcony)
  const fogSheets = [33, 38, 43, 48].map((up, i) => {
    const material = new THREE.MeshBasicMaterial({
      map: fogTexture.clone(),
      color: '#7a68c0',
      transparent: true,
      opacity: 0.5 - i * 0.08,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide
    })
    material.map.repeat.set(0.4 + i * 0.1, 4 + i)
    material.map.needsUpdate = true
    add(new THREE.PlaneGeometry(26, 320), material, STREET_X, GROUND + up, 0, { ...off, rx: -Math.PI / 2 })
    return material
  })
  function street(t, reduced) {
    const slow = reduced ? 0.25 : 1
    for (const one of signals) {
      // red 5 s, green 5 s, amber 2 s
      const at = (t * slow + one.phase) % 12
      one.material.color.set(SIGNAL[at < 5 ? 0 : at < 10 ? 1 : 2])
    }
    for (const one of creepers) {
      const z = ((((one.z + one.way * one.speed * slow * t + 150) % 300) + 300) % 300) - 150
      one.sprite.position.z = z
    }
    for (const one of strays) {
      const wave = 0.75 + 0.25 * Math.sin(t * one.rate + one.seed)
      const cut = one.flicker && !reduced && Math.sin(t * 9 + one.seed * 7) > 0.92 ? 0.15 : 1
      one.material.opacity = one.base * wave * cut
    }
    fogSheets.forEach((material, i) => {
      material.map.offset.x = t * 0.004 * slow * (i % 2 ? 1 : -0.7)
      material.map.offset.y = t * 0.002 * slow
    })
  }

  // ---- beacons on the tallest roofs ----
  const beaconMaterial = glow('#ff2a2a')
  for (const [x, z, , , top] of NEAR)
    add(new THREE.SphereGeometry(0.5, 8, 6), beaconMaterial, x + 3, top + 1, z + 3, off)

  const mixed = new THREE.Color()
  const next = new THREE.Color()
  /** A sign's colour now: hard changes and dropouts, or (reduced motion) slow fades between the colours. */
  function neonAt(t, reduced, out) {
    if (reduced) {
      const each = 5
      const i = Math.floor(Math.max(0, t) / each) % NEON_CALM.length
      const blend = Math.min(1, (t % each) / 1.5)
      return out.set(NEON_CALM[(i + NEON_CALM.length - 1) % NEON_CALM.length][0]).lerp(next.set(NEON_CALM[i][0]), blend)
    }
    let at = t % NEON_ALL
    for (const [color, seconds] of NEON) {
      if (at < seconds) return out.set(color)
      at -= seconds
    }
    return out.set(NEON[0][0])
  }

  return {
    root,
    fog: new THREE.FogExp2(FOG.color, FOG.density),
    background: fogColor.clone().multiplyScalar(0.5),
    neon,
    /**
     * @param {number} t seconds
     * @param {{ reduced: boolean, pixels: number, eye?: THREE.Vector3, onFlyby?: Function }} view
     *   `onFlyby({ distance, dx, dy, way, speed, in })`: a flying car will pass `eye` close by in `in` seconds
     *   (not with reduced motion)
     */
    update(t, { reduced, pixels, eye, onFlyby }) {
      rainMaterial.uniforms.time.value = t
      fly(t, reduced, { eye, onFlyby })
      street(t, reduced)
      trafficMaterial.uniforms.time.value = t
      trafficMaterial.uniforms.scale.value = pixels / 900
      mixed.setRGB(0, 0, 0)
      signs.forEach((sign, i) => {
        neonAt(t + sign.lead, reduced, sign.color)
        // (a tube's buzz: a fast, shallow waver)
        const buzz = reduced ? 1 : 0.9 + 0.1 * Math.sin(t * 47 + i * 2)
        sign.material.color.copy(sign.color).multiplyScalar(1.5 * buzz)
        mixed.r += sign.color.r * (i ? 0.3 : 0.7) * buzz
        mixed.g += sign.color.g * (i ? 0.3 : 0.7) * buzz
        mixed.b += sign.color.b * (i ? 0.3 : 0.7) * buzz
      })
      neon.color.copy(mixed)
      for (const one of boards) {
        const waver = reduced
          ? 1
          : 0.94 +
            0.06 * Math.sin(t * one.rate * 3 + one.seed) +
            (Math.sin(t * 0.7 * one.rate + one.seed) > 0.985 ? -0.3 : 0)
        one.material.color.setScalar(one.bright * waver)
      }
      beaconMaterial.color.setScalar(reduced ? 0.8 : Math.sin(t * 2.2) > 0.3 ? 1 : 0.12)
      beaconMaterial.color.g = beaconMaterial.color.b = beaconMaterial.color.r * 0.15
    }
  }
}
