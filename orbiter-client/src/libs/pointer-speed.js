// How fast the pointer is moving, in CSS pixels a millisecond, smoothed over its last few moves: for
// the wobble when it brushes past your ship (three/bodies/ship.js nudgeShip).
let last = null
let vx = 0
let vy = 0
if (typeof window !== 'undefined') {
  window.addEventListener(
    'pointermove',
    (event) => {
      const now = performance.now()
      if (last) {
        const dt = Math.max(1, now - last.t)
        // a pause forgets the speed; otherwise an even blend of this move and the ones before
        const keep = dt > 80 ? 0 : 0.5
        vx = vx * keep + ((event.clientX - last.x) / dt) * (1 - keep)
        vy = vy * keep + ((event.clientY - last.y) / dt) * (1 - keep)
      }
      last = { x: event.clientX, y: event.clientY, t: now }
    },
    { passive: true }
  )
}

/** The pointer's velocity now: { vx, vy, speed } (0 once it has rested a moment). */
export function pointerVelocity() {
  if (!last || performance.now() - last.t > 120) return { vx: 0, vy: 0, speed: 0 }
  return { vx, vy, speed: Math.hypot(vx, vy) }
}
