// A star in 3D: the title's sun and every system's star (Koda, 2026-12-23: option 3 of
// docs/mockups/title-sun/, "we should do the same for stars in-game"). A ball whose face is more than
// one colour: deeper in the middle and pale toward the rim, soft blotches that churn over minutes, and
// a lit edge that joins it to its glow. Round it, the glow and two sheets of faint rays turning slowly
// against each other (the title's, since 2026-12-21). Colours from the star's class (palette.js
// STAR_CLASSES): its pale tint at the rim, a deeper shade of it in the middle; Sol stays pale gold.
// Black holes keep their SVG portal (star-map/sprites/portal.svg.vue).
import * as THREE from 'three'
import { STAR_CLASSES } from '@/libs/palette'

const WHITE = new THREE.Color(0xffffff)
const clamp01 = (x) => Math.min(1, Math.max(0, x))
const smooth = (x) => {
  const t = clamp01(x)
  return t * t * (3 - 2 * t)
}

/** A class's three colours: its own (the glow's), the rim's paler one and the middle's deeper one. */
export function starColors(spectral) {
  const mid = new THREE.Color(STAR_CLASSES[spectral]?.mid ?? '#fff1c4')
  const hsl = {}
  mid.getHSL(hsl)
  const deep = new THREE.Color().setHSL(hsl.h, hsl.s, Math.max(0, hsl.l - 0.14))
  return { mid, deep, pale: mid.clone().lerp(WHITE, 0.6) }
}

// 3D simplex noise (Ashima Arts / Stefan Gustavson, MIT)
const NOISE = `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`

/** The ball's face: the gradient, the churning blotches and the lit edge, in one small shader. */
function faceMaterial({ deep, pale }) {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, deep: { value: deep }, pale: { value: pale } },
    vertexShader: `
      varying vec3 vNormal; varying vec3 vView; varying vec3 vPos;
      void main() {
        vPos = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        // (the game's camera is orthographic: it looks straight down everywhere)
        vView = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader:
      NOISE +
      `
      uniform float time; uniform vec3 deep; uniform vec3 pale;
      varying vec3 vNormal; varying vec3 vView; varying vec3 vPos;
      void main() {
        float mu = clamp(dot(normalize(vNormal), normalize(vView)), 0.0, 1.0); // 1 in the middle, 0 at the rim
        vec3 col = mix(pale, deep, pow(mu, 1.4));
        // soft blotches, slowly churning: deeper where low, paler where high; less toward the rim
        vec3 p = vPos * 2.2;
        float n = snoise(p + vec3(0.0, time * 0.02, time * 0.013)) * 0.6
                + snoise(p * 2.3 - vec3(time * 0.017, 0.0, time * 0.011)) * 0.4;
        col = mix(col, deep * 0.86, smoothstep(0.0, -0.8, n) * 0.5 * mu);
        col = mix(col, mix(pale, vec3(1.0), 0.5), smoothstep(0.1, 0.9, n) * 0.35 * mu);
        // the lit edge
        col += mix(pale, vec3(1.0), 0.5) * pow(1.0 - mu, 3.0) * 0.6;
        gl_FragColor = vec4(min(col, vec3(1.0)), 1.0);
        #include <colorspace_fragment>
      }`
  })
}

// The glow and the rays' sheets: painted once, shared by every star.
let sheets = null
function paintSheets() {
  if (sheets) return sheets
  const sheet = Object.assign(document.createElement('canvas'), { width: 256, height: 256 })
  const pen = sheet.getContext('2d')
  const fade = pen.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (const [stop, alpha] of [[0, 1], [0.12, 0.85], [0.3, 0.22], [1, 0]]) fade.addColorStop(stop, `rgba(255,255,255,${alpha})`)
  pen.fillStyle = fade
  pen.fillRect(0, 0, 256, 256)
  const spokes = (lengths, turned) => {
    const SIZE = 1024
    const page = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE })
    const ink = page.getContext('2d')
    ink.translate(SIZE / 2, SIZE / 2)
    ink.globalCompositeOperation = 'lighter'
    lengths.forEach((length, n) => {
      ink.save()
      ink.rotate(((n * 180) / lengths.length + turned) * (Math.PI / 180))
      ink.scale(length, 0.03)
      const spoke = ink.createRadialGradient(0, 0, 0, 0, 0, SIZE / 2)
      // (faint, and dying away gently all the way out: bright spokes with a plain fade looked cartoony)
      for (let stop = 0; stop <= 12; stop++) spoke.addColorStop(stop / 12, `rgba(255,255,255,${(0.125 * (1 - smooth(stop / 12)) ** 2).toFixed(4)})`)
      ink.fillStyle = spoke
      ink.beginPath()
      ink.arc(0, 0, SIZE / 2, 0, Math.PI * 2)
      ink.fill()
      ink.restore()
    })
    return new THREE.CanvasTexture(page)
  }
  sheets = {
    glow: new THREE.CanvasTexture(sheet),
    rays: [spokes(Array(9).fill(1), 0), spokes(Array.from({ length: 9 }, (_, n) => 0.6 + (n % 4) * 0.12), 10)]
  }
  return sheets
}

/**
 * A star: its ball, glow and rays, in a group centred on it.
 * @param {{ spectral?: string, radius?: number, glow?: number, rays?: number }} options  the ball's radius, and
 *   the glow's and the rays' sizes across, in radii (the title's: 6 and 11)
 * @returns {{ group: THREE.Group, colors: ReturnType<typeof starColors>, turn: (seconds: number) => void, dispose: () => void }}
 */
export function makeStar({ spectral = 'G', radius = 1, glow = 6, rays = 11 } = {}) {
  const colors = starColors(spectral)
  const { glow: glowSheet, rays: raySheets } = paintSheets()
  const group = new THREE.Group()
  const face = faceMaterial(colors)
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), face)
  ball.scale.setScalar(radius)
  const flat = (texture, tint) => new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, color: tint, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }))
  const halo = flat(glowSheet, colors.mid)
  halo.scale.setScalar(radius * glow)
  const spokes = raySheets.map((sheet) => flat(sheet, colors.mid.clone().lerp(WHITE, 0.35)))
  spokes.forEach((s) => s.scale.setScalar(radius * rays))
  group.add(ball, halo, ...spokes)
  return {
    group,
    colors,
    turn(seconds) {
      spokes[0].material.rotation = seconds * 0.05
      spokes[1].material.rotation = -seconds * 0.05
      spokes[1].material.opacity = 0.75 + 0.25 * Math.sin(seconds * 0.7)
      face.uniforms.time.value = seconds
      ball.rotation.y = seconds * 0.01
    },
    dispose() {
      ball.geometry.dispose()
      face.dispose()
      halo.material.dispose()
      spokes.forEach((s) => s.material.dispose())
    }
  }
}

/** The 3D layer's body for a system's star (bodies/index.js), in the SVG star's art units (radius 130). */
export function createStar(object) {
  const star = makeStar({ spectral: object.spectral ?? 'G', radius: 130, glow: 4.4, rays: 8 })
  return {
    group: star.group,
    update(frame) {
      star.turn(frame.now / 1000)
    },
    dispose: star.dispose
  }
}
