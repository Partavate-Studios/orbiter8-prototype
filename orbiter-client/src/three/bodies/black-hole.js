// A black hole in 3D (Koda, 2026-12-23: "I bet we could do a cool one using ThreeJS"), where a system's
// star would be. One flat sheet facing the viewer, painted by one small shader: the true-black shadow,
// the thin bright photon ring round it, and the accretion disc seen nearly edge-on, turning slowly. The
// disc's far half is bent up over the top of the shadow, and a thin second image of it runs underneath:
// a point lens's equation (a point seen at p comes from p·(1 − E²/|p|²)), which costs one divide where
// tracing light round the hole would cost a loop. The side turning toward the viewer (the left) is the
// brighter one. In the game's purples and lavenders, from the SVG portal's #af6fff; never pink.
//
// Sizes are in units of E, the lens's ring: the shadow is SHADOW of it, the disc runs from INNER to
// OUTER. E is 0.92 of the body's radius, which puts the arch over the top at about that radius, so it
// takes the room a star's ball does and its disc the room of a star's glow.
import * as THREE from 'three'
import { NOISE } from './star.js'

const LENS = 0.92 // E, in the body's radii
const REACH = 3.6 // half the sheet, in E: the disc and the glow fade out inside it

function sheetMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      pixels: { value: 100 }, // screen pixels per E: thin lines never get thinner than a pixel
      hot: { value: new THREE.Color('#f4ecff') },
      mid: { value: new THREE.Color('#af6fff') },
      deep: { value: new THREE.Color('#4b2aa8') }
    },
    transparent: true,
    depthWrite: false,
    // (premultiplied: the shadow covers what's behind it, the light adds to it)
    premultipliedAlpha: true,
    vertexShader: `
      varying vec2 vP;
      void main() {
        vP = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader:
      NOISE +
      `
      uniform float time; uniform float pixels; uniform vec3 hot; uniform vec3 mid; uniform vec3 deep;
      varying vec2 vP;
      const float SHADOW = 0.80;  // the shadow's radius
      const float INNER = 1.12;   // the disc, in its own plane
      const float OUTER = 3.3;
      const float TILT = 0.19;    // how flat the disc lies to the eye (0 is edge-on)

      // The disc's light at a point of its plane as projected on the sheet: rgb, and how much it covers.
      vec4 disc(vec2 s, float detail) {
        vec2 d = vec2(s.x, s.y / TILT);
        float r = length(d);
        float band = smoothstep(INNER, INNER + 0.14, r) * (1.0 - smoothstep(OUTER * 0.5, OUTER, r));
        if (band <= 0.0) return vec4(0.0);
        vec2 dir = d / r;
        // streaks along the turn, in two sheets turning at different speeds (the inner reads faster)
        float a1 = time * 0.045, a2 = time * 0.028;
        vec2 t1 = mat2(cos(a1), -sin(a1), sin(a1), cos(a1)) * dir;
        vec2 t2 = mat2(cos(a2), -sin(a2), sin(a2), cos(a2)) * dir;
        float n = snoise(vec3(t1 * 1.5, r * 5.5)) * 0.28 + snoise(vec3(t2 * 0.8, r * 1.9 + 7.0)) * 0.22;
        float streak = 0.66 + n * detail;
        float heat = pow(INNER / r, 1.35); // 1 at the inner edge
        vec3 col = mix(deep, mid, smoothstep(0.0, 0.42, heat));
        col = mix(col, hot, smoothstep(0.4, 1.0, heat));
        // the side coming toward the viewer (the left) is brighter
        float toward = pow(1.0 - 0.42 * dir.x, 2.6);
        float lum = band * streak * (0.16 + 0.9 * heat * heat) * toward;
        return vec4(col * lum, clamp(lum * 0.85, 0.0, 1.0));
      }

      void main() {
        vec2 p = vP;
        float rho = length(p);
        float px = 1.0 / pixels;                       // one screen pixel
        float detail = smoothstep(6.0, 40.0, pixels);  // small: no streaks, they'd only shimmer
        float bend = 1.0 - 1.0 / max(rho * rho, 1e-4); // the lens: where the light seen here came from
        vec3 col = vec3(0.0);
        float cover = 0.0;

        // the far half's second image, under the shadow (drawn first: the near half lies over it)
        if (rho < 1.0 && p.y < 0.0) {
          vec2 s = p * bend;
          vec4 under = disc(s, detail) * 0.7 * smoothstep(0.0, 0.08, s.y);
          col += under.rgb; cover = under.a;
        }

        // the shadow: true black, and it hides what's behind
        float edge = max(px, 0.012);
        float dark = 1.0 - smoothstep(SHADOW - edge, SHADOW + edge, rho);
        col *= 1.0 - dark;
        cover = max(cover * (1.0 - dark), dark);

        // the photon ring on the shadow's edge, and a soft light round it
        float width = max(0.022, 0.75 * px);
        float ring = exp(-pow((rho - SHADOW - width) / width, 2.0));
        float toward = 1.0 - 0.3 * p.x / max(rho, 1e-4);
        col += mix(mid, hot, 0.8) * ring * 1.15 * toward;
        float out_ = max(rho - SHADOW, 0.0);
        col += mid * (0.2 * exp(-out_ / 0.14) + 0.01 * exp(-out_ / 0.6)) * step(SHADOW - edge, rho) * (1.0 - smoothstep(2.4, 3.5, rho));

        // the disc itself: its near half as it is, its far half bent up over the top, one into the
        // other at the sides
        float behind = smoothstep(-0.10, 0.34, p.y);
        float from = 1.0 - behind * (1.0 - bend);
        vec4 face = disc(p * from, detail) * smoothstep(0.0, 0.12, from);
        // (it's light: it dims the ring and the shadow's edge where it crosses them, and covers nothing more)
        col = col * (1.0 - face.a) + face.rgb;

        // small on screen, the disc is a few pixels: lift it so the shape still reads
        col *= 1.0 + 0.6 * (1.0 - detail);
        // too bright goes toward the lavender white, not toward whichever channel clips last (that was pink)
        float most = max(col.r, max(col.g, col.b));
        if (most > 1.0) col = mix(col / most, hot, clamp((most - 1.0) * 0.6, 0.0, 1.0));
        gl_FragColor = vec4(col, cover);
        #include <colorspace_fragment>
      }`
  })
}

/**
 * A black hole: its shadow, ring and disc, in a group centred on it.
 * @param {{ radius?: number }} options  the radius a star's ball would have
 * @returns {{ group: THREE.Group, turn: (seconds: number, pixels?: number) => void, dispose: () => void }}
 *   turn: the time, and how many screen pixels the radius is drawn at
 */
export function makeBlackHole({ radius = 1 } = {}) {
  const group = new THREE.Group()
  const material = sheetMaterial()
  // (the sheet is in units of E; the mesh's scale makes them the body's)
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(REACH * 2, REACH * 2), material)
  sheet.scale.setScalar(radius * LENS)
  sheet.renderOrder = -1 // under the ships' and stations' own see-through parts
  group.add(sheet)
  return {
    group,
    turn(seconds, pixels) {
      material.uniforms.time.value = seconds
      if (pixels) material.uniforms.pixels.value = pixels * LENS
    },
    dispose() {
      sheet.geometry.dispose()
      material.dispose()
    }
  }
}

/** The 3D layer's body for a system's black hole (bodies/index.js), the size of a star (radius 130). */
export function createBlackHole() {
  const RADIUS = 130
  const hole = makeBlackHole({ radius: RADIUS })
  // (with "reduce motion" on, the disc holds still)
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  return {
    group: hole.group,
    update(frame) {
      // (the stage turns a body by its sprite; the disc always lies level on the screen)
      hole.group.rotation.set(0, 0, 0)
      hole.turn(still ? 0 : frame.now / 1000, RADIUS * frame.scale * frame.pixels * Math.min(window.devicePixelRatio || 1, 2))
    },
    dispose: hole.dispose
  }
}
