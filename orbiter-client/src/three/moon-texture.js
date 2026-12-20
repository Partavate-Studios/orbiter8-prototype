// A moon's map for the 3D layer (three/bodies/moon.js): a grey-lavender world of craters, with no
// seas or weather, grown from the moon's key so that no two are alike. Two pictures, each laid flat
// (2:1, once round the world) to wrap a sphere: its colours, and its heights (bright is high) for
// the light to pick out the craters' rims.
import { stream } from './planet-shading.js'

const WIDTH = 512
const HEIGHT = 256
// The SVG moon's lavenders (sprites/moon.svg.vue), from its floor to its brightest dust.
const DUST = [214, 196, 255]
const FLOOR = [138, 124, 180]

const rgba = ([r, g, b], alpha, shade = 1) =>
  `rgba(${Math.round(r * shade)},${Math.round(g * shade)},${Math.round(b * shade)},${alpha})`

/**
 * @param {number} seed
 * @returns {{ color: HTMLCanvasElement, height: HTMLCanvasElement }}
 */
export function moonMaps(seed) {
  const rnd = stream(seed)
  const color = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT })
  const height = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT })
  const paint = color.getContext('2d')
  const relief = height.getContext('2d')

  // each moon its own shade of the lavender, a little warmer or cooler
  const shade = 0.8 + rnd() * 0.16
  const tint = [DUST[0] * (0.97 + rnd() * 0.06), DUST[1], DUST[2] * (0.94 + rnd() * 0.06)]
  paint.fillStyle = rgba(tint, 1, shade)
  paint.fillRect(0, 0, WIDTH, HEIGHT)
  relief.fillStyle = '#808080'
  relief.fillRect(0, 0, WIDTH, HEIGHT)

  /** Draws on a circle of the world, as wide on the map as its latitude stretches it, and again past
   *  the map's edge where it crosses it. `draw(ctx)` paints a circle of radius 1 at the origin. */
  const spot = (ctx, x, y, radius, draw) => {
    const stretch = 1 / Math.max(0.3, Math.cos((y / HEIGHT - 0.5) * Math.PI))
    for (const ox of x - radius * stretch < 0 ? [0, WIDTH] : x + radius * stretch > WIDTH ? [0, -WIDTH] : [0]) {
      ctx.save()
      ctx.translate(x + ox, y)
      ctx.scale(radius * stretch, radius)
      draw(ctx)
      ctx.restore()
    }
  }
  const disc = (ctx, stops) => {
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    for (const [at, style] of stops) gradient.addColorStop(at, style)
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.arc(0, 0, 1, 0, Math.PI * 2)
    ctx.fill()
  }
  // a place on the world, spread evenly over it (not bunched at the poles), kept off the very poles
  const place = () => [rnd() * WIDTH, (0.5 + Math.asin((rnd() * 2 - 1) * 0.94) / Math.PI) * HEIGHT]

  // broad patches of darker and paler dust, and the ground's slow rise and fall
  for (let i = 0; i < 14; i++) {
    const [x, y] = place()
    const radius = HEIGHT * (0.1 + rnd() * 0.2)
    const dark = rnd() < 0.6
    const strength = 0.1 + rnd() * 0.16
    spot(paint, x, y, radius, (ctx) =>
      disc(ctx, [
        [0, rgba(dark ? FLOOR : [255, 250, 255], strength)],
        [1, rgba(dark ? FLOOR : [255, 250, 255], 0)]
      ])
    )
    const lift = rnd() < 0.5 ? 255 : 0
    spot(relief, x, y, radius, (ctx) =>
      disc(ctx, [
        [0, `rgba(${lift},${lift},${lift},0.12)`],
        [1, `rgba(${lift},${lift},${lift},0)`]
      ])
    )
  }

  // craters: many small, a few big; the big ones first, so the small ones land on them
  const count = 70 + Math.floor(rnd() * 60)
  const craters = Array.from({ length: count }, () => ({
    at: place(),
    radius: HEIGHT * (0.012 + 0.11 * Math.pow(rnd(), 5)),
    depth: 0.5 + rnd() * 0.5
  }))
  craters.sort((a, b) => b.radius - a.radius)
  for (const { at, radius, depth } of craters) {
    // a darker floor, a pale rim, and a faint skirt of thrown dust
    spot(paint, at[0], at[1], radius * 1.5, (ctx) =>
      disc(ctx, [
        [0, rgba(FLOOR, 0.6 * depth)],
        [0.5, rgba(FLOOR, 0.5 * depth)],
        [0.62, rgba([255, 248, 255], 0.5 * depth)],
        [0.72, rgba([255, 248, 255], 0.16 * depth)],
        [1, rgba([255, 248, 255], 0)]
      ])
    )
    // a bowl below the ground, a rim above it
    spot(relief, at[0], at[1], radius * 1.5, (ctx) =>
      disc(ctx, [
        [0, `rgba(0,0,0,${0.7 * depth})`],
        [0.45, `rgba(0,0,0,${0.55 * depth})`],
        [0.6, `rgba(128,128,128,${0.5 * depth})`],
        [0.68, `rgba(255,255,255,${0.75 * depth})`],
        [1, 'rgba(255,255,255,0)']
      ])
    )
  }
  return { color, height }
}
