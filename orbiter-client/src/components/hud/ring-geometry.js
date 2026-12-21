// The selection ring's place and size on screen (docs/mockups/in-world-ui, mockup A: "the ring is the
// menu"). One piece of maths for the ring drawn in the map's HUD layer (selection-ring.svg.vue), the
// menu round it (ring-menu.vue) and the click rule (inside the ring, a click is the selected thing).
import { WORLD_OFFSET_Y } from '@/constants'
import { ART, spriteScaleOf } from '@/libs/sprite-types'
import { useStarMapStore } from '@/stores/starmap'
import { useUIStore } from '@/stores/ui'

/** The ring stands this far outside the thing (screen pixels), and is never smaller than RING_MIN_PX. */
export const RING_MARGIN_PX = 18
export const RING_MIN_PX = 60

/** The ships docked at a station (their objects), by the chain's account of it. */
export function dockedAt(stationKey, objects) {
  return Object.values(objects ?? {}).filter((o) => o.type === 'ship' && o.dock?.station === stationKey)
}

/**
 * How far a thing reaches from its center, in world units: a body's radius, half a ship's length, and
 * for a station far enough to take in the ships docked at it.
 * @param {import('@/libs/sprite').default} sprite
 * @param {Record<string, object>} objects  the system
 * @param {Record<string, import('@/libs/sprite').default>} sprites
 */
export function reachOf(sprite, objects, sprites) {
  const object = sprite.object
  const scale = spriteScaleOf(object, objects)
  if (object.type === 'ship') return (ART.ship * scale) / 2
  const radius = (ART[object.type] ?? sprite.selectorSize) * scale
  if (object.type !== 'station') return radius
  let reach = radius
  for (const ship of Object.values(sprites)) {
    if (ship.type !== 'ship') continue
    // docked there, or my own ship sitting at its pad in my view while I look at this station
    const dock = ship.object.dock?.station === object.key ? ship.dock : ship.visitDock && ship.visit === object.orbiting ? ship.visitDock : null
    if (!dock) continue
    // (side-on to the station: half its length across the line out to it)
    reach = Math.max(reach, Math.hypot(dock.distance, (ART.ship * spriteScaleOf(ship.object, objects)) / 2))
  }
  return reach
}

/**
 * The ring round the selection: its center in screen pixels from the screen's center, and its radius
 * in screen pixels. Null with nothing selected.
 * @returns {{ x: number, y: number, r: number } | null}
 */
export function ringOnScreen(ui = useUIStore(), starMap = useStarMapStore()) {
  const sprite = ui.selected != null ? starMap.sprites[ui.selected] : null
  if (!sprite?.position) return null
  const pixels = ui.livePixelsPerUnit
  return {
    x: (sprite.position.x + ui.viewport.x) * pixels,
    y: (sprite.position.y + ui.viewport.y) * pixels + WORLD_OFFSET_Y * ui.groupPixels,
    r: Math.max(RING_MIN_PX, reachOf(sprite, starMap.systemObjects, starMap.sprites) * pixels + RING_MARGIN_PX)
  }
}

/** Whether a screen point (clientX, clientY) is inside the selection's ring, on the ring's HUD. */
export function insideRing(clientX, clientY) {
  const ui = useUIStore()
  if (!ui.ringHud || ui.hudHidden) return false
  const ring = ringOnScreen(ui)
  if (!ring) return false
  return Math.hypot(clientX - ui.screenSize.width / 2 - ring.x, clientY - ui.screenSize.height / 2 - ring.y) < ring.r
}
