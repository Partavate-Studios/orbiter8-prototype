import { defineStore } from 'pinia'
import { gameAudio } from '@/libs/08audio'
import Tween from '@/libs/tween'
import { STAR_KEY } from '@orbiter8/sdk/system'
import { CAMERA, MAP_GROUP_SCALE, MAP_RESOLUTION, WORLD_OFFSET_Y, HELIOPAUSE_RADIUS } from '@/constants'
import { useConfigStore } from '@/stores/config'
import { useStarMapStore } from '@/stores/starmap'
import { ART, SHIP_LENGTH, spriteScaleOf } from '@/libs/sprite-types'
import { THREE_MODE } from '@/libs/three-mode'
import { JUMP_DEPART_MS, JUMP_ARRIVE_MS, JUMP_LAND_MS, JUMP_LAND_ZOOM_MS, slidesWanted } from '@/libs/jump-slide'
import { position } from '@orbiter8/sdk/hex'
import { useMessagesStore } from '@/stores/messages'

// Camera zooms this long or longer are flights (arrivals, selections), not wheel steps (ms).
const CAMERA_FLIGHT_MS = 500

/**
 * `?hud=classic` in the address keeps the HUD as it was before the ring's menu (the card and its action
 * row at the bottom left, a ring of fixed size), for comparison.
 */
export const CLASSIC_HUD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('hud') === 'classic'

// Sprites this far past the screen edge still count as on screen (labels, glows).
const OFFSCREEN_MARGIN_PX = 100

// When the jump animation started, and its pending end (see jumpAnimationOff).
let jumpAnimationStartedAt = 0
let jumpAnimationTimer = null
// The jump's next phase change (away → cruise, arrive → done), and what waits for the cruise (a new
// system that loaded while the old one was still sliding away).
let jumpPhaseTimer = null
let jumpLandTimer = null
let onCruise = []

/**
 * The HUD's full-screen menus (hud.svg.vue), each shown by `menuState[name + 'Menu']`, including
 * colony (a planet's people, storage, buildings and transfers), armory, loadout, siege and the siege feed.
 */
/** The free space right of an open menu that's worth moving the selection into (CSS pixels). */
const MIN_ROOM_BESIDE_MENU_PX = 180
/** (`objects` is the list of what's in the system: it took in the old planets, ports and ships menus.) */
/** What the closest zoom is measured against (closestScale). */
const BODIES = ['planet', 'asteroid', 'star']
/** What can also be looked at that closely in the 3D trial (closestScale). */
const CLOSE_UPS = ['ship', 'station', 'shell', 'moon']
/** Waking on your ship (landArrival): the ease out from very close, when the HUD starts to fade in, and how long that takes. */
export const ARRIVAL = { zoomMs: 6000, hudAtMs: 4600, hudFadeMs: 1400 }
const MENUS = ['objects', 'profile', 'minerva', 'settings', 'trade', 'shipyard', 'chat', 'leaderboard', 'colony', 'armory', 'loadout', 'siege', 'feed', 'help', 'asteroid', 'info']

/** The old list menus' names still open the list, on that kind (the P key, older callers). */
const LIST_KINDS = { planets: 'planet', ports: 'station', buyers: 'station', ships: 'ship' }
/** Small things the HUD remembers between visits: the list's filter, and whether the map is folded away. */
const HUD_PREFS_KEY = 'o8.hud.prefs'
function readHudPrefs() {
  try {
    return JSON.parse(globalThis.localStorage?.getItem(HUD_PREFS_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

/** The open menu's name ('trade', 'chat'…), or null. */
export function openMenuName(ui) {
  return Object.entries(ui.hud.menuState).find(([key, on]) => on === true && key !== 'menuShowing')?.[0]?.replace(/Menu$/, '') ?? null
}

/** How far the zoom may sit from the selection's own (as a log ratio: about 10%) with its ring menu still up. */
const RING_MENU_ZOOM_SLACK = 0.1

export const useUIStore = defineStore('UI', {
  state: () => ({
    // The map's HUD and world sit in a group scaled by this much (inside 1200 units per screen height).
    baseScale: MAP_GROUP_SCALE,
    // The camera the world layer is currently drawn for (it lags the live viewport between redraws).
    drawnView: { x: 0, y: 0, scale: 1 },
    /* Approved */
    viewport: {
      resolution: MAP_RESOLUTION,
      scale: CAMERA.START_SCALE,
      scaleTween: null,
      rotation: 0.0,
      rotationTween: null,
      x: 0.0,
      xTween: null,
      y: 0.0,
      yTween: null,
      width: MAP_RESOLUTION,
      height: MAP_RESOLUTION
    },
    // The browser window's size in pixels, its pixel ratio, and where the mouse is in it.
    screenSize: {
      width: MAP_RESOLUTION,
      height: MAP_RESOLUTION,
      // The device pixel ratio: it changes without a resize when the window moves to a screen with
      // other scaling, and every canvas has to be resized for it (watchPixelRatio).
      dpr: typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1,
      mouse: {
        x: 0,
        y: 0,
        xFromCenter: 0,
        yFromCenter: 0
      }
    },
    hud: {
      jumpAnimationState: false,

      menuState: {
        menuShowing: false, //should this just be a getter?

        ...Object.fromEntries(MENUS.map((menu) => [menu + 'Menu', false])),
        spriteMenus: []
      }
    },
    // Tab puts the HUD away to look at the map alone (Koda, 2026-12-20), and brings it back. Not saved.
    hudHidden: false,
    /**
     * Waking on your ship after the intro (docs/mockups/intro-3d/README.md): the intro sets it
     * ({ message: { id, title, body } }) before it opens the game; landArrival plays it out. While it
     * plays, arrivalStage is 'white' (the screen still white), 'zoom' (easing out from very close, no
     * HUD), then 'hud' (the HUD fading in); null after.
     */
    arrival: null,
    arrivalStage: null,
    /** Which page Minerva's menu opens on (hud/panels/minerva-panel.vue), when something asks for one. */
    minervaPage: null,
    selectedSprite: null,
    /** The tech tree reference screen (D60), over the game. */
    techTreeOpen: false,
    /** When the ship began stretching into a black hole (Date.now()), or null (black-hole-entry.vue). */
    blackHoleEntry: null,
    /**
     * This jump goes through a black hole, from the moment the move is sent until you're out the far
     * side: it has its own passage (libs/hole-passage.js) and music, not the jump's streaks.
     */
    jumpThroughHole: false,
    minerva: {
      terminal: {
        history: []
      }
    },
    // Whether the selected sprite's info card (or, with nothing selected, the scope) is shown.
    // Clicking the selected sprite toggles it.
    showScope: true,
    /**
     * The menu round the selection's ring (hud/ring-menu.vue) is open: its children under it, its
     * actions beside it. It opens when something is selected; pressing the selection again, the button
     * on its bar or Esc folds it down to the ring and the bar. It's only up at the selection's own
     * zoom (Koda, 2026-12-20: "the context menu should only show up when you're at the default zoom
     * level for the selected item and zooming out should close the menu"): any zoom away folds it
     * (setSelectedTelemetry), and opening it again flies the camera back (toggleScope).
     */
    ringMenuOpen: true,
    /** The camera owes the selection a flight to its own zoom (set on selecting, and on opening its ring menu). */
    zoomHomePending: false,
    /** How long that flight takes, when it isn't the usual (the arrival's slow ease out). */
    zoomHomeMs: 0,
    /** That flight carries on from a zoom already under way (a jump's landing): no ease in. */
    zoomHomeOut: false,
    /** The list of what's here (hud/objects/objects-panel.vue): which kind it shows, and for stations which of them. */
    listKind: readHudPrefs().listKind ?? 'all',
    listWant: readHudPrefs().listWant ?? null,
    /** Whose info card the profile menu shows (an address), or null (hud/profile/profile-panel.vue). */
    profileOf: null,
    /** The minimap and zoom are folded away under the system's name (hud/system-block.vue). */
    mapFolded: Boolean(readHudPrefs().mapFolded),
    // Whether the Minerva panel (backtick) is open.
    showMinerva: false,
    // Whether the neighbor-star view is showing (zoomed out past the heliopause; see neighbor-view.svg.vue).
    neighborView: false,
    // Zooming out toward the neighbor view (zoomOutToNeighbors); it opens when the zoom arrives.
    neighborViewPending: false,
    // Zooming in from the galaxy map to the system (zoomInToStar): the ring's menu waits for it to land,
    // so it doesn't come and go through the flight (Koda, 2026-12-23).
    neighborZoomIn: false,
    // Asks the galaxy map to bring your ship's star to the middle (the plate's ship, Space): a counter.
    galaxyFindShip: 0,
    /** The galaxy map's pan, in world units: the background's parallax follows it as it does the system camera. */
    galaxyPan: { x: 0, y: 0 },
    // A jump's transaction has been sent and the new system hasn't loaded yet (GameState moveToSystem).
    jumpPending: false,
    // A sent jump that failed: { at: ms timestamp, reason }. The jump animation stalls (jump-animation.svg.vue).
    jumpStall: null,
    // The jump's phase (libs/jump-slide.js): 'depart' (the system slides away), 'cruise', 'arrive' (the
    // new system slides in), or null; when it began (Date.now()); the zoom the jump left at (the new
    // system arrives at it, so the backdrop never jumps); and whether the ship stalled out (no fly-off).
    jumpPhase: null,
    jumpPhaseAt: 0,
    jumpDepartScale: 1,
    jumpShipGone: false,
    // The jump left from the galaxy map: the map slides away with the system.
    jumpFromMap: false,
    // Where the move that's been asked for goes: { from, to } (cells), set before it's sent
    // (GameState moveToSystem, traverseBlackHole).
    jumpTarget: null,
    // The way the jump travels on the galaxy map, in radians (0 to the right, clockwise on screen):
    // the ship, the streaks and the systems' slides all go this way (libs/jump-slide.js).
    jumpHeading: 0,
    // The galaxy map kept up through a jump (galaxy-map.vue; Koda, 2026-12-23): { from, to, stage,
    // landAt }. stage 'window': masked down to a window, the Orbiter 8 moving along its line; on the
    // arrival it unmasks; stage 'land' (from landAt, for JUMP_LAND_MS): it dives into the new star,
    // and the system view carries the zoom on (jumpLanded).
    jumpMap: null,
    // A wheel zoom with nothing selected keeps this world point under this screen point (pixels from the
    // screen's center) while its zoom tween runs: { screenX, screenY, x, y }.
    zoomAnchor: null,
    // Where each shown name goes so names don't overlap: sprite key → 'below' | 'above' | 'hidden'
    // (libs/label-layout.js; laid out by the map a few times a second).
    labelPlacements: {},
    // The sprite under the pointer (its key), so its orbit ring can be drawn bright.
    hovered: null,
    // Where an open menu's sheet covers the screen ({ left, right } in CSS pixels), or null
    // (components/hud/menu-sheet.vue): the camera keeps the selection beside it.
    menuBox: null,
    // the shift the camera last eased to (selectionShiftPx)
    cameraShiftPx: 0
  }),
  getters: {
    /** Screen pixels per map-group unit, before the camera's zoom. */
    groupPixels: (state) => (state.baseScale * state.screenSize.height) / state.viewport.resolution,
    /** The zoom at which the heliopause spans CAMERA.NEIGHBOR_SWITCH_SHARE of the screen: where the system hands over to the galaxy map. */
    neighborSwitchScale() {
      const short = Math.min(this.screenSize.width, this.screenSize.height) || 1
      return Math.min(CAMERA.MAX_SCALE, (HELIOPAUSE_RADIUS * this.groupPixels) / (CAMERA.NEIGHBOR_SWITCH_SHARE * short))
    },
    /**
     * As far in as the camera goes (CAMERA.CLOSEST_FILL): until the body being looked at fills most of
     * the screen. That body is the selection if it's a planet, an asteroid or the star, else what the
     * selection orbits (a moon's or a station's planet, a station's asteroid).
     */
    closestScale() {
      const starMap = useStarMapStore()
      const objects = starMap.systemObjects ?? {}
      const short = Math.min(this.screenSize.width, this.screenSize.height) || 1
      const across = (body) => (body.type === 'ship' ? SHIP_LENGTH : 2 * ART[body.type])
      const scaleFor = (body) => Math.min(CAMERA.MAX_SCALE, (across(body) * spriteScaleOf(body, objects) * this.groupPixels) / (CAMERA.CLOSEST_FILL * short))
      let body = objects[this.selectedSprite]
      // (3D trial) the models are worth a close look and cheap to draw: a ship, a station or a moon
      // can fill the screen as a planet does, instead of stopping at its planet's limit.
      if (THREE_MODE && body && CLOSE_UPS.includes(body.type)) return scaleFor(body)
      for (let hops = 0; body && !BODIES.includes(body.type) && hops < 3; hops++) body = objects[body.orbiting]
      if (body && BODIES.includes(body.type)) return scaleFor(body)
      // Nothing like that selected (the camera is free, or follows a ship in open space): the limit of
      // any body the middle of the view is on or near, so panning over a planet can't fill the screen
      // with it either. (Sprites' positions aren't reactive: reading the camera's makes this follow it.)
      let closest = CAMERA.CLOSEST_FREE_SCALE
      const { x, y, scale } = this.viewport
      for (const sprite of Object.values(starMap.sprites ?? {})) {
        const object = sprite?.object
        if (!scale || !object || !BODIES.includes(object.type) || !sprite.telemetry) continue
        const reach = 2 * ART[object.type] * spriteScaleOf(object, objects)
        if (Math.hypot(sprite.telemetry.translatex + x, sprite.telemetry.translatey + y) < reach) closest = Math.max(closest, scaleFor(object))
      }
      return closest
    },
    /** Screen pixels per world unit as the world layer is drawn (changes only on a redraw). */
    drawnPixelsPerUnit() {
      return this.groupPixels / this.drawnView.scale
    },
    /**
     * How far right of the screen's center the selection sits (CSS pixels): in the middle of the free
     * space beside an open menu, when there's room for it to be seen there; else 0 (centered). The
     * in-world HUD keeps its card in the bottom right corner, so there the selection goes left of the
     * menu (docs/mockups/in-world-ui, mockup A), and the trade hologram is projected toward the right.
     */
    selectionShiftPx() {
      const box = this.menuBox
      const width = this.screenSize.width
      if (!box || !width || box.left <= 0) return 0
      if (this.ringHud && box.left >= MIN_ROOM_BESIDE_MENU_PX) return box.left / 2 - width / 2
      const room = width - box.right
      if (room < MIN_ROOM_BESIDE_MENU_PX) return 0
      return box.right + room / 2 - width / 2
    },
    /** Screen pixels per world unit for the live camera. */
    livePixelsPerUnit() {
      return this.groupPixels / this.viewport.scale
    },
    /**
     * Whether a circle at world (x, y) with the given world radius is on screen (with a margin),
     * for the live camera. The world sits 100 group units above the screen center.
     */
    isOnScreen() {
      const pixels = this.livePixelsPerUnit
      const halfWidth = this.screenSize.width / 2 + OFFSCREEN_MARGIN_PX
      const halfHeight = this.screenSize.height / 2 + OFFSCREEN_MARGIN_PX
      const offsetY = WORLD_OFFSET_Y * this.groupPixels
      return (x, y, radius = 0) => {
        const dx = Math.abs((x + this.viewport.x) * pixels)
        const dy = Math.abs((y + this.viewport.y) * pixels + offsetY)
        const r = radius * pixels
        return dx - r < halfWidth && dy - r < halfHeight
      }
    },
    /** A long camera zoom is under way (arriving in a system, flying to a selection), not a wheel step. */
    cameraFlying: (state) => (state.viewport.scaleTween?.duration ?? 0) >= CAMERA_FLIGHT_MS,
    minervaHistory: (state) => state.minerva.terminal.history,
    jumpAnimationState: (state) => state.hud.jumpAnimationState,
    /** A jump's map is unmasking or diving into the new star: the system stays out of sight under it. */
    jumpLanding: (state) => !!state.jumpMap && (state.jumpPhase === 'arrive' || state.jumpMap.stage === 'land'),
    /** Cruising between stars: the star system isn't drawn (it slides away and in around that: libs/jump-slide.js). */
    systemHidden: (state) => state.hud.jumpAnimationState && (state.jumpPhase === 'cruise' || state.jumpPhase === null),
    selected: (state) => state.selectedSprite,
    menuState: (state) => state.hud.menuState,
    /** A full menu is open (chat excepted: it sits beside the map). */
    isMenuOn: (state) => MENUS.some((menu) => menu !== 'chat' && state.hud.menuState[menu + 'Menu']),
    cameraMotionRemaining: (state) => {
      let x = 0
      let y = 0
      let z = 0
      if (state.viewport.xTween != null) {
        x = Math.abs(state.viewport.x - state.viewport.xTween.target)
      }
      if (state.viewport.yTween != null) {
        y = Math.abs(state.viewport.y - state.viewport.yTween.target)
      }
      if (state.viewport.scaleTween != null) {
        z = Math.abs(state.viewport.scale - state.viewport.scaleTween.target)
      }
      return x + y + z
    },
    viewRatio: (state) => {
      return state.viewport.width / state.viewport.height
    },
    /**
     * The interface on the selection's ring (docs/mockups/in-world-ui, A): the default on wide screens.
     * Phones keep the card's sheet, and `?hud=classic` keeps the old HUD everywhere.
     */
    ringHud() {
      return !CLASSIC_HUD && this.viewRatio > 1
    },
    /** The ring's menu is open and showing (Esc folds it before it lets the selection go). */
    ringMenuShown() {
      if (!this.ringHud || !this.ringMenuOpen || this.selectedSprite == null || this.hudHidden || this.neighborView) return false
      // (not through the zooms between the system and the galaxy map)
      if (this.neighborViewPending || this.neighborZoomIn) return false
      if (this.hud.jumpAnimationState || openMenuName(this) !== null) return false
      return Boolean(useStarMapStore().sprites[this.selectedSprite])
    },
    /** The HUD's size setting (stores/config.js): its corner controls are drawn this much bigger. */
    hudScale: () => useConfigStore().uiScale,
    leftMostX: (state) => {
      return 0 - state.viewport.width / 2
    },
    rightMostX: (state) => {
      return state.viewport.width / 2
    },
    topMostY: (state) => {
      return 0 - state.viewport.height / 2
    },
    bottomMostY: (state) => {
      return state.viewport.height / 2
    }
  },
  actions: {
    toggleHud() {
      this.hudHidden = !this.hudHidden
    },
    /**
     * The arrival (state.arrival), once the system is in: snap very close on your ship with the HUD
     * away, ease out to its own zoom while the white clears, bring the HUD in, then Minerva's message
     * opens by itself (the one time one does).
     */
    landArrival(myShipId = useStarMapStore().myShipId) {
      const arrival = this.arrival
      if (!arrival || myShipId == null) return
      this.arrival = null
      this.hudHidden = true
      this.closeMenu()
      this.selectSprite(myShipId)
      this.viewport.xTween = null
      this.viewport.yTween = null
      this.viewport.scaleTween = null
      this.viewport.scale = this.closestScale
      this.zoomHomeMs = ARRIVAL.zoomMs
      this.zoomHomePending = true
      this.arrivalStage = 'zoom'
      const messages = useMessagesStore()
      setTimeout(() => {
        this.hudHidden = false
        this.arrivalStage = 'hud'
      }, ARRIVAL.hudAtMs)
      setTimeout(() => {
        this.arrivalStage = null
        if (!arrival.message) return
        messages.post(arrival.message)
        this.openMessage(arrival.message.id)
      }, ARRIVAL.hudAtMs + ARRIVAL.hudFadeMs)
    },
    /** Minerva's menu, open on one of her messages. */
    openMessage(id) {
      useMessagesStore().open(id)
      this.minervaPage = 'messages'
      this.openMenu('minerva')
    },
    /**
     * Keeps screenSize.dpr up to date: a media query matching the current ratio fires when it stops
     * matching (another screen, browser zoom), then is set up again for the new ratio.
     */
    watchPixelRatio() {
      if (typeof window === 'undefined' || !window.matchMedia || this.pixelRatioWatched) return
      this.pixelRatioWatched = true
      const arm = () => {
        const query = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`)
        query.addEventListener('change', () => {
          this.screenSize.dpr = window.devicePixelRatio || 1
          arm()
        }, { once: true })
      }
      this.screenSize.dpr = window.devicePixelRatio || 1
      arm()
    },
    calculateViewableArea({ x, y }) {
      let ratio = this.viewport.resolution / y
      this.viewport.width = parseInt(x * ratio * 0.8)
      this.viewport.height = parseInt(this.viewport.resolution * 0.8)
      this.screenSize.width = parseInt(x)
      this.screenSize.height = parseInt(y)
    },
    /**
     * Once showed or hid the selection's card. The card is never put away now (Koda, 2026-11-21:
     * "never collapsed"), so this only keeps it shown; its callers (pressing the selection again, pad
     * R3) are left in place.
     */
    toggleScope() {
      this.showScope = true
      // On the ring's HUD, pressing the selection again opens and folds its menu.
      if (this.ringHud && this.selectedSprite != null) {
        this.ringMenuOpen = !this.ringMenuOpen
        // Opening it brings the camera back to the selection's own zoom: a tween that goes nowhere
        // takes that zoom on (setSelectedTelemetry).
        if (this.ringMenuOpen) {
          this.zoomAnchor = null
          this.zoomHomePending = true
        }
      }
    },
    /** Opens the selection's ring menu, bringing the camera to the selection's own zoom. */
    openRingMenu() {
      if (!this.ringHud || this.selectedSprite == null) return
      this.ringMenuOpen = true
      this.zoomAnchor = null
      this.zoomHomePending = true
    },
    toggleMinerva() {
      this.showMinerva = !this.showMinerva
      if (this.showMinerva) gameAudio().speak('console')
    },
    drawWorldAt(view) {
      // Draw for a camera position on the device-pixel grid. Every layer and sprite then rounds
      // onto the same grid, so the roundings cancel: an object the camera follows stays perfectly
      // still instead of shifting a pixel back and forth.
      const devicePixelsPerUnit = (this.groupPixels / view.scale) * (window.devicePixelRatio || 1)
      this.drawnView = {
        x: Math.round(view.x * devicePixelsPerUnit) / devicePixelsPerUnit,
        y: Math.round(view.y * devicePixelsPerUnit) / devicePixelsPerUnit,
        scale: view.scale
      }
    },
    selectSprite(spriteId) {
      // Choosing something else cancels a zoom out to the neighbor view (zoomOutToNeighbors re-arms it).
      this.neighborViewPending = false
      this.zoomAnchor = null
      if (this.selectedSprite != spriteId) {
        // close old menu
        this.selectedSprite = spriteId
        // (its ring's menu opens with it, at its own zoom)
        this.ringMenuOpen = true
        this.zoomHomePending = this.ringHud

        this.viewport.xTween = new Tween(this.viewport.x, this.viewport.x, CAMERA.SELECT_TWEEN_MS)
        this.viewport.yTween = new Tween(this.viewport.y, this.viewport.y, CAMERA.SELECT_TWEEN_MS)
        this.viewport.scaleTween = new Tween(this.viewport.scale, this.viewport.scale, CAMERA.SELECT_TWEEN_MS)
      }
    },
    selectNone() {
      // (its info goes with it)
      if (this.hud.menuState.infoMenu) this.closeMenu()
      this.neighborViewPending = false
      this.selectedSprite = null
      this.viewport.xTween = null
      this.viewport.yTween = null
    },
    setMenuBox(box) {
      const same = box && this.menuBox && Math.abs(box.left - this.menuBox.left) < 1 && Math.abs(box.right - this.menuBox.right) < 1
      if (!same && (box || this.menuBox)) this.menuBox = box
    },
    setSelectedTelemetry(telemetry) {
      // Beside an open menu, not under it: the camera eases over when the shift changes.
      const shift = this.selectionShiftPx
      if (shift !== this.cameraShiftPx) {
        this.cameraShiftPx = shift
        if (this.viewport.xTween == null) this.viewport.xTween = new Tween(this.viewport.x, this.viewport.x, CAMERA.SELECT_TWEEN_MS)
      }
      let newX = telemetry.translatex * -1 + shift / this.livePixelsPerUnit
      let newY = telemetry.translatey * -1
      if (this.viewport.xTween != null) {
        this.viewport.xTween.updateTarget(newX)
      } else {
        this.viewport.x = newX
      }
      if (this.viewport.yTween != null) {
        this.viewport.yTween.updateTarget(newY)
      } else {
        this.viewport.y = newY
      }
      // a zoom tween that has nothing left to do takes on the selected sprite's zoom
      if (this.viewport.scaleTween != null && this.viewport.scaleTween.delta == 0) {
        this.viewport.scaleTween.updateTarget(telemetry.scale)
      }
      // (the flight to its own zoom that selecting it, or opening its ring menu, asked for: started here,
      // where its zoom is known, so a slow frame can't let it lapse)
      if (this.zoomHomePending) {
        this.zoomHomePending = false
        if (telemetry.scale > 0 && telemetry.scale !== this.viewport.scale) {
          this.viewport.scaleTween = new Tween(this.viewport.scale, telemetry.scale, this.zoomHomeMs || CAMERA.SELECT_TWEEN_MS)
          if (this.zoomHomeOut) this.viewport.scaleTween.useGeometricOut()
          else if (this.zoomHomeMs) this.viewport.scaleTween.useGeometric()
        }
        this.zoomHomeMs = 0
        this.zoomHomeOut = false
      }
      // The ring's menu is only up at the selection's own zoom: a zoom away from it (the wheel, the
      // keys, the rail, a pad) folds it.
      if (this.ringMenuOpen && this.ringHud && telemetry.scale > 0) {
        const heading = this.viewport.scaleTween != null ? this.viewport.scaleTween.target : this.viewport.scale
        if (Math.abs(Math.log(heading / telemetry.scale)) > RING_MENU_ZOOM_SLACK) this.ringMenuOpen = false
      }
    },
    viewportToTime(time) {
      if (this.viewport.scaleTween != null) {
        this.viewport.scale = this.viewport.scaleTween.valueAt(time)
        if (this.zoomAnchor) this.keepUnder(this.zoomAnchor)
        if (this.viewport.scaleTween.isDone(time)) {
          this.viewport.scaleTween = null
          this.zoomAnchor = null
          this.neighborZoomIn = false
          // zoomOutToNeighbors: arrived at the edge of the system
          if (this.neighborViewPending) {
            this.neighborViewPending = false
            this.enterNeighborView()
          }
        }
      }

      if (this.viewport.rotationTween != null) {
        this.viewport.rotation = this.viewport.rotationTween.valueAt(time)
        if (this.viewport.rotationTween.isDone(time)) {
          this.viewport.rotationTween = null
        }
      }

      if (this.viewport.xTween != null) {
        this.viewport.x = this.viewport.xTween.valueAt(time)
        if (this.viewport.xTween.isDone(time)) {
          this.viewport.xTween = null
        }
      }

      if (this.viewport.yTween != null) {
        this.viewport.y = this.viewport.yTween.valueAt(time)
        if (this.viewport.yTween.isDone(time)) {
          this.viewport.yTween = null
        }
      }

      // confine scale
      if (this.viewport.scale > CAMERA.MAX_SCALE) {
        this.viewport.scale = CAMERA.MAX_SCALE
      }
      // (eased, not snapped: the closest zoom changes with what's selected and with the screen)
      const closest = this.closestScale
      if (this.viewport.scale < closest && this.viewport.scaleTween == null) {
        this.viewport.scale = this.viewport.scale > closest * 0.995 ? closest : this.viewport.scale * Math.pow(closest / this.viewport.scale, 0.2)
      }

      // confine x
      if (Math.abs(this.viewport.x) > CAMERA.MAX_PAN) {
        this.viewport.x = CAMERA.MAX_PAN * Math.sign(this.viewport.x)
      }
      // confine y
      if (Math.abs(this.viewport.y) > CAMERA.MAX_PAN) {
        this.viewport.y = CAMERA.MAX_PAN * Math.sign(this.viewport.y)
      }
    },
    moveUp(distance) {
      this.viewport.yTween = new Tween(
        this.viewport.y,
        this.viewport.y + distance * this.viewport.scale,
        CAMERA.NUDGE_TWEEN_MS
      )
    },
    moveDown(distance) {
      this.viewport.yTween = new Tween(
        this.viewport.y,
        this.viewport.y - distance * this.viewport.scale,
        CAMERA.NUDGE_TWEEN_MS
      )
    },
    moveLeft(distance) {
      this.viewport.xTween = new Tween(
        this.viewport.x,
        this.viewport.x + distance * this.viewport.scale,
        CAMERA.NUDGE_TWEEN_MS
      )
    },
    moveRight(distance) {
      this.viewport.xTween = new Tween(
        this.viewport.x,
        this.viewport.x - distance * this.viewport.scale,
        CAMERA.NUDGE_TWEEN_MS
      )
    },
    /**
     * Whether a zoom step in (a factor under 1) has nowhere to go: the camera rests at its closest.
     * Such a step must start no tween: one that goes nowhere reads as "fly to the selection's own zoom"
     * (setSelectedTelemetry), which would zoom back out.
     */
    atClosest(factor) {
      return factor < 1 && this.viewport.scaleTween == null && this.viewport.scale <= this.closestScale
    },
    scaleBy(scaler) {
      this.viewport.scale = Math.min(CAMERA.MAX_SCALE, Math.max(this.closestScale, scaler * this.viewport.scale))
    },
    scaleAnimateBy({ scaler, time }) {
      if (this.atClosest(scaler)) return
      if (this.viewport.scaleTween == null) {
        this.viewport.scaleTween = new Tween(
          this.viewport.scale,
          Math.min(CAMERA.MAX_SCALE, Math.max(this.closestScale, scaler * this.viewport.scale)),
          time
        )
        this.viewport.scaleTween.useLinear()
      } else {
        this.viewport.scaleTween.updateTarget(Math.min(CAMERA.MAX_SCALE, Math.max(this.closestScale, scaler * this.viewport.scaleTween.target)))
      }
    },
    scaleTo(scale) {
      this.viewport.scale = scale
    },
    /**
     * The zoom rail (components/hud/zoom-rail.vue): straight to a zoom while its thumb is dragged
     * (`time` 0), or there over `time` ms. Takes over from any zoom under way, including a flight.
     */
    zoomTo(scale, time = 0) {
      const target = Math.min(CAMERA.MAX_SCALE, Math.max(this.closestScale, scale))
      this.zoomAnchor = null
      this.neighborViewPending = false
      this.neighborZoomIn = false
      // (straight there too when it's there already: a tween that goes nowhere reads as "fly to the
      // selection's own zoom", setSelectedTelemetry)
      if (!time || target === this.viewport.scale) {
        this.viewport.scaleTween = null
        this.viewport.scale = target
        return
      }
      this.viewport.scaleTween = new Tween(this.viewport.scale, target, time)
      this.viewport.scaleTween.useGeometric()
    },
    scaleAnimateTo({ scale, time }) {
      this.viewport.scaleTween = new Tween(this.viewport.scale, scale, time)
    },
    rotateTo(rotation) {
      this.viewport.rotationTween = new Tween(this.viewport.rotation, rotation, CAMERA.NUDGE_TWEEN_MS)
    },
    viewTo(location) {
      this.viewport.x = location.x
      this.viewport.y = location.y
    },
    viewAnimateMoveTo(location) {
      if (this.viewport.xTween == null) {
        this.viewport.xTween = new Tween(this.viewport.x, location.x, location.time)
        this.viewport.xTween.useLinear()
      } else {
        this.viewport.xTween.updateTarget(location.x)
      }

      if (this.viewport.yTween == null) {
        this.viewport.yTween = new Tween(this.viewport.y, location.y, location.time)
        this.viewport.yTween.useLinear()
      } else {
        this.viewport.yTween.updateTarget(location.y)
      }
    },
    mousewheelAnimateTo({ scale, time }) {
      // A wheel step during a camera flight (arriving in a system, flying to a selection, zooming out
      // to the neighbors) takes the zoom over from where it is, instead of bending the flight's curve.
      if (this.cameraFlying) {
        this.viewport.scaleTween = null
        this.neighborViewPending = false
        this.neighborZoomIn = false
      }
      if (this.atClosest(scale)) return
      if (this.viewport.scaleTween == null) {
        this.viewport.scaleTween = new Tween(
          this.viewport.scale,
          Math.min(CAMERA.MAX_SCALE, Math.max(this.closestScale, scale * this.viewport.scale)),
          time
        )
        this.viewport.scaleTween.useLinear()
      } else {
        this.viewport.scaleTween.updateTarget(Math.min(CAMERA.MAX_SCALE, Math.max(this.closestScale, scale * this.viewport.scaleTween.target)))
      }
    },

    /** The world point under a screen point (pixels from the screen's center), for the live camera. */
    worldAt(screenX, screenY) {
      const pixels = this.livePixelsPerUnit
      return {
        x: screenX / pixels - this.viewport.x,
        y: (screenY - WORLD_OFFSET_Y * this.groupPixels) / pixels - this.viewport.y
      }
    },
    /** Moves the camera so the world point { x, y } sits under { screenX, screenY } at the current zoom. */
    keepUnder({ screenX, screenY, x, y }) {
      const pixels = this.livePixelsPerUnit
      this.viewport.x = screenX / pixels - x
      this.viewport.y = (screenY - WORLD_OFFSET_Y * this.groupPixels) / pixels - y
    },
    /**
     * One wheel step toward or away from a screen point (pixels from the center), like a map: the spot
     * under the cursor stays put. While the camera follows a selection, it zooms around the selection.
     */
    wheelZoomAt({ screenX, screenY, factor, time }) {
      this.mousewheelAnimateTo({ scale: factor, time })
      if (this.selectedSprite != null) return
      this.viewport.xTween = null
      this.viewport.yTween = null
      this.zoomAnchor = { screenX, screenY, ...this.worldAt(screenX, screenY) }
    },
    /** Drags the map by a pointer's movement in pixels: the world moves exactly with the pointer. */
    panBy(dx, dy) {
      const pixels = this.livePixelsPerUnit
      this.zoomAnchor = null
      this.viewport.xTween = null
      this.viewport.yTween = null
      this.viewport.x += dx / pixels
      this.viewport.y += dy / pixels
    },
    /** A pinch: zoom to `scale` with the world point { x, y } under { screenX, screenY }. */
    pinchTo({ scale, screenX, screenY, x, y }) {
      this.zoomAnchor = null
      this.viewport.scaleTween = null
      this.viewport.scale = Math.min(CAMERA.MAX_SCALE, Math.max(this.closestScale, scale))
      this.keepUnder({ screenX, screenY, x, y })
    },
    /** The pointer moved onto a sprite (its key), or off one (null, with the key it left). */
    hoverSprite(key, leaving = null) {
      if (key != null) this.hovered = key
      else if (this.hovered === leaving) this.hovered = null
    },
    setLabelPlacements(placements) {
      const changed = (key) => this.labelPlacements[key] !== placements[key]
      if (Object.keys(placements).some(changed) || Object.keys(this.labelPlacements).some(changed)) {
        this.labelPlacements = placements
      }
    },
    setMouse(payload) {
      this.screenSize.mouse.x = payload.x
      this.screenSize.mouse.y = payload.y
      this.screenSize.mouse.xPercent = payload.x / this.screenSize.width
      this.screenSize.mouse.yPercent = payload.y / this.screenSize.height
    },
    addToHistory(payload) {
      this.minerva.terminal.history.push(payload)
    },
    clearHistory() {
      this.minerva.terminal.history = []
    },
    /** Zoomed out past the heliopause: show the neighboring stars (unless a menu or a jump is in the way). */
    enterNeighborView() {
      if (this.isMenuOn || this.hud.jumpAnimationState) return
      this.neighborView = true
    },
    exitNeighborView() {
      this.neighborView = false
    },
    /**
     * The star button's second click (and the card's jump buttons): select the star, zoom all the way
     * out as if scrolling, then open the neighbor view to choose where to jump.
     */
    zoomOutToNeighbors() {
      if (this.neighborView) return
      this.selectSprite(STAR_KEY)
      // (quietly: no flight to the star's own zoom, which took over the zoom out and parked on the sun
      // with its menu up before the map opened all at once; Koda, 2026-12-23)
      this.zoomHomePending = false
      this.ringMenuOpen = false
      // Out to where the heliopause nearly fills the screen; the galaxy map takes the zoom on from there.
      this.viewport.scaleTween = new Tween(this.viewport.scale, this.neighborSwitchScale, CAMERA.NEIGHBOR_ZOOM_MS)
      this.viewport.scaleTween.useGeometric()
      this.neighborViewPending = true
    },
    /** Backs out one level (Esc, the gamepad's B): the neighbor view, then an open menu, then the selection. */
    back() {
      const menus = this.hud.menuState
      if (this.neighborView) return this.exitNeighborView()
      if (this.isMenuOn || menus.chatMenu || menus.leaderboardMenu) return this.closeMenu()
      // the ring's menu folds first (and the zoom is free again); the next press lets the selection go
      if (this.ringMenuShown) return void (this.ringMenuOpen = false)
      if (this.selectedSprite != null) return this.selectNone()
    },
    /** Selects the next (`step` 1) or previous (-1) of `planets` (keys), from the selected one or from an end. */
    stepPlanet({ planets, step }) {
      if (planets.length === 0) return
      const index = planets.indexOf(this.selectedSprite)
      const next = index === -1 ? (step > 0 ? 0 : planets.length - 1) : (index + step + planets.length) % planets.length
      this.selectSprite(planets[next])
    },
    /** Back from the neighbor view (clicking its star) or a stalled jump: select the star and zoom in to the system. */
    zoomInToStar() {
      this.neighborViewPending = false
      this.neighborView = false
      this.selectSprite(STAR_KEY)
      this.zoomHomePending = false
      this.neighborZoomIn = true
      this.viewport.scaleTween = new Tween(this.viewport.scale, CAMERA.ARRIVAL_SYSTEM_SCALE, CAMERA.NEIGHBOR_ZOOM_MS)
      this.viewport.scaleTween.useGeometric()
    },
    /**
     * The galaxy map's own button back to the system: in to the system's zoom with your ship selected
     * (Koda, 2026-12-23: in from the map, your ship is what you want, not the star).
     */
    zoomInToSystem() {
      this.zoomInToStar()
      const ship = useStarMapStore().myShipId
      if (ship == null || !useStarMapStore().sprites[ship]) return
      this.selectSprite(ship)
      // (the system's zoom, not the ship's own: its menu waits for a press on it)
      this.zoomHomePending = false
      this.ringMenuOpen = false
      this.neighborZoomIn = true
      this.viewport.scaleTween = new Tween(this.viewport.scale, CAMERA.ARRIVAL_SYSTEM_SCALE, CAMERA.NEIGHBOR_ZOOM_MS)
      this.viewport.scaleTween.useGeometric()
    },
    /**
     * The wheel past the galaxy map's closest zoom: straight back to the system zoomed nearly all the
     * way out, as the wheel left it, with only a small settle: a change of map, not a flight. Your
     * ship is selected, its menu folded (Koda, 2026-12-23).
     */
    wheelInToSystem() {
      this.neighborViewPending = false
      this.neighborView = false
      const ship = useStarMapStore().myShipId
      this.selectSprite(ship != null && useStarMapStore().sprites[ship] ? ship : STAR_KEY)
      this.zoomHomePending = false
      this.ringMenuOpen = false
      this.zoomAnchor = null
      const from = this.neighborSwitchScale
      this.viewport.scale = from
      this.viewport.scaleTween = new Tween(from, from * 0.82, 320)
      this.viewport.scaleTween.useGeometric()
    },
    openMenu(menu) {
      // (the selection's info needs a selection)
      if (menu === 'info' && this.selectedSprite == null) return
      this.closeMenu()
      if (LIST_KINDS[menu]) {
        this.setList(LIST_KINDS[menu], menu === 'buyers' ? 'buying' : null)
        menu = 'objects'
      } else if (menu === 'objects') {
        // the list opens on everything each time (Koda, 2026-12-21: it used to keep the last filter);
        // the ports have their own ways in
        this.setList('all')
      }
      if (MENUS.includes(menu)) this.hud.menuState[menu + 'Menu'] = true
    },
    /** Opens a pilot's info card: any owner's name leads here (docs/ui-plan.md 4.5). */
    openProfile(address) {
      if (!address) return
      this.profileOf = String(address)
      this.openMenu('profile')
    },
    /** The list's filter: a kind ('all', 'planet', 'station', 'moon', 'asteroid', 'ship', 'yours'), and for stations which ('buying', 'yards', 'armory' or null). */
    setList(kind, want = null) {
      this.listKind = kind
      this.listWant = kind === 'station' ? want : null
      this.saveHudPrefs()
    },
    toggleMapFold() {
      this.mapFolded = !this.mapFolded
      this.saveHudPrefs()
    },
    saveHudPrefs() {
      try {
        localStorage.setItem(HUD_PREFS_KEY, JSON.stringify({ listKind: this.listKind, listWant: this.listWant, mapFolded: this.mapFolded }))
      } catch {
        // private windows may refuse storage: the choice lasts this visit
      }
    },
    closeMenu() {
      for (const name of MENUS) this.hud.menuState[name + 'Menu'] = false
    },
    // unevaluated

    /**
     * The new system has loaded: ends the cruise, but never before the jump has played for
     * CAMERA.MIN_JUMP_ANIMATION_MS (Minerva's lines); then the ship flies off and the new system slides in.
     */
    jumpAnimationOff() {
      // A stalled jump stays on screen until the player has read why (jumpRecover).
      if (!this.hud.jumpAnimationState || this.jumpStall || this.jumpPhase === 'arrive') return
      clearTimeout(jumpAnimationTimer)
      const wait = Math.max(jumpAnimationStartedAt + CAMERA.MIN_JUMP_ANIMATION_MS, this.jumpPhase === 'depart' ? this.jumpPhaseAt + JUMP_DEPART_MS : 0) - Date.now()
      if (wait > 0) {
        jumpAnimationTimer = setTimeout(() => this.jumpAnimationOff(), wait)
        return
      }
      // Arrived: said now, not when the new system loaded, so it doesn't cut off "initiating jump".
      gameAudio().speak('jumpComplete')
      this.jumpArrive()
    },
    /** The ship flies off, the new system slides in (map.vue puts the camera on your ship), then the HUD is back. */
    jumpArrive({ shipGone = false } = {}) {
      clearTimeout(jumpPhaseTimer)
      this.jumpShipGone = shipGone
      if (!slidesWanted()) return this.jumpEnd()
      this.jumpPhase = 'arrive'
      this.jumpPhaseAt = Date.now()
      jumpPhaseTimer = setTimeout(() => this.jumpEnd(), JUMP_ARRIVE_MS)
    },
    jumpEnd() {
      clearTimeout(jumpPhaseTimer)
      this.jumpPhase = null
      this.jumpFromMap = false
      this.jumpThroughHole = false
      this.hud.jumpAnimationState = false
      this.jumpTarget = null
      if (!this.jumpMap) return
      if (!slidesWanted()) return this.jumpLanded()
      // The map dives into the star you've come to (galaxy-map.vue), the HUD away until you're nearly down.
      this.jumpMap.stage = 'land'
      this.jumpMap.landAt = Date.now()
      this.hudHidden = true
      clearTimeout(jumpLandTimer)
      jumpLandTimer = setTimeout(() => this.jumpLanded(), JUMP_LAND_MS)
    },
    /**
     * The jump's map has dived into the star: the system view takes over where the map left it (the
     * heliopause across the screen) and carries the zoom on down to your ship, without a pause.
     */
    jumpLanded() {
      clearTimeout(jumpLandTimer)
      if (!this.jumpMap) return
      const landed = this.jumpMap.stage === 'land'
      this.jumpMap = null
      const starmap = useStarMapStore()
      const ship = starmap.myShipId
      const mine = ship != null && starmap.sprites[ship]
      this.selectedSprite = null
      this.selectSprite(mine ? ship : STAR_KEY)
      this.viewport.xTween = null
      this.viewport.yTween = null
      this.zoomAnchor = null
      this.viewport.scale = this.neighborSwitchScale
      if (mine && this.ringHud) {
        this.viewport.scaleTween = null
        this.zoomHomeMs = landed ? JUMP_LAND_ZOOM_MS : 0
        this.zoomHomeOut = landed
        this.zoomHomePending = true
      } else {
        this.viewport.scaleTween = new Tween(this.viewport.scale, mine ? CAMERA.ARRIVAL_SHIP_SCALE : CAMERA.ARRIVAL_SYSTEM_SCALE, landed ? JUMP_LAND_ZOOM_MS : CAMERA.NEIGHBOR_ZOOM_MS)
        if (landed) this.viewport.scaleTween.useGeometricOut()
        else this.viewport.scaleTween.useGeometric()
      }
      if (!landed) return
      setTimeout(() => {
        this.hudHidden = false
        this.arrivalStage = 'hud'
      }, JUMP_LAND_ZOOM_MS * 0.6)
      setTimeout(() => {
        if (this.arrivalStage === 'hud') this.arrivalStage = null
      }, JUMP_LAND_ZOOM_MS * 0.6 + ARRIVAL.hudFadeMs)
    },
    /** A jump that was already under way failed: stall the jump animation and say why. */
    jumpStalled(reason) {
      clearTimeout(jumpAnimationTimer)
      this.jumpStall = { at: Date.now(), reason }
    },
    /** The player read the stall message: back to the system, sliding in as an arrival does. */
    jumpRecover() {
      clearTimeout(jumpAnimationTimer)
      this.jumpStall = null
      if (this.jumpPhase === 'depart') this.jumpCruise()
      this.jumpArrive({ shipGone: true })
    },
    /** Runs `then` once the old system has slid away (now, if it has). */
    whenCruising(then) {
      if (this.jumpPhase === 'depart') onCruise.push(then)
      else then()
    },
    jumpAnimationOn() {
      jumpAnimationStartedAt = Date.now()
      clearTimeout(jumpPhaseTimer)
      this.jumpStall = null
      this.jumpShipGone = false
      this.jumpFromMap = this.neighborView
      // The way there, and the map that stays up to show it (through a black hole the passage keeps
      // its own picture, heading 0, but the map is up all the same).
      const target = this.jumpTarget
      const there = target && target.from !== target.to
      if (there && !this.jumpThroughHole) {
        const [x0, y0] = position(target.from)
        const [x1, y1] = position(target.to)
        this.jumpHeading = Math.atan2(y1 - y0, x1 - x0)
      } else this.jumpHeading = 0
      clearTimeout(jumpLandTimer)
      this.jumpMap = there ? { from: target.from, to: target.to, stage: 'window', landAt: 0 } : null
      this.jumpDepartScale = this.viewport.scaleTween?.target ?? this.viewport.scale
      this.neighborView = false
      this.hud.jumpAnimationState = true
      // Through a black hole there's no sliding away: the hole has already swallowed the ship
      // (black-hole-entry.vue), and the passage is what's behind it.
      if (!slidesWanted() || this.jumpThroughHole) return this.jumpCruise()
      // The system (or the galaxy map) slides away first; the camera stays put under it.
      this.jumpPhase = 'depart'
      this.jumpPhaseAt = Date.now()
      jumpPhaseTimer = setTimeout(() => this.jumpCruise(), JUMP_DEPART_MS)
    },
    /** The old system is gone: the camera resets for the new one (out of sight), and what waited runs. */
    jumpCruise() {
      clearTimeout(jumpPhaseTimer)
      this.jumpPhase = 'cruise'
      this.jumpPhaseAt = Date.now()
      this.jumpFromMap = false
      this.selectedSprite = null
      this.neighborViewPending = false
      this.zoomAnchor = null
      this.viewport.xTween = null
      this.viewport.yTween = null
      this.viewport.scaleTween = null
      this.viewport.x = 0
      this.viewport.y = 0
      // (under the jump's map the system waits where the map will hand over to it: jumpLanded)
      this.viewport.scale = this.jumpMap ? this.neighborSwitchScale : this.jumpDepartScale
      const waiting = onCruise
      onCruise = []
      waiting.forEach((then) => then())
    }
  }
})
